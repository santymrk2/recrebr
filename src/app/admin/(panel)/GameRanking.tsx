import type { GameCount } from "@/lib/gameEvents";

const TOP = 5;

function Rows({ games, max, start = 1 }: { games: GameCount[]; max: number; start?: number }) {
  return (
    <ol className="adm-rank" start={start}>
      {games.map(({ id, name, count }) => (
        <li key={id}>
          <span>{name}</span>
          <b>{count.toLocaleString("es-AR")}</b>
          <i style={{ width: `${(count / max) * 100}%` }} aria-hidden="true" />
        </li>
      ))}
    </ol>
  );
}

export function GameRanking({ title, games, empty }: { title: string; games: GameCount[]; empty: string }) {
  const max = games[0]?.count;
  return (
    <section className="adm-card">
      <h2>{title}</h2>
      {games.length ? <Rows games={games.slice(0, TOP)} max={max} /> : <p className="adm-muted">{empty}</p>}
      {games.length > TOP && (
        <details className="adm-rank-more">
          <summary>Ver los demás</summary>
          <Rows games={games.slice(TOP)} max={max} start={TOP + 1} />
        </details>
      )}
    </section>
  );
}
