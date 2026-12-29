const Brand = () => <div className="nx-brand"><img src="/logo.svg" alt="" /><span>C-com</span></div>;

/** Pages d'accès : la marque d'un côté, un seul formulaire de l'autre. */
export function AuthShell({ title, lead, links, children }: { title: string; lead?: string; links?: React.ReactNode; children: React.ReactNode }) {
  return (
    <main className="nx-auth">
      <div className="side" aria-hidden="true"><Brand /><p>Vos boutiques, vos ventes, au même endroit.</p><img className="mark" src="/logo.svg" alt="" /></div>
      <div className="form"><div><Brand /><div><h1>{title}</h1>{lead && <p className="lead">{lead}</p>}</div>{children}{links && <div className="links">{links}</div>}</div></div>
    </main>
  );
}
