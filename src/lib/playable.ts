/** Juegos del catálogo que además se pueden jugar en el sitio, en /jugar/<id>. */
export const PLAYABLE = ["dinos-inflables", "laser-shot", "hyperfutbol", "sumo", "jenga-xl", "burbu-futbol"] as const;

export type PlayableId = (typeof PLAYABLE)[number];

export const isPlayable = (id: string): id is PlayableId => (PLAYABLE as readonly string[]).includes(id);

export const playUrl = (id: PlayableId) => `/jugar/${id}`;
