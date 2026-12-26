"use client";

import { useState, useTransition } from "react";
import { STATUSES, type QuoteStatus } from "@/lib/quotes/types";
import { changeStatus } from "../../actions";

export function StatusSelect({ id, status }: { id: number; status: QuoteStatus }) {
  const [pending, start] = useTransition();
  const [failed, setFailed] = useState(false);
  return (
    <span>
      <select
        className="adm-status" data-status={status} value={status} disabled={pending} aria-label="Etapa"
        onChange={(e) => {
          const next = e.target.value;
          start(async () => {
            setFailed(false);
            try {
              setFailed(!(await changeStatus(id, next)).ok);
            } catch {
              setFailed(true);
            }
          });
        }}
      >
        {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
      </select>
      {failed && <small className="adm-error" role="alert">No se guardó</small>}
    </span>
  );
}
