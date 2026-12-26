import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { sessionFingerprint } from "@/lib/auth";
import { now, query } from "@/lib/db";
import { site } from "@/lib/site";

/** `url` es la pantalla del panel que abre el aviso, sin /admin. */
export type PushMessage = { title: string; body: string; url: string; tag?: string };
export type PushDevice = { endpoint: string; p256dh: string; auth: string };

// Las claves se generan una sola vez y quedan en la base: no hay nada que
// configurar, y si cambiaran habría que activar los avisos de nuevo.
async function getKeys() {
  const read = () =>
    query<{ publicKey: string; privateKey: string }>(
      "select public_key as publicKey, private_key as privateKey from push_keys where id = 1",
    );
  const [existing] = await read();
  if (existing) return existing;
  const fresh = generateVAPIDKeys();
  await query(
    "insert into push_keys (id, public_key, private_key) values (1, ?, ?) on conflict (id) do nothing",
    [fresh.publicKey, fresh.privateKey],
  );
  return (await read())[0];
}

export async function getPushPublicKey() {
  return (await getKeys()).publicKey;
}

export async function saveDevice(device: PushDevice) {
  await query(
    `insert into push_devices (endpoint, p256dh, auth, session, created_at) values (?, ?, ?, ?, ?)
     on conflict (endpoint) do update
       set p256dh = excluded.p256dh, auth = excluded.auth, session = excluded.session`,
    [device.endpoint, device.p256dh, device.auth, sessionFingerprint(), now()],
  );
}

export async function removeDevice(endpoint: string) {
  await query("delete from push_devices where endpoint = ?", [endpoint]);
}

/** Avisa a los dispositivos activados (o a uno). Devuelve a cuántos llegó. */
export async function notify(message: PushMessage, onlyEndpoint?: string) {
  const keys = await getKeys();
  // Al cambiar la contraseña se cierran las sesiones, y también dejan de llegar
  // avisos a esos dispositivos: traen datos de clientes.
  const devices = await query<PushDevice>(
    "select endpoint, p256dh, auth from push_devices where session = ?1 and (?2 is null or endpoint = ?2)",
    [sessionFingerprint(), onlyEndpoint ?? null],
  );
  const results = await Promise.all(
    devices.map(async ({ endpoint, p256dh, auth }) => {
      try {
        await sendNotification({ endpoint, keys: { p256dh, auth } }, JSON.stringify(message), {
          vapidDetails: { subject: site.url, ...keys },
          TTL: 24 * 60 * 60,
          urgency: "high",
          timeout: 5000,
        });
        return true;
      } catch (error) {
        const status = (error as { statusCode?: number }).statusCode;
        // El navegador dio de baja la suscripción.
        if (status === 404 || status === 410) await removeDevice(endpoint);
        else console.error("[avisos] no se pudo enviar", status ?? error);
        return false;
      }
    }),
  );
  return results.filter(Boolean).length;
}
