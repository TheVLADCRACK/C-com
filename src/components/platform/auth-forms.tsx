"use client";
import { useActionState } from "react";
import { acceptInviteAction, type AuthState, requestResetAction, resetPasswordAction, signInAction, signUpAction } from "@/server/auth-actions";

const Err = ({ s }: { s: AuthState }) => (s?.error ? <p role="alert" className="nx-alert" style={{ color: "var(--nx-red)", borderColor: "var(--nx-red-line)", background: "var(--nx-red-bg)" }}>{s.error}</p> : null);

export function LoginForm() {
  const [state, action, pending] = useActionState(signInAction, undefined);
  return (
    <form className="nx-grid" action={action}>
      <Err s={state} />
      <label className="nx-field"><span>Email</span><input className="nx-input" type="email" name="email" autoComplete="email" required /></label>
      <label className="nx-field"><span>Mot de passe</span><input className="nx-input" type="password" name="password" autoComplete="current-password" required /></label>
      <button className="nx-btn dark" type="submit" disabled={pending}>{pending ? "Connexion…" : "Se connecter"}</button>
    </form>
  );
}

const NewPassword = ({ label = "Mot de passe" }: { label?: string }) => <label className="nx-field"><span>{label}</span><input className="nx-input" type="password" name="password" autoComplete="new-password" required minLength={12} maxLength={200} /><small>12 caractères minimum.</small></label>;

/** Premier accès du propriétaire (code d'installation), ou invitation d'un membre (`invitation`). */
export function SignupForm({ invitation, email }: { invitation?: string; email?: string }) {
  const [state, action, pending] = useActionState(invitation ? acceptInviteAction : signUpAction, undefined);
  return (
    <form className="nx-grid" action={action}>
      <Err s={state} />
      {invitation && <input type="hidden" name="invitation" value={invitation} />}
      <label className="nx-field"><span>Email</span><input className="nx-input" type="email" name={invitation ? undefined : "email"} autoComplete="email" required readOnly={!!invitation} defaultValue={email} /></label>
      <label className="nx-field"><span>Nom</span><input className="nx-input" name="name" autoComplete="name" required minLength={2} maxLength={80} /></label>
      <NewPassword />
      {!invitation && <label className="nx-field"><span>Code d'installation</span><input className="nx-input mono" type="password" name="token" autoComplete="off" required /></label>}
      <button className="nx-btn dark" type="submit" disabled={pending}>{pending ? "Création…" : "Créer mon accès"}</button>
    </form>
  );
}

export function ResetRequestForm() {
  const [state, action, pending] = useActionState(requestResetAction, undefined);
  if (state && "sent" in state && state.sent) return <p className="nx-alert" role="status">Si cette adresse correspond à un membre de l'équipe, un lien vient d'être envoyé. Pensez à vérifier les courriers indésirables.</p>;
  return (
    <form className="nx-grid" action={action}>
      <Err s={state} />
      <label className="nx-field"><span>Email</span><input className="nx-input" type="email" name="email" autoComplete="email" required /></label>
      <button className="nx-btn dark" type="submit" disabled={pending}>Envoyer le lien</button>
    </form>
  );
}

export function NewPasswordForm({ token }: { token: string }) {
  const [state, action, pending] = useActionState(resetPasswordAction, undefined);
  return (
    <form className="nx-grid" action={action}>
      <Err s={state} />
      <input type="hidden" name="token" value={token} />
      <NewPassword label="Nouveau mot de passe" />
      <button className="nx-btn dark" type="submit" disabled={pending}>Enregistrer</button>
    </form>
  );
}
