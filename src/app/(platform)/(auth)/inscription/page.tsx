import Link from "next/link";
import { SignupForm } from "@/components/platform/auth-forms";
import { AuthShell } from "@/components/platform/auth-shell";
import { readInvite } from "@/server/repo";

export const metadata = { title: "Créer votre accès" };

export default async function Signup({ searchParams }: { searchParams: Promise<{ invitation?: string }> }) {
  const { invitation } = await searchParams, login = <Link href="/connexion">J'ai déjà un accès</Link>;
  if (!invitation) return <AuthShell title="Premier accès" lead="Réservé au propriétaire. Les autres membres reçoivent un lien d'invitation." links={login}><SignupForm /></AuthShell>;
  const inv = typeof invitation === "string" && invitation.length < 100 ? await readInvite(invitation) : null;
  return inv
    ? <AuthShell title="Rejoindre l'équipe" lead="Choisissez votre nom et votre mot de passe." links={login}><SignupForm invitation={invitation} email={inv.email} /></AuthShell>
    : <AuthShell title="Invitation expirée" lead="Ce lien a déjà servi ou n'est plus valable. Demandez-en un nouveau au propriétaire." links={login}>{null}</AuthShell>;
}
