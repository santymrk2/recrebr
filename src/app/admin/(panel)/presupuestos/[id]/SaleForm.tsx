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
      <h2>Venta</h2>
      <label className="adm-field">
        <span>Etapa</span>
        <select value={status} onChange={(e) => { setStatus(e.target.value as QuoteStatus); save.touch(); }}>
          {STATUSES.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
        </select>
      </label>
      <NumberField
        label="Precio final" prefix="$" value={finalPrice} onChange={(v) => { setFinalPrice(v); save.touch(); }}
        hint={`Vacío = total calculado, ${formatPrice(quote.details.total)}`}
      />
      <NumberField label="Seña recibida" prefix="$" value={deposit} onChange={(v) => { setDeposit(v); save.touch(); }} />
      {Number.isFinite(owed) && <p>Falta cobrar: <b>{formatPrice(Math.max(owed, 0))}</b></p>}
      <label className="adm-field">
        <span>Notas internas</span>
        <textarea rows={5} value={notes} onChange={(e) => { setNotes(e.target.value); save.touch(); }} />
      </label>
      <SaveBar state={save} onSave={() => save.run(() => saveSale(quote.id, { status, finalPrice, deposit, notes }))} />
    </section>
  );
}
