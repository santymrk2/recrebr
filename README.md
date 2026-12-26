# B&R Recreación e Inflables — sitio

Landing de una sola página en Next.js (App Router). No tiene backend: cada
juego y cada botón de contacto abre WhatsApp con un mensaje prearmado.

## Estructura

- `src/app/page.tsx`: arma la home. El hero 3D, el nav, las secciones y el
  footer vienen TAL CUAL del sitio original (`public/legacy/markup.html`) y se
  inyectan como HTML. Las tarjetas de juegos se renderizan en el servidor
  (`src/components/gamesMarkup.ts`) dentro de `#catalog-root`.
- `src/components/games.data.ts`: la lista de juegos (nombre, bajada, detalle).
- `src/app/calculadora`: calculadora de precios en tres pasos (juegos, evento,
  presupuesto). Los precios, modalidades y beneficios iniciales están en
  `src/lib/config/defaults.ts` y el cálculo en `src/lib/quote.ts`. El pedido se
  manda a `POST /api/presupuestos`; si no se puede guardar, ofrece WhatsApp.
- `src/lib/travel.ts`, `googleMaps.ts`, `travelConfig.ts`: costo de traslado
  (km en auto desde la base por precio por km). `src/components/LocationPicker.tsx`
  es el campo de dirección; usa `/api/ubicaciones` y `/api/traslado`.
- `src/lib/site.ts`: datos del negocio para SEO (título, descripción, teléfono,
  redes, JSON-LD de LocalBusiness). Se cambian ahí.
- `src/app/opengraph-image.tsx` / `icon.tsx`: preview al compartir y favicon.
- `public/legacy/scripts/hero3d.js`: letras 3D (Three.js + Rapier) y la mano
  que enseña a arrastrarlas.

## Local

```bash
bun install
cp env.example.txt .env.local
bun dev
```

## Deploy (Vercel)

Configurar en el proyecto de Vercel:

No hace falta ninguna variable: el dominio canónico (`recrebr.com.ar`) y el
WhatsApp tienen valores por defecto. Opcionales: `NEXT_PUBLIC_SITE_URL` y
`NEXT_PUBLIC_WHATSAPP_NUMBER`.

Para cobrar el traslado por distancia: `GOOGLE_MAPS_API_KEY` (con "Places API
(New)" y "Routes API"), `TRAVEL_ORIGIN_LAT`, `TRAVEL_ORIGIN_LNG`,
`TRAVEL_ORIGIN_LABEL` y `TRAVEL_COST_PER_KM`. Si falta algo, el traslado queda
"a cotizar". Conviene poner un tope diario de uso a la clave en Google Cloud.
