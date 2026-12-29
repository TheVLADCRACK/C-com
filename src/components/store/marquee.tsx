export type Speed = "lent" | "normal" | "rapide";
const SECONDS: Record<Speed, number> = { lent: 8, normal: 5, rapide: 3 };

/**
 * Bandeau défilant sans fin. Le contenu est répété pour remplir l'écran ; seule la première copie compte pour les lecteurs d'écran et le clavier.
 * Il s'arrête au survol, au toucher et au clavier, et ne bouge pas si le visiteur a réduit les animations.
 */
export function Marquee({ items, copy, speed = "normal", reverse, className = "", ...p }: { items: React.ReactNode[]; copy?: React.ReactNode[]; speed?: Speed; reverse?: boolean } & React.HTMLAttributes<HTMLDivElement>) {
  if (!items.length) return null;
  const half = Math.ceil(12 / items.length), groups = half * 2;
  return (
    <div {...p} className={`tb-marquee ${className}`} data-reverse={reverse || undefined}>
      <div className="run" style={{ animationDuration: `${half * items.length * SECONDS[speed]}s` }}>
        {Array.from({ length: groups }, (_, i) => <div key={i} className="group" inert={i > 0} aria-hidden={i > 0 || undefined}>{i ? copy ?? items : items}</div>)}
      </div>
    </div>
  );
}
