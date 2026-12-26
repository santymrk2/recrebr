import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { GamesEditor } from "./GamesEditor";

export default async function Page() {
  requireAdmin();
  const { games } = await getConfig();
  return <GamesEditor initial={games} />;
}
