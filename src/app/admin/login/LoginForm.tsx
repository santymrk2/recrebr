"use client";

import { useEffect } from "react";
import { useFormState, useFormStatus } from "react-dom";
import { login } from "../actions";
import { useAdminPath } from "../AdminBase";

function Submit({ done }: { done: boolean }) {
  const pending = useFormStatus().pending || done;
  return <button className="adm-btn" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>;
}

export function LoginForm() {
  const [state, action] = useFormState(login, { ok: false, error: "" });
  const home = useAdminPath()();
  useEffect(() => {
    if (state.ok) location.replace(home);
  }, [state, home]);
  return (
    <form action={action} className="adm-stack">
      <label className="adm-field">
        <span>Contraseña</span>
        <input type="password" name="password" autoComplete="current-password" required autoFocus />
      </label>
      {state.error && <p className="adm-error" role="alert">{state.error}</p>}
      <Submit done={state.ok} />
    </form>
  );
}
