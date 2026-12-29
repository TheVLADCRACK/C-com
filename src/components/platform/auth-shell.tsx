import { InstallApp } from "./install";

/** Pages d'accès : le formulaire au centre exact de la page, la marque au-dessus sur le même axe. */
export function AuthShell({ title, lead, links, children }: { title: string; lead?: string; links?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="nx-auth">
      <div className="nx-brand"><img src="/logo.svg" alt="" /><span>C-com</span></div>
      <div className="form"><div><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</div>{children}{links && <div className="links">{links}</div>}</div>
      <InstallApp />
    </main>
  );
}
