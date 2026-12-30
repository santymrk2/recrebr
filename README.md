# B&R Recreación e Inflables — sitio

Sitio en Next.js (App Router): la landing, una calculadora de presupuestos
(`/calculadora`) y un panel para administrar todo (`dashboard.recrebr.com.ar`).

## Estructura

- `src/app/page.tsx`: arma la home. El hero 3D, el nav, las secciones y el
  footer vienen TAL CUAL del sitio original (`public/legacy/markup.html`) y se
  inyectan como HTML. Las tarjetas de juegos se renderizan en el servidor
  (`src/components/gamesMarkup.ts`) dentro de `#catalog-root`. Si el navegador
  tiene 3D, la isla (`HomeIsland.tsx`) las reemplaza y la ficha del juego elegido
  se abre a su lado; las tarjetas quedan para los que no tienen 3D.
  La isla se arma durante la pantalla de carga (`loader.js` la espera hasta 6 s)
  y arranca detrás de la página, en `#isla-fondo`: grande, gris y muy tenue. Con
  el scroll va a su sección y toma color (`travel`, en `scene.ts`).
  El canvas ocupa toda la pantalla y dibuja las islas donde esté la sección, para
  que nada se corte contra sus bordes; al pasar a la sección siguiente se apagan.
  Hasta 760 px de ancho las islas se ven de a una (`IslandPager.tsx`): se pasa de
  una a otra deslizando, y la ficha sube desde abajo.
  En la página son una vista previa: "Ver juegos" las abre a pantalla completa
  (`#islas`, en `scripts/games.js`), y ahí se elige isla y juego.
- `src/app/juegos/[juego]`: la página de cada juego publicado (fotos o, si no tiene,
  su modelo 3D exportado en `public/juegos-3d`, precios por
  hora, reels de Instagram si tiene links cargados y otros juegos). Se llega con "Ver más" desde la ficha, en la isla 3D o en las
  tarjetas, y está en el sitemap. "Calculá tu presupuesto" abre la calculadora con ese
  juego ya agregado (`?juego=<id>`).
- `src/components/reviewsMarkup.ts`: la sección "Reseñas" de la home. Se cargan en
  `/admin/resenas`; sin ninguna no aparece, y desde la cuarta se mueven en una cinta.
- `src/app/jugar/[juego]`: los juegos que se pueden jugar (`src/lib/playable.ts`).
  La ficha de cada uno suma el botón "Jugar". En `src/components/play`, cada juego
  tiene sus reglas sin 3D (`*Rules.ts`, con tests) y su escena, que reusa los
  modelos y materiales de la isla. El 3D se descarga recién al entrar a jugar.
- `src/app/admin`: el panel. Presupuestos (cada pedido se sigue como una venta),
  juegos, precios y traslado. Cada página y cada acción llama a `requireAdmin()`.
- `src/lib/config/initialReels.ts`: los reels de cada juego hasta que se guardan los
  juegos en el panel; desde ahí vale lo del panel.
- `src/lib/config`: lo que se edita en el panel. `getConfig()` devuelve lo
  guardado o, si no hay nada, los valores de `defaults.ts`.
- `src/lib/quotes`: los pedidos. El servidor recalcula los precios al guardar.
- `src/lib/gameEvents.ts`: el recuento de juegos del inicio del panel. Los pedidos
  salen de los presupuestos; los toques en las islas 3D y las partidas los manda el
  sitio (`trackGame.ts`) a `POST /api/recuento`, una vez por juego y por visita.
- `src/lib/push.ts`, `public/panel/sw.js`: el panel se instala como app y avisa
  cuando entra un presupuesto. Las claves de los avisos se generan solas y
  quedan en la base.
- `src/lib/db.ts`: Turso (SQLite). Las tablas se crean solas la primera vez.
- `src/components/games.data.ts`: los juegos iniciales del catálogo. Una vez que
  se guardan juegos en el panel, vale lo del panel.
- `src/app/calculadora`: calculadora de precios en tres pasos (juegos, evento,
  presupuesto). Los precios, modalidades y beneficios iniciales están en
  `src/lib/config/defaults.ts` y el cálculo en `src/lib/quote.ts`. Un evento es un
  solo día; una colonia tiene varios, cada uno con sus juegos, y el descuento, los
  beneficios y el traslado se calculan por día (`sumDays`). El pedido se
  manda a `POST /api/presupuestos`; si no se puede guardar, ofrece WhatsApp.
- `src/components/island`: las islas 3D, una por categoría (`layoutArchipelago`).
  Están en la sección "Juegos" de la home (los del catálogo) y se abren al enviar
  el pedido (todos los publicados). Los pisos van con el color de la categoría
  (`CATEGORY_TONES`). Cada juego
  tiene su miniatura en `models.ts`, por id; uno nuevo cargado en el panel sale
  como castillo inflable (o pileta, si es acuático) hasta que se le haga la suya.
  En local y en los previews, `/calculadora/isla` las abre sin mandar un pedido.
