import Link from "next/link";
import { NewPasswordForm } from "@/components/platform/auth-forms";
import { AuthShell } from "@/components/platform/auth-shell";

export const metadata = { title: "Nouveau mot de passe" };

export default async function NewPassword({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return typeof token === "string" && token
    ? <AuthShell title="Nouveau mot de passe"><NewPasswordForm token={token} /></AuthShell>
    : <AuthShell title="Lien incomplet" lead="Ouvrez le lien reçu par email en entier, ou demandez-en un autre." links={<Link href="/connexion/reinitialiser">Demander un nouveau lien</Link>}>{null}</AuthShell>;
}
