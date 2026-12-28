import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { hasDatabase, now, query } from "@/lib/db";
import { defaultConfig } from "./defaults";
import type { SiteConfig } from "./types";

const TAG = "site-config";

const readStored = unstable_cache(
  async (): Promise<Partial<SiteConfig>> => {
    const rows = await query<{ key: string; value: string }>("select key, value from settings");
    return Object.fromEntries(rows.map((row) => [row.key, JSON.parse(row.value)]));
  },
  [TAG],
  { tags: [TAG] },
);

/**
 * Configuración vigente: lo guardado en /admin sobre los valores por defecto.
 * Si la base falla, tira error en vez de publicar precios por defecto: Next
 * sigue sirviendo la última versión buena de la página.
 */
export async function getConfig(): Promise<SiteConfig> {
  if (!hasDatabase()) return defaultConfig;
  const stored = await readStored();
  return {
    games: stored.games ?? defaultConfig.games,
    pricing: { ...defaultConfig.pricing, ...stored.pricing },
    travel: { ...defaultConfig.travel, ...stored.travel },
    reviews: stored.reviews ?? defaultConfig.reviews,
  };
}

export async function saveConfig<K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) {
  await query(
    `insert into settings (key, value, updated_at) values (?, ?, ?)
     on conflict (key) do update set value = excluded.value, updated_at = excluded.updated_at`,
    [key, JSON.stringify(value), now()],
  );
  revalidateTag(TAG);
  revalidatePath("/", "layout");
}
