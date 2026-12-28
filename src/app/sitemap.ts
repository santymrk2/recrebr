import type { MetadataRoute } from "next";
import { getConfig } from "@/lib/config/store";
import { gameUrl, isPublished } from "@/lib/gamePage";
import { site } from "@/lib/site";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { games } = await getConfig();
  return [
    {
      url: site.url,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1,
    },
    {
      url: `${site.url}/calculadora`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.8,
    },
    ...games.filter(isPublished).map((game) => ({
      url: `${site.url}${gameUrl(game.id)}`,
      changeFrequency: "monthly" as const,
      priority: 0.7,
      ...(game.photo ? { images: [`${site.url}${game.photo.src}`] } : {}),
    })),
  ];
}
