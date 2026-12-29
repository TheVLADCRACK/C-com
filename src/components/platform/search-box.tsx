import Form from "next/form";
import { Icon } from "@/components/ui/icons";

/** Recherche d'un tableau : dans l'adresse (?q=), donc partageable et conservée au retour. */
export function SearchBox({ action, q, placeholder, keep = {} }: { action: string; q: string; placeholder: string; keep?: Record<string, string> }) {
  return (
    <Form action={action} className="nx-search" role="search">
      <Icon name="search" size={16} />
      {Object.entries(keep).map(([k, v]) => v && <input key={k} type="hidden" name={k} value={v} />)}
      <input key={q} type="search" name="q" defaultValue={q} placeholder={placeholder} aria-label={placeholder} />
    </Form>
  );
}
