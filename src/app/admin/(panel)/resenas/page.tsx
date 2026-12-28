import { requireAdmin } from "@/lib/auth";
import { getConfig } from "@/lib/config/store";
import { ReviewsEditor } from "./ReviewsEditor";

export default async function Page() {
  requireAdmin();
  const { reviews } = await getConfig();
  return <ReviewsEditor initial={reviews} />;
}
