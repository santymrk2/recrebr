"use client";

import { useEffect, useState } from "react";
import { disablePush, enablePush, testPush } from "../actions";
import { canPush, getSubscription, registerWorker, toDevice } from "./push.client";

type State = "loading" | "unsupported" | "needs-install" | "denied" | "off" | "on";
type InstallEvent = Event & { prompt: () => Promise<unknown> };

const isInstalled = () =>
  matchMedia("(display-mode: standalone)").matches || (navigator as { standalone?: boolean }).standalone === true;
// iPadOS se presenta como Mac, pero con pantalla táctil.
const isApple = () => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

function decodeKey(key: string) {
  const raw = atob(key.replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (char) => char.charCodeAt(0));
}

export function Notifications({ publicKey }: { publicKey: string }) {
  const [state, setState] = useState<State>("loading");
  const [install, setInstall] = useState<InstallEvent | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    const onPrompt = (event: Event) => { event.preventDefault(); setInstall(event as InstallEvent); };
    const onInstalled = () => setInstall(null);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    (async () => {
      // En iPhone y iPad los avisos solo existen con la app instalada.
      if (isApple() && !isInstalled()) return setState("needs-install");
      if (!canPush()) return setState("unsupported");
      await registerWorker();
      const subscription = await getSubscription();
      if (Notification.permission === "denied") return setState("denied");
      if (!subscription) return setState("off");
      // Se vuelve a guardar en cada visita, por si se cambió la contraseña.
      setState((await enablePush(toDevice(subscription))).ok ? "on" : "off");
    })().catch(() => setState("off"));
    return () => {
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
    };
  }, []);

  const run = async (task: () => Promise<void>) => {
    setBusy(true);
    setMessage(null);
    try {
      await task();
    } catch {
      setMessage({ ok: false, text: "No se pudo completar. Probá de nuevo." });
    }
    setBusy(false);
  };

  const turnOn = () => run(async () => {
    // El permiso se pide primero: Safari exige que sea respuesta directa al toque.
    const permission = await Notification.requestPermission();
    if (permission !== "granted") return setState(permission === "denied" ? "denied" : "off");
    const registration = await registerWorker();
    await waitActive(registration);
    // Una suscripción vieja con otra clave haría fallar la nueva.
    await (await registration.pushManager.getSubscription())?.unsubscribe();
    const subscription = await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: decodeKey(publicKey),
    });
    const result = await enablePush(toDevice(subscription));
    if (!result.ok) return setMessage({ ok: false, text: result.error });
    setState("on");
  });

  const turnOff = () => run(async () => {
    const subscription = await getSubscription();
    if (subscription) {
      await disablePush(subscription.endpoint);
      await subscription.unsubscribe();
    }
    setState("off");
  });

  const test = () => run(async () => {
    const subscription = await getSubscription();
    if (!subscription) return setState("off");
    const result = await testPush(subscription.endpoint);
    setMessage(result.ok ? { ok: true, text: "Aviso enviado" } : { ok: false, text: result.error });
  });

  if (state === "loading") return null;
  return (
    <section className="adm-card adm-notify">
      <div>
        <h2>{state === "on" ? "Los avisos están activados" : "Avisos de pedidos nuevos"}</h2>
        <p className="adm-muted">{TEXT[state]}</p>
        {message && <p role="status" className={message.ok ? "" : "adm-error"}>{message.text}</p>}
      </div>
      <div className="adm-actions">
        {install && <button type="button" className="adm-btn adm-btn-alt" onClick={() => { install.prompt(); setInstall(null); }}>Instalar app</button>}
        {state === "off" && <button type="button" className="adm-btn" disabled={busy} onClick={turnOn}>{busy ? "Activando…" : "Activar avisos"}</button>}
        {state === "on" && (
          <>
            <button type="button" className="adm-btn adm-btn-alt" disabled={busy} onClick={test}>Probar</button>
            <button type="button" className="adm-link" disabled={busy} onClick={turnOff}>Desactivar</button>
          </>
        )}
      </div>
    </section>
  );
}

const TEXT: Record<Exclude<State, "loading">, string> = {
  on: "Cada presupuesto nuevo te llega como notificación a este dispositivo.",
  off: "Recibí una notificación en este dispositivo cada vez que entra un presupuesto.",
  denied: "Este navegador tiene bloqueadas las notificaciones del panel. Habilitalas en la configuración del sitio y volvé a entrar.",
  unsupported: "Este navegador no permite notificaciones. Probá con Chrome, Edge o Safari actualizados.",
  "needs-install": "Primero instalá el panel: en Safari tocá Compartir y después “Agregar a inicio”. Abrilo desde el ícono y activá los avisos.",
};

function waitActive(registration: ServiceWorkerRegistration) {
  const worker = registration.installing ?? registration.waiting;
  if (registration.active || !worker) return;
  return new Promise<void>((done) => {
    worker.addEventListener("statechange", () => { if (worker.state === "activated") done(); });
  });
}
