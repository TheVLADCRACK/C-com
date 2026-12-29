"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { one, q } from "@/lib/db";
import { env } from "@/lib/env";
import { clientIpHash, rateLimit, safeEqual, sha256 } from "@/lib/security";
import { ALERTS } from "@/lib/telegram";
import { currentStaff, isOwner, neonAuth } from "./auth";
import { readInvite } from "./repo";
import { alertTeam } from "./telegram";

export type AuthState = { error?: string } | undefined;

const SignIn = z.object({ email: z.email().max(200), password: z.string().min(1).max(200) }).strict();

export async function signInAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = SignIn.safeParse({ email: form.get("email"), password: form.get("password") });
  if (!parsed.success) return { error: "Email ou mot de passe invalide." };
  if (!(await rateLimit(`login:${await clientIpHash()}`, 10, 900))) {
    await alertTeam(ALERTS.attack("Plus de 10 essais de connexion en 15 minutes depuis la même adresse. Elle est bloquée 15 minutes."), { key: "connexion", seconds: 3600 });
    return { error: "Trop de tentatives. Réessayez dans 15 minutes." };
  }
  const { data, error } = await neonAuth().signIn.email({ email: parsed.data.email.toLowerCase(), password: parsed.data.password });
  if (error || !data?.user?.id) return { error: "Email ou mot de passe incorrect." };
  // Le cookie de session n'est lisible qu'à la requête suivante : on vérifie l'équipe avec l'utilisateur renvoyé.
  if (!(await one("SELECT 1 FROM ecom.staff WHERE user_id = $1 AND active", [data.user.id]))) {
    await neonAuth().signOut();
    return { error: "Ce compte n'a pas accès à l'outil." };
  }
  redirect("/");
}

const Account = { name: z.string().trim().min(2).max(80), password: z.string().min(12).max(200) };
const OwnerSignUp = z.object({ ...Account, email: z.email().max(200), token: z.string().min(8).max(200) }).strict();
const InviteSignUp = z.object({ ...Account, invitation: z.string().min(20).max(100) }).strict();

/** Compte Neon Auth pour cet email : créé, ou ouvert avec le même mot de passe s'il existe déjà. */
async function openAccount(email: string, password: string, name: string) {
  const up = await neonAuth().signUp.email({ email, password, name });
  if (!up.error && up.data?.user?.id) return up.data.user.id;
  const inn = await neonAuth().signIn.email({ email, password });
  return inn.error ? null : (inn.data?.user?.id ?? null);
}

async function join(userId: string, email: string, name: string, areas: string[], storeIds: string[] | null, action: string) {
  const s = await one<{ id: string }>(
    `INSERT INTO ecom.staff (user_id, email, name, areas, store_ids) VALUES ($1,$2,$3,$4,$5)
     ON CONFLICT (user_id) DO UPDATE SET active = true, name = EXCLUDED.name, areas = EXCLUDED.areas, store_ids = EXCLUDED.store_ids RETURNING id`, [userId, email, name, areas, storeIds]);
  if (s) await q("INSERT INTO ecom.audit_log (actor_id, actor_name, action, target) VALUES ($1,$2,$3,$4)", [s.id, name, action, email]);
  await alertTeam(ALERTS.member(name, `${action}.`));
}

/** Premier accès : seulement une adresse de ADMIN_EMAILS, avec le code d'installation. */
export async function signUpAction(_: AuthState, form: FormData): Promise<AuthState> {
  const d = OwnerSignUp.safeParse({ name: form.get("name"), email: form.get("email"), password: form.get("password"), token: form.get("token") });
  if (!d.success) return { error: "Vérifiez les champs : mot de passe de 12 caractères minimum." };
  if (!(await rateLimit(`signup:${await clientIpHash()}`, 5, 3600))) return { error: "Trop de tentatives. Réessayez dans une heure." };
  const email = d.data.email.toLowerCase();
  // Même réponse dans les deux cas : on ne révèle pas quelles adresses sont propriétaires.
  if (!safeEqual(d.data.token, env().ADMIN_SETUP_TOKEN) || !isOwner(email)) {
    await alertTeam(ALERTS.attack("Quelqu'un a essayé de créer un accès propriétaire avec une adresse ou un code faux."), { key: "proprietaire", seconds: 3600 });
    return { error: "Adresse ou code d'installation refusé." };
  }
  const userId = await openAccount(email, d.data.password, d.data.name);
  if (!userId) return { error: "Un compte existe déjà avec un autre mot de passe. Utilisez « Mot de passe oublié »." };
  await join(userId, email, d.data.name, [], null, "Création de l'accès propriétaire");
  redirect("/");
}

