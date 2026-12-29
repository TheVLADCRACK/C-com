/** Squelette affiché tout de suite pendant la lecture des données : en-tête, chiffres, tableau. */
export default function Loading() {
  const bar = (h: number, w: number | string = "100%") => <div className="nx-skel" style={{ height: h, width: w }} />;
  return (
    <div className="nx-grid" role="status" aria-label="Chargement" style={{ gap: 20 }}>
      <div className="nx-grid" style={{ gap: 10 }}>{bar(28, 240)}{bar(16, "min(420px, 80%)")}</div>
      <div className="nx-grid k4">{[0, 1, 2, 3].map((i) => <div key={i}>{bar(104)}</div>)}</div>
      {bar(360)}
    </div>
  );
}
