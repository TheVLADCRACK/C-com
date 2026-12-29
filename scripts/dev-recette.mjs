// Lance Next (dev par défaut, ou « build » puis « start » pour la version de production) sur la copie de test (branche Neon « test-recette ») :
// les variables de .env.test-recette remplacent celles de .env.local pour ce processus seulement.
import { readFileSync } from "node:fs";
import { spawn } from "node:child_process";

for (const line of readFileSync(new URL("../.env.test-recette", import.meta.url), "utf8").split("\n")) {
  const m = /^([A-Z0-9_]+)=(.*)$/.exec(line.trim());
  if (m) process.env[m[1]] = m[2].replace(/^"(.*)"$/, "$1");
}
// Les clés réelles de .env.local ne servent jamais ici : aucun paiement ni aucune alerte ne peut partir d'un essai.
for (const k of ["SEBPAY_PUBLIC_KEY", "SEBPAY_SECRET_KEY", "SEBPAY_WEBHOOK_SECRET", "SASPAY_API_KEY", "SASPAY_WEBHOOK_SECRET", "GENIUSPAY_API_KEY", "GENIUSPAY_API_SECRET", "GENIUSPAY_WEBHOOK_SECRET", "TELEGRAM_BOT_TOKEN"]) process.env[k] = "";
const mode = process.argv[2] ?? "dev";
spawn(process.execPath, ["node_modules/next/dist/bin/next", mode, ...(mode === "build" ? [] : ["-p", "3000"])], { stdio: "inherit", env: process.env }).on("exit", (c) => process.exit(c ?? 0));
