import { buildWhatsAppLink } from "@/lib/whatsapp";

/** Se ve en /calculadora mientras no esté cargada la dirección de salida. */
export function CalculadoraClosed() {
  return (
    <div className="cz">
      <header className="cz-top">
        <div className="wrap cz-top-row">
          <a className="cz-brand display" href="/" aria-label="B&R, volver al inicio">
            B&amp;R
          </a>
        </div>
      </header>
      <main className="cz-main">
        <div className="wrap cz-narrow">
          <h1 className="cz-title display">Muy pronto</h1>
          <div className="cz-card">
            <p className="cz-event">
              Estamos preparando la calculadora de presupuestos. Mientras tanto, contanos tu evento por WhatsApp y
              te lo armamos.
            </p>
          </div>
          <a
            className="cz-btn cz-btn-wa cz-btn-send"
            href={buildWhatsAppLink("¡Hola! Quiero pedir un presupuesto para mi evento.")}
            target="_blank"
            rel="noopener"
          >
            Escribir por WhatsApp
          </a>
        </div>
      </main>
    </div>
  );
}
