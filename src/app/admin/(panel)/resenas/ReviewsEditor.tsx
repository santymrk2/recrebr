"use client";

import { useState } from "react";
import type { Review } from "@/lib/config/types";
import { saveSection } from "../../actions";
import { SaveBar, TextField } from "../fields";
import { Grip, SortableItem, SortableList } from "../Sortable";
import { useSave } from "../useSave";

export function ReviewsEditor({ initial }: { initial: Review[] }) {
  const save = useSave();
  const [reviews, setReviews] = useState(initial);
  const [open, setOpen] = useState<string | null>(null);

  const change = (next: Review[]) => { setReviews(next); save.touch(); };
  const update = (id: string, changes: Partial<Review>) =>
    change(reviews.map((r) => (r.id === id ? { ...r, ...changes } : r)));
  const add = () => {
    const id = `r${Date.now()}`;
    change([{ id, name: "", event: "", text: "" }, ...reviews]);
    setOpen(id);
  };

  return (
    <>
      <div className="adm-head">
        <h1>Reseñas</h1>
        <button type="button" className="adm-btn adm-btn-alt" onClick={add}>Agregar reseña</button>
      </div>
      {!reviews.length && <p className="adm-card adm-muted">Todavía no hay reseñas. La sección aparece en la web cuando cargás la primera.</p>}
      <SortableList
        className="adm-games" items={reviews} getId={(r) => r.id} onChange={change}
        onStart={(id) => setOpen((current) => (current === id ? null : current))}
      >
        {reviews.map((r) => {
          const isOpen = open === r.id;
          return (
            <SortableItem key={r.id} id={r.id} className="adm-card">{(handle) => (<>
              <div className="adm-game-row">
                <button {...handle} className="adm-handle" aria-label={`Mover la reseña de ${r.name || "alguien sin nombre"}`}><Grip /></button>
                <button type="button" className="adm-game-name" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : r.id)}>
                  <b>{r.name || "Reseña nueva"}</b><small className="adm-review-text">{r.text}</small>
                </button>
              </div>
              {isOpen && (
                <div className="adm-game-edit">
                  <div className="adm-grid">
                    <TextField label="Nombre" maxLength={60} value={r.name} onChange={(name) => update(r.id, { name })} />
                    <TextField label="Evento" maxLength={80} value={r.event} onChange={(event) => update(r.id, { event })} placeholder="Cumpleaños en Olivos" />
                  </div>
                  <label className="adm-field"><span>Reseña</span>
                    <textarea rows={4} maxLength={400} value={r.text} onChange={(e) => update(r.id, { text: e.target.value })} />
                  </label>
                  <div className="adm-game-remove">
                    <button type="button" className="adm-link adm-danger" onClick={() => change(reviews.filter((x) => x.id !== r.id))}>
                      Eliminar reseña
                    </button>
                  </div>
                </div>
              )}
            </>)}</SortableItem>
          );
        })}
      </SortableList>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("reviews", reviews))} />
    </>
  );
}
