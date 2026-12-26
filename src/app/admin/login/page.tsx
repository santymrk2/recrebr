import { redirect } from "next/navigation";
import { hasAdminPassword, isAdmin } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const missing = [
    !hasDatabase() && "TURSO_DATABASE_URL (la base de datos de Turso)",
    !hasAdminPassword() && "ADMIN_PASSWORD (tu contraseña, de 10 caracteres o más)",
  ].filter(Boolean);
  if (!missing.length && isAdmin()) redirect("/admin");
  return (
    <main className="adm-login">
      <div className="adm-card">
        <p className="adm-brand">B&amp;R</p>
        <h1>Panel</h1>
        {missing.length ? (
          <>
            <p>Para usar el panel falta configurar en Vercel:</p>
            <ul>{missing.map((m) => <li key={String(m)}>{m}</li>)}</ul>
          </>
        ) : (
          <LoginForm />
        )}
      </div>
    </main>
  );
}
