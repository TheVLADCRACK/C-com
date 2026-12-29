import Link from "next/link";
import { ResetRequestForm } from "@/components/platform/auth-forms";
import { AuthShell } from "@/components/platform/auth-shell";

export const metadata = { title: "Mot de passe oublié" };

export default function Reset() {
  return <AuthShell title="Mot de passe oublié" lead="Nous envoyons un lien si cette adresse a un accès." links={<Link href="/connexion">Retour à la connexion</Link>}><ResetRequestForm /></AuthShell>;
}
