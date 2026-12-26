import type { Metadata } from "next";
import "./admin.css";

export const metadata: Metadata = {
  title: "Panel",
  robots: { index: false, follow: false },
  alternates: {},
};

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return <div className="adm">{children}</div>;
}
