"use client";

import { useFormState, useFormStatus } from "react-dom";
import { login } from "../actions";

function Submit() {
  const { pending } = useFormStatus();
  return <button className="adm-btn" disabled={pending}>{pending ? "Entrando…" : "Entrar"}</button>;
}

export function LoginForm() {
  const [state, action] = useFormState(login, { error: "" });
  return (
    <form action={action} className="adm-stack">
      <label className="adm-field">
        <span>Contraseña</span>
        <input type="password" name="password" autoComplete="current-password" required autoFocus />
      </label>
      {state.error && <p className="adm-error" role="alert">{state.error}</p>}
      <Submit />
    </form>
  );
}
