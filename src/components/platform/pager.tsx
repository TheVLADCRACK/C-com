import Link from "next/link";
import { Icon } from "@/components/ui/icons";

export function Pager({ page, pages, href, total }: { page: number; pages: number; href: (page: number) => string; total?: string }) {
  if (pages <= 1 && !total) return null;
  return (
    <nav className="nx-pager" aria-label="Pages">
      <span>{total ?? `Page ${page} sur ${pages}`}</span>
      {pages > 1 && <span style={{ display: "flex", gap: 8, alignItems: "center" }}>
        {total && <span className="num">{page} / {pages}</span>}
        <Link className="nx-btn sm icon" aria-disabled={page <= 1} aria-label="Page précédente" href={href(Math.max(1, page - 1))}><Icon name="chevronLeft" size={16} /></Link>
        <Link className="nx-btn sm icon" aria-disabled={page >= pages} aria-label="Page suivante" href={href(Math.min(pages, page + 1))}><Icon name="chevronRight" size={16} /></Link>
      </span>}
    </nav>
  );
}
