import "server-only";
import { z } from "zod";

const schema = z.object({
  DATABASE_URL: z.string().startsWith("postgres"),
  NEON_AUTH_BASE_URL: z.url(),
  NEON_AUTH_COOKIE_SECRET: z.string().min(32),
  AWS_ENDPOINT_URL_S3: z.url(),
  AWS_REGION: z.string().min(2),
  S3_BUCKET: z.string().min(3),
  AWS_ACCESS_KEY_ID: z.string().min(8),
  AWS_SECRET_ACCESS_KEY: z.string().min(16),
  ADMIN_SETUP_TOKEN: z.string().min(24),
  ADMIN_EMAILS: z.string().default("").transform((v) => v.split(",").map((e) => e.trim().toLowerCase()).filter(Boolean)),
  CRON_SECRET: z.string().min(24),
  TOKEN_SECRET: z.string().min(32),
  APP_URL: z.url(),
  CONTACT_EMAIL: z.email().default("contact@nerix.site"),
  SEBPAY_PUBLIC_KEY: z.string().regex(/^(pk_(test|live)_\S+)?$/).default(""),
  SEBPAY_SECRET_KEY: z.string().default(""),
  SEBPAY_WEBHOOK_SECRET: z.string().default(""),
  SASPAY_API_KEY: z.string().regex(/^(sk_(test|live)_\S+)?$/).default(""),
  SASPAY_WEBHOOK_SECRET: z.string().default(""),
  GENIUSPAY_API_KEY: z.string().regex(/^(pk_(sandbox|live)_\S+)?$/).default(""),
  GENIUSPAY_API_SECRET: z.string().default(""),
  GENIUSPAY_WEBHOOK_SECRET: z.string().trim().default(""),
  TELEGRAM_BOT_TOKEN: z.string().trim().default(""), // forme non imposée : une faute de copie ne doit pas arrêter les boutiques
});

export type Env = z.infer<typeof schema>;

let cached: Env | undefined;

/** Variables validées au premier usage : une variable manquante fait échouer immédiatement. */
export function env(): Env {
  if (!cached) {
    const parsed = schema.safeParse(process.env);
    if (!parsed.success) {
      const keys = parsed.error.issues.map((i) => i.path.join(".")).join(", ");
      throw new Error(`Configuration invalide : ${keys}`);
    }
    cached = parsed.data;
    const live = [cached.SEBPAY_PUBLIC_KEY, cached.SASPAY_API_KEY, cached.GENIUSPAY_API_KEY].some((k) => k.includes("_live_"));
    if (live && !cached.APP_URL.startsWith("https://")) { cached = undefined; throw new Error("Clé de paiement réelle hors production"); }
  }
  return cached;
}
