import "server-only";
import { generateVAPIDKeys, sendNotification } from "web-push";
import { sessionFingerprint } from "@/lib/auth";
import { db } from "@/lib/db";
import { site } from "@/lib/site";

export type PushMessage = { title: string; body: string; url: string; tag?: string };
export type PushDevice = { endpoint: string; p256dh: string; auth: string };

// Las claves se generan una sola vez y quedan en la base: no hay nada que
// configurar, y si cambiaran habría que activar los avisos de nuevo.
async function getKeys() {
  const sql = await db();
  const read = () => sql<{ publicKey: string; privateKey: string }[]>`
    select public_key as "publicKey", private_key as "privateKey" from push_keys where id = 1`;
  const [existing] = await read();
  if (existing) return existing;
  const fresh = generateVAPIDKeys();
  await sql`
    insert into push_keys (id, public_key, private_key) values (1, ${fresh.publicKey}, ${fresh.privateKey})
    on conflict (id) do nothing`;
  return (await read())[0];
}

export async function getPushPublicKey() {
  return (await getKeys()).publicKey;
}

export async function saveDevice(device: PushDevice) {
  const sql = await db();
  await sql`
    insert into push_devices (endpoint, p256dh, auth, session)
    values (${device.endpoint}, ${device.p256dh}, ${device.auth}, ${sessionFingerprint()})
    on conflict (endpoint) do update
      set p256dh = excluded.p256dh, auth = excluded.auth, session = excluded.session`;
}

export async function removeDevice(endpoint: string) {
  const sql = await db();
  await sql`delete from push_devices where endpoint = ${endpoint}`;
}

/** Avisa a los dispositivos activados (o a uno). Devuelve a cuántos llegó. */
export async function notify(message: PushMessage, onlyEndpoint?: string) {
  const sql = await db();
  const keys = await getKeys();
  // Al cambiar la contraseña se cierran las sesiones, y también dejan de llegar
  // avisos a esos dispositivos: traen datos de clientes.
  const devices = await sql<PushDevice[]>`
    select endpoint, p256dh, auth from push_devices
    where session = ${sessionFingerprint()}
      and ${onlyEndpoint ? sql`endpoint = ${onlyEndpoint}` : sql`true`}`;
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
