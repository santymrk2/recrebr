import styles from "./PlaceMap.module.css";

// Mapa del lugar elegido. Maps Embed API no tiene costo ni límite de uso. Su
// clave se ve en el navegador: tiene que ser otra que GOOGLE_MAPS_API_KEY,
// restringida a este sitio y a esa única API.
const EMBED_KEY = process.env.NEXT_PUBLIC_GOOGLE_MAPS_EMBED_KEY?.trim();

export function PlaceMap({ placeId, address }: { placeId: string; address: string }) {
  if (!EMBED_KEY) return null;
  const params = new URLSearchParams({
    key: EMBED_KEY,
    q: `place_id:${placeId}`,
    zoom: "15",
    language: "es-419",
    region: "AR",
  });
  return (
    <iframe
      // Con key se crea un iframe nuevo: cambiar src sumaría pasos al botón "atrás".
      key={placeId}
      className={styles.map}
      title={`Mapa: ${address}`}
      src={`https://www.google.com/maps/embed/v1/place?${params}`}
      referrerPolicy="strict-origin-when-cross-origin"
    />
  );
}
