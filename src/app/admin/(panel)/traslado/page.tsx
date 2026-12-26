import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { TravelEditor } from "./TravelEditor";

export default async function Page() {
  requireAdmin();
  const { travel } = await getConfig();
  return <TravelEditor initial={travel} hasMaps={Boolean(process.env.GOOGLE_MAPS_API_KEY)} />;
}
