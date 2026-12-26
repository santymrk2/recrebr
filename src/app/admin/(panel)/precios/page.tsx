import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { PricingEditor } from "./PricingEditor";

export default async function Page() {
  requireAdmin();
  const { pricing } = await getConfig();
  return <PricingEditor initial={pricing} />;
}
