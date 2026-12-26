import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = {
  title: "Panel",
  robots: { index: false, follow: false },
  manifest: "/admin/app.webmanifest",
  appleWebApp: { capable: true, title: "B&R Panel", statusBarStyle: "default" },
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
