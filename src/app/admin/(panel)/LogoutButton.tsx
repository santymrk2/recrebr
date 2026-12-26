"use client";

import { disablePush, logout } from "../actions";
import { useAdminPath } from "../AdminBase";
import { getSubscription } from "./push.client";

/** Al salir, este dispositivo deja de recibir avisos: traen datos de clientes. */
export function LogoutButton() {
  const login = useAdminPath()("/login");
  async function leave() {
    try {
      const subscription = await getSubscription();
      if (subscription) {
        await disablePush(subscription.endpoint);
        await subscription.unsubscribe();
      }
    } catch {
      // Salir tiene que funcionar aunque fallen los avisos.
    }
    await logout();
    location.replace(login);
  }
  return <form action={leave}><button className="adm-link">Salir</button></form>;
}
