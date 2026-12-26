// Solo links https a instagram.com: el valor se carga a mano y termina en un
// href, así que no puede ser "javascript:" ni otro sitio parecido.
export function isInstagramUrl(value: string) {
  try {
    const { protocol, hostname } = new URL(value);
    return protocol === "https:" && /^(www\.)?instagram\.com$/.test(hostname);
  } catch {
    return false;
  }
}
