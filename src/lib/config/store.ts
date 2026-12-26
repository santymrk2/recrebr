import "server-only";
import { revalidatePath, revalidateTag, unstable_cache } from "next/cache";
import { db, hasDatabase } from "@/lib/db";
import { defaultConfig } from "./defaults";
import type { SiteConfig } from "./types";

const TAG = "site-config";

const readStored = unstable_cache(
  async (): Promise<Partial<SiteConfig>> => {
    const sql = await db();
    const rows = await sql<{ key: keyof SiteConfig; value: never }[]>`select key, value from settings`;
    return Object.fromEntries(rows.map((row) => [row.key, row.value]));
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
  };
}

export async function saveConfig<K extends keyof SiteConfig>(key: K, value: SiteConfig[K]) {
  const sql = await db();
  await sql`
    insert into settings (key, value) values (${key}, ${sql.json(value as never)})
    on conflict (key) do update set value = excluded.value, updated_at = now()`;
  revalidateTag(TAG);
  revalidatePath("/", "layout");
}
