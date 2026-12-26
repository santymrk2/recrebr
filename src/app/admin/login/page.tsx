import { redirect } from "next/navigation";
import { adminPath } from "@/lib/adminPath.server";
import { hasAdminPassword, isAdmin } from "@/lib/auth";
import { hasDatabase } from "@/lib/db";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default function LoginPage() {
  const missing = [
    !hasDatabase() && "TURSO_DATABASE_URL (la base de datos de Turso)",
    !hasAdminPassword() && "ADMIN_PASSWORD (tu contraseña, de 10 caracteres o más)",
  ].filter(Boolean);
  // Cada variable de Vercel se activa por entorno: se nombra el que falta.
  const environment = { preview: "Preview", production: "Production" }[process.env.VERCEL_ENV ?? ""];
  if (!missing.length && isAdmin()) redirect(adminPath());
  return (
    <main className="adm-login">
      <div className="adm-card">
        <p className="adm-brand">B&amp;R</p>
        <h1>Panel</h1>
        {missing.length ? (
          <>
            <p>Para usar el panel falta configurar en Vercel{environment && `, en el entorno ${environment}`}:</p>
            <ul>{missing.map((m) => <li key={String(m)}>{m}</li>)}</ul>
            <p>Después hay que volver a deployar.</p>
          </>
        ) : (
          <LoginForm />
        )}
      </div>
    </main>
  );
}
