/** Alto en escritorio y en celular. */
type Size = [desktop: number, mobile: number];

const height = ([desktop, mobile]: Size) => ({ "--h": `${desktop}px`, "--h-mobile": `${mobile}px` }) as React.CSSProperties;

/**
 * Lo que se ve mientras carga una pantalla: su título y bloques del mismo alto
 * que el contenido, para que nada se mueva al llegar.
 */
export function Skeleton({ title, head, blocks = [], row }: {
  title?: string;
  /** Alto del encabezado cuando tiene algo más que el título. */
  head?: Size;
  blocks?: Size[];
  /** Alto de cada fila, en las pantallas que son una lista. */
  row?: Size;
}) {
  return (
    <>
      <p className="adm-sr" role="status">Cargando…</p>
      <div className={title ? "adm-skel-head" : "adm-skel-head adm-skel"} style={head && height(head)}>
        {title && <h1>{title}</h1>}
      </div>
      {blocks.map((size, i) => <div key={i} className="adm-card adm-skel" style={height(size)} />)}
      {row && (
        <div className="adm-quotes">
          {Array.from({ length: 8 }, (_, i) => <div key={i} className="adm-card adm-skel" style={height(row)} />)}
        </div>
      )}
    </>
  );
}