/** Invitation : l'email et les droits viennent de l'invitation du propriétaire, jamais du formulaire. */
export async function acceptInviteAction(_: AuthState, form: FormData): Promise<AuthState> {
  const d = InviteSignUp.safeParse({ name: form.get("name"), password: form.get("password"), invitation: form.get("invitation") });
  if (!d.success) return { error: "Vérifiez les champs : mot de passe de 12 caractères minimum." };
  if (!(await rateLimit(`invite:${await clientIpHash()}`, 10, 3600))) return { error: "Trop de tentatives. Réessayez dans une heure." };
  const inv = await readInvite(d.data.invitation);
  if (!inv) return { error: "Invitation expirée ou déjà utilisée. Demandez-en une nouvelle au propriétaire." };
  const userId = await openAccount(inv.email, d.data.password, d.data.name);
  if (!userId) return { error: "Un compte existe déjà pour cette adresse : saisissez son mot de passe actuel." };
  // Marquée utilisée seulement après la création du compte ; la garde évite un double usage simultané.
  if (!(await one("UPDATE ecom.staff_invites SET used_at = now() WHERE token_hash = $1 AND used_at IS NULL RETURNING token_hash", [sha256(d.data.invitation)]))) return { error: "Invitation déjà utilisée." };
  await join(userId, inv.email, d.data.name, inv.areas, inv.store_ids, "Invitation acceptée");
  redirect("/");
}

export async function signOutAction() {
  await neonAuth().signOut();
  redirect("/connexion");
}

/** « Déconnecter tous les appareils » : révoque toutes les sessions du compte, puis reconnecte sur la page de connexion. */
export async function signOutEverywhereAction() {
  const s = await currentStaff();
  if (s) await q("INSERT INTO ecom.audit_log (actor_id, actor_name, action) VALUES ($1,$2,'Déconnexion de tous les appareils')", [s.id, s.name]);
  await neonAuth().revokeSessions();
  redirect("/connexion");
}

const ResetReq = z.object({ email: z.email().max(200) }).strict();
/** Demande de lien : même réponse que l'email existe ou non (aucune énumération des comptes). */
export async function requestResetAction(_: AuthState, form: FormData): Promise<AuthState & { sent?: boolean }> {
  const parsed = ResetReq.safeParse({ email: form.get("email") });
  if (!parsed.success) return { error: "Email invalide." };
  if (await rateLimit(`reset:${await clientIpHash()}`, 5, 3600)) {
    await neonAuth().requestPasswordReset({ email: parsed.data.email.toLowerCase(), redirectTo: `${env().APP_URL}/connexion/nouveau-mot-de-passe` }).catch(() => {});
  }
  return { sent: true };
}

const ResetSet = z.object({ token: z.string().min(10).max(500), password: z.string().min(12).max(200) }).strict();
export async function resetPasswordAction(_: AuthState, form: FormData): Promise<AuthState> {
  const parsed = ResetSet.safeParse({ token: form.get("token"), password: form.get("password") });
  if (!parsed.success) return { error: "Mot de passe de 12 caractères minimum." };
  const { error } = await neonAuth().resetPassword({ newPassword: parsed.data.password, token: parsed.data.token });
  if (error) return { error: "Lien expiré ou déjà utilisé. Demandez un nouveau lien." };
  redirect("/connexion");
}
