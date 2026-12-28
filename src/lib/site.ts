import { faqs, northZoneAreas } from "@/components/faq.data";
import type { GameConfig } from "@/lib/config/types";
import { gameUrl } from "@/lib/gamePage";

// Fuente única de los datos del negocio para metadata, sitemap, robots y
// JSON-LD. Si algo cambia (dominio, teléfono, redes), se cambia acá.
export const site = {
  // URL canónica. NEXT_PUBLIC_SITE_URL solo sirve para pisarla (por ejemplo
  // en un preview); por defecto es el dominio real,
  // con www: sin www, Vercel redirige ahí.
  url: (process.env.NEXT_PUBLIC_SITE_URL || "https://www.recrebr.com.ar").replace(/\/$/, ""),
  name: "B&R Recreación e Inflables",
  shortName: "B&R",
  title: "Alquiler de Inflables y Recreación en Buenos Aires | B&R",
  description:
    "Alquiler de inflables, juegos y animación para cumpleaños, colegios, iglesias y empresas en CABA y Zona Norte. 10 años y +600 eventos. Consultá disponibilidad por WhatsApp.",
  phone: "+5491165383672",
  locality: "Buenos Aires",
  country: "AR",
  sameAs: ["https://www.instagram.com/recrebr/", "https://www.threads.com/@recrebr"],
  keywords: [
    "alquiler de inflables",
    "alquiler de inflables Buenos Aires",
    "alquiler de inflables CABA",
    "alquiler de inflables Zona Norte",
    "inflables para cumpleaños",
    "recreación para eventos",
    "animación infantil",
    "animación de cumpleaños",
    "juegos para eventos",
    "fútbol inflable",
    "plaza blanda",
    "kermesse",
    "recreación para colegios",
    "juegos para iglesias",
    "eventos corporativos",
  ],
} as const;

// Datos estructurados (schema.org) que Google usa para el panel del negocio y
// los resultados enriquecidos. Solo datos verificables: nada de reseñas ni
// direcciones inventadas (Google penaliza el markup engañoso).
export function buildLocalBusinessJsonLd(games: GameConfig[]) {
  return {
    "@context": "https://schema.org",
    "@type": "LocalBusiness",
    "@id": `${site.url}/#business`,
    name: site.name,
    alternateName: ["B&R", "RECREBR", "B&R Recreación"],
    description: site.description,
    url: site.url,
    image: `${site.url}/opengraph-image`,
    logo: `${site.url}/icon.png`,
    telephone: site.phone,
    priceRange: "$$",
    address: {
      "@type": "PostalAddress",
      addressLocality: site.locality,
      addressCountry: site.country,
    },
    areaServed: [
      { "@type": "City", name: "Ciudad Autónoma de Buenos Aires" },
      ...northZoneAreas.map((name) => ({ "@type": "City", name })),
      { "@type": "AdministrativeArea", name: "Gran Buenos Aires" },
    ],
    sameAs: site.sameAs,
    contactPoint: {
      "@type": "ContactPoint",
      telephone: site.phone,
      contactType: "reservations",
      availableLanguage: "Spanish",
    },
    hasOfferCatalog: {
      "@type": "OfferCatalog",
      name: "Juegos y recreación para eventos",
      itemListElement: games.map((game) => ({
        "@type": "Offer",
        itemOffered: {
          "@type": "Service",
          name: game.name,
          url: `${site.url}${gameUrl(game.id)}`,
          description: [game.tagline, game.detail].filter(Boolean).map((t) => `${t}.`).join(" "),
          areaServed: "CABA y Zona Norte",
        },
      })),
    },
  };
}

/** Datos de la página de un juego: el servicio, con los precios que se ven, y su lugar en el sitio. */
export function buildGameJsonLd(game: GameConfig) {
  const url = `${site.url}${gameUrl(game.id)}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "Service",
      name: game.name,
      description: [game.tagline, game.detail, game.description].filter(Boolean).join(". "),
      url,
      ...(game.photo ? { image: `${site.url}${game.photo.src}` } : {}),
      areaServed: "CABA y Zona Norte",
      provider: { "@type": "LocalBusiness", "@id": `${site.url}/#business`, name: site.name, url: site.url },
      ...(game.modes.length
        ? {
            offers: game.modes.map((mode) => ({
              "@type": "Offer",
              name: mode.name,
              priceSpecification: {
                "@type": "UnitPriceSpecification",
                price: mode.pricePerHour,
                priceCurrency: "ARS",
                unitCode: "HUR",
              },
            })),
          }
        : {}),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Inicio", item: site.url },
        { "@type": "ListItem", position: 2, name: game.name, item: url },
      ],
    },
  ];
}

// FAQPage con las mismas preguntas que se ven en la home. Google ya no muestra
// el desplegable de FAQ en resultados para sitios comerciales (solo gobierno y
// salud, desde 2023), pero el markup es válido y ayuda a entender la página.
export function buildFaqJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: { "@type": "Answer", text: faq.answer },
    })),
  };
}
