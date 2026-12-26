"use client";

import { useState } from "react";
import { CATEGORIES, TONES, type CategoryId, type GameConfig, type Tone } from "@/lib/config/types";
import { formatPrice } from "@/lib/format";
import { saveSection } from "../../actions";
import { Check, NumberField, SaveBar, TextField } from "../fields";
import { useSave } from "../useSave";
import { PhotosField } from "./PhotosField";

const TONE_NAMES: Record<Tone, string> = {
  orange: "Naranja", blue: "Celeste", yellow: "Amarillo", pink: "Rosa",
  green: "Verde", purple: "Violeta", red: "Rojo", aqua: "Turquesa",
};

// `key` identifica la fila en pantalla: un juego nuevo todavía no tiene id.
type Row = GameConfig & { key: string };

function priceLabel(game: GameConfig) {
  if (!game.modes.length) return "A cotizar";
  const min = Math.min(...game.modes.map((m) => m.pricePerHour));
  return `${game.modes.length > 1 ? "Desde " : ""}${formatPrice(min)} por hora`;
}

export function GamesEditor({ initial }: { initial: GameConfig[] }) {
  const save = useSave();
  const [games, setGames] = useState<Row[]>(() => initial.map((g) => ({ ...g, key: g.id })));
  const [open, setOpen] = useState<string | null>(null);

  const update = (key: string, changes: Partial<GameConfig>) => {
    setGames((all) => all.map((g) => (g.key === key ? { ...g, ...changes } : g)));
    save.touch();
  };
  const move = (index: number, by: number) => {
    setGames((all) => {
      const next = [...all];
      const [row] = next.splice(index, 1);
      next.splice(index + by, 0, row);
      return next;
    });
    save.touch();
  };
  const add = () => {
    const key = `nuevo-${Date.now()}`;
    setGames((all) => [
      { key, id: "", name: "", tagline: "", detail: "", tone: "orange", category: "accion", inCatalog: false, inCalculator: true, modes: [] },
      ...all,
    ]);
    setOpen(key);
    save.touch();
  };

  return (
    <>
      <div className="adm-head">
        <div>
          <h1>Juegos</h1>
          <p className="adm-muted">En la web se ven en este orden.</p>
        </div>
        <button type="button" className="adm-btn adm-btn-alt" onClick={add}>Agregar juego</button>
      </div>
      {!games.length && <p className="adm-card adm-muted">Todavía no hay juegos.</p>}
      <ul className="adm-games">
        {games.map((g, index) => {
          const isOpen = open === g.key;
          return (
            <li key={g.key} className="adm-card">
              <div className="adm-game-row">
                <span className="adm-thumb" style={{ background: TONES[g.tone] }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {g.photo && <img src={g.photo.src} alt="" loading="lazy" />}
                </span>
                <button type="button" className="adm-game-name" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : g.key)}>
                  <b>{g.name || "Juego nuevo"}</b><small>{priceLabel(g)}</small>
                </button>
                <Check label="En el catálogo" checked={g.inCatalog} onChange={(v) => update(g.key, { inCatalog: v })} />
                <Check label="En la calculadora" checked={g.inCalculator} onChange={(v) => update(g.key, { inCalculator: v })} />
                <span className="adm-move">
                  <button type="button" aria-label={`Subir ${g.name}`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
                  <button type="button" aria-label={`Bajar ${g.name}`} disabled={index === games.length - 1} onClick={() => move(index, 1)}>↓</button>
                </span>
              </div>
              {isOpen && (
                <div className="adm-game-edit">
                  <div className="adm-grid">
                    <TextField label="Nombre" maxLength={80} value={g.name} onChange={(name) => update(g.key, { name })} />
                    <label className="adm-field"><span>Categoría</span>
                      <select value={g.category} onChange={(e) => update(g.key, { category: e.target.value as CategoryId })}>
                        {CATEGORIES.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                    </label>
                    <TextField label="Resumen" maxLength={160} value={g.tagline} onChange={(tagline) => update(g.key, { tagline })} />
                    <TextField label="Detalle" maxLength={120} value={g.detail} onChange={(detail) => update(g.key, { detail })} placeholder="Exterior · por equipos" />
                    <label className="adm-field"><span>Color</span>
                      <select value={g.tone} onChange={(e) => update(g.key, { tone: e.target.value as Tone })}>
                        {Object.entries(TONE_NAMES).map(([id, name]) => <option key={id} value={id}>{name}</option>)}
                      </select>
                    </label>
                    <TextField label="Link de Instagram" maxLength={300} value={g.instagramUrl ?? ""} onChange={(instagramUrl) => update(g.key, { instagramUrl })} />
                  </div>
                  <label className="adm-field"><span>Descripción</span>
                    <textarea rows={4} maxLength={2000} value={g.description ?? ""} onChange={(e) => update(g.key, { description: e.target.value })} />
                  </label>
                  <h3>Fotos</h3>
                  <PhotosField
                    gameName={g.name} photos={[...(g.photo ? [g.photo] : []), ...(g.gallery ?? [])]}
                    onChange={([photo, ...gallery]) => update(g.key, { photo, gallery })}
                  />
                  <h3>Precio por hora</h3>
                  {!g.modes.length && <p className="adm-muted">Sin precio: en la calculadora sale “a cotizar”.</p>}
                  {g.modes.map((m, i) => {
                    const set = (changes: Partial<typeof m>) =>
                      update(g.key, { modes: g.modes.map((x, k) => (k === i ? { ...x, ...changes } : x)) });
                    return (
                      <div className="adm-grid adm-mode" key={i}>
                        <TextField label="Modalidad" maxLength={40} value={m.name} onChange={(name) => set({ name })} />
                        <NumberField label="Precio" prefix="$" value={m.pricePerHour || null} onChange={(v) => set({ pricePerHour: v ?? 0 })} />
                        <button type="button" className="adm-link adm-danger" onClick={() => update(g.key, { modes: g.modes.filter((_, k) => k !== i) })}>Quitar</button>
                        <TextField label="Qué incluye" maxLength={200} value={m.description ?? ""} onChange={(description) => set({ description })} />
                      </div>
                    );
                  })}
                  <button type="button" className="adm-btn adm-btn-alt" onClick={() => update(g.key, { modes: [...g.modes, { name: g.modes.length ? "" : "Única", pricePerHour: 0 }] })}>
                    {g.modes.length ? "Agregar modalidad" : "Agregar precio"}
                  </button>
                  <div className="adm-game-remove">
                    <button type="button" className="adm-link adm-danger" onClick={() => { setGames((all) => all.filter((x) => x.key !== g.key)); save.touch(); }}>
                      Eliminar juego
                    </button>
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
      <SaveBar state={save} onSave={() => save.run(() => saveSection("games", games.map(({ key: _key, ...g }) => g)))} />
    </>
  );
}
