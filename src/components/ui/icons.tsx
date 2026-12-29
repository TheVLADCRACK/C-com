import { ICONS } from "./icon-paths";

export type IconName = keyof typeof ICONS;
const SOLID = new Set<IconName>(["facebook", "instagram", "tiktok", "whatsapp"]);

/** Icône Lucide. Les tracés viennent de scripts/tabula-build.mjs : pour en ajouter une, compléter la table UI. */
export function Icon({ name, size = 18, className }: { name: IconName; size?: number; className?: string }) {
  const solid = SOLID.has(name);
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={solid ? "currentColor" : "none"} stroke={solid ? "none" : "currentColor"} strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className={className}>
      <path d={ICONS[name]} />
    </svg>
  );
}
