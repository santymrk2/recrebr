"use client";

export const canPush = () => "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

export const registerWorker = () => navigator.serviceWorker.register("/panel/sw.js", { scope: "/admin" });

export async function getSubscription() {
  if (!canPush()) return null;
  const registration = await navigator.serviceWorker.getRegistration("/admin");
  return (await registration?.pushManager.getSubscription()) ?? null;
}

export function toDevice(subscription: PushSubscription) {
  const { endpoint, keys } = subscription.toJSON();
  return { endpoint, p256dh: keys?.p256dh, auth: keys?.auth };
}
