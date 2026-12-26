"use client";

import { useState } from "react";
import { formatPrice } from "@/lib/format";
import { STATUSES, type Quote, type QuoteStatus } from "@/lib/quotes/types";
import { saveSale } from "../../../actions";
import { NumberField, SaveBar } from "../../fields";
import { useSave } from "../../useSave";

export function SaleForm({ quote }: { quote: Quote }) {
  const save = useSave();
  const [status, setStatus] = useState<QuoteStatus>(quote.status);
  const [finalPrice, setFinalPrice] = useState(quote.finalPrice);
  const [deposit, setDeposit] = useState(quote.deposit);
  const [notes, setNotes] = useState(quote.notes);
  const owed = (finalPrice ?? quote.details.total) - (deposit ?? 0);
  return (
    <section className="adm-card adm-stack">
      <h2>La venta</h2>
      <fieldset className="adm-stages">
        <legend>Etapa</legend>
        {STATUSES.map((s) => (
          <label key={s.id} data-status={s.id}>
            <input type="radio" name="status" checked={status === s.id} onChange={() => { setStatus(s.id); save.touch(); }} />
            {s.name}
          </label>
        ))}
      </fieldset>
      <NumberField
        label="Precio final" prefix="$" value={finalPrice} onChange={(v) => { setFinalPrice(v); save.touch(); }}
        hint={`Si lo dejás vacío vale el total calculado: ${formatPrice(quote.details.total)}`}
      />
      <NumberField label="Seña recibida" prefix="$" value={deposit} onChange={(v) => { setDeposit(v); save.touch(); }} />
      {Number.isFinite(owed) && <p>Falta cobrar: <b>{formatPrice(Math.max(owed, 0))}</b></p>}
      <label className="adm-field">
        <span>Notas internas</span>
        <textarea rows={5} value={notes} onChange={(e) => { setNotes(e.target.value); save.touch(); }} />
        <small>El cliente no las ve.</small>
      </label>
      <SaveBar state={save} onSave={() => save.run(() => saveSale(quote.id, { status, finalPrice, deposit, notes }))} />
    </section>
  );
}
