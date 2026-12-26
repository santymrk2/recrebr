import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { DEFAULT_ORIGIN } from "@/lib/localities";
import { TravelEditor } from "./TravelEditor";

export default async function Page() {
  requireAdmin();
  const { travel } = await getConfig();
  const origin = travel.originLat === null || travel.originLng === null
    ? { originLat: DEFAULT_ORIGIN.lat, originLng: DEFAULT_ORIGIN.lng }
    : null;
  return <TravelEditor initial={{ ...travel, ...origin }} />;
}