- `src/lib/travel.ts`, `localities.ts`: costo de traslado (km aproximados del
  depósito a la localidad por precio por km). No usa ningún servicio: las
  localidades están en `src/data/localidades.json` (id, nombre, partido, latitud,
  longitud) y los km se estiman con la línea recta más un ajuste. El dueño
  corrige los que quiera en `/admin/traslado`, donde también van las coordenadas
  exactas de salida (no se guardan en el repo, que es público).
- `src/lib/localityMap.ts`: el mapa de la calculadora, un SVG propio que arma
  `/api/mapa/<id>` con los contornos de `src/data/partidos.json`.
- Fuentes de esos datos: localidades del INDEC publicadas por Georef Argentina
  (CC BY 4.0; se unieron sus tres listados y se agregaron Nordelta y Manuel
  Alberti), partidos del IGN y barrios del GCBA (vía `argentina-map-react`, MIT).
- `src/components/DatePicker.tsx`: el calendario para elegir una fecha o, con
  `multiple`, varios días. Usarlo en vez de `<input type="date">`.
- `src/app/transition.css`: la transición entre la ficha de un juego y su página.
- `public/legacy/scripts/games.js`: abre y cierra las fichas de los juegos
  (link directo `/#juego-<id>`) y mueve las fotos.
- `src/lib/site.ts`: datos del negocio para SEO (título, descripción, teléfono,
  redes, JSON-LD de LocalBusiness). Se cambian ahí.
- `src/app/opengraph-image.tsx` / `icon.tsx`: preview al compartir y favicon.
- `src/components/letters/`: letras 3D de la portada (`letters.js`, con su física
  en `bodies.js`), y la mano que enseña a arrastrarlas.
- `src/components/glass/`: los laterales de la pantalla de la home deforman lo que pasa
  por debajo, como el canto curvo de un vidrio. En Safari y Firefox, solo la palabra de la portada (`heroWord.ts`).
- `src/components/island/`: las islas de juegos. `models.ts` arma cada juego y
  `acts.ts` dice qué hace cuando lo tocan.

## Forma

La forma de B&R tiene dos esquinas grandes (arriba a la izquierda y abajo a la
derecha) y dos chicas. Los tamaños están en `src/app/shape.css`; no escribir los
números a mano.

- `--shape-s`: lo que mide hasta unos 44 px o va adentro de otra pieza (días del
  calendario, opciones del menú, miniaturas).
- `--shape-m`: botones con texto, el de volver, el menú, los filtros de las islas,
  fotos, mapa y preguntas.
  `--shape-m-tip` es su esquina chica: va en los lados que se enfrentan cuando dos
  piezas forman un grupo, como el menú y el botón de presupuesto.
- `--shape-l`: tarjetas y paneles.
- `--shape-xl`: ventanas (`<dialog>`).

No la llevan los demás botones de solo ícono (redondos), los filtros y opciones de la
calculadora, las etiquetas, los campos para escribir ni lo que va pegado a un borde de
la pantalla.
El panel todavía usa sus propias esquinas.

## Local

```bash
bun install
cp env.example.txt .env.local
bun dev
```

## Deploy (Vercel)

Configurar en el proyecto de Vercel:

- `TURSO_DATABASE_URL` y `TURSO_AUTH_TOKEN`: la base de datos. En Vercel, Storage
  (Turso) las agrega solas. En local alcanza con `TURSO_DATABASE_URL=file:local.db`.
  Sin ellas no se guardan pedidos y el panel no abre.
- `ADMIN_PASSWORD`: contraseña de `/admin`, de 10 caracteres o más. Cambiarla
  cierra las sesiones abiertas.

La dirección de salida y el precio por km se cargan en `/admin/traslado`. Mientras
falte esa dirección, `/calculadora` está cerrada y ofrece WhatsApp.

Para probar en un preview, cada variable tiene que estar activada también en el
entorno "Preview". Los cambios de variables valen recién en el próximo deploy.

El panel se abre en `dashboard.recrebr.com.ar`: hay que agregar ese dominio al
mismo proyecto (Settings > Domains) y crear el registro CNAME que indica Vercel.
En producción solo abre ahí, sin `/admin`, y `www.recrebr.com.ar/admin` da 404. En
local y en los previews se entra por `/admin` (ver `src/middleware.ts`).

Opcionales: `NEXT_PUBLIC_SITE_URL` y `NEXT_PUBLIC_WHATSAPP_NUMBER`.
