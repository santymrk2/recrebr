import type { Metadata } from "next";
import { adminPath } from "@/lib/adminPath.server";
import { AdminBase } from "./AdminBase";
import "./admin.css";

export const generateMetadata = (): Metadata => ({
  title: "Panel",
  robots: { index: false, follow: false },
  manifest: adminPath("/app.webmanifest"),
  appleWebApp: { capable: true, title: "B&R Panel", statusBarStyle: "default" },
});

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const home = adminPath();
  return (
    <AdminBase base={home === "/" ? "" : home}>
      <div className="adm">{children}</div>
    </AdminBase>
  );
}
