import Link from "next/link";
import { LoginForm } from "@/components/platform/auth-forms";
import { AuthShell } from "@/components/platform/auth-shell";

export const metadata = { title: "Connexion" };

export default function Login() {
  return <AuthShell title="Connexion" links={<Link href="/connexion/reinitialiser">Mot de passe oublié</Link>}><LoginForm /></AuthShell>;
}
