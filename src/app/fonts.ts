import localFont from "next/font/local";

/** Textos. Los pesos de 100 a 900 vienen en un solo archivo. */
export const inter = localFont({
  src: "./fonts/inter.woff2",
  weight: "100 900",
  display: "swap",
  variable: "--font-inter",
});

/**
 * Títulos en los equipos que no traen Impact, como los Android. Va después de Impact
 * en `--display`, así que sin precarga solo se descarga donde hace falta. Ocupa el
 * mismo alto de línea que Impact.
 */
export const anton = localFont({
  src: "./fonts/anton.woff2",
  weight: "400",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  variable: "--font-anton",
  declarations: [
    { prop: "ascent-override", value: "101%" },
    { prop: "descent-override", value: "21%" },
    { prop: "line-gap-override", value: "0%" },
  ],
});
