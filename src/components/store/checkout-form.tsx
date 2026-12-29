"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { Icon } from "@/components/ui/icons";
import { type Checkout, type FieldKey, missing } from "@/lib/checkout";
import { COUNTRY, inCur, isFcfa, lineIn, localTotal, mobileOf } from "@/lib/countries";
import { displayPhone } from "@/lib/format";
import { orderText, waLink } from "@/lib/wa";
import { COUNTRIES, PAY_LABEL, PAY_METHODS, type PayMethod } from "@/lib/payment";
import { MAX_QTY } from "@/lib/promo";
import type { City } from "@/lib/types";
import { placeOrder, saveCart } from "@/server/actions/shop";
import { useStore } from "./cart";
import { CountrySelect } from "./header";
import { DealRow, GiftRow, PromoField, useDeal } from "./promo";
import { slipKey, waKey } from "./slip";
import { readSource } from "./source";
import { track } from "./tracking";

export function CheckoutForm({ cities, storeSlug, countries, form: rules, direct, quick }: { /** Formulaire court dans la fiche produit : commande directe, ou envoyée sur WhatsApp. */ quick?: "order" | "whatsapp"; cities: City[]; storeSlug: string; /** Pays où l'on paie en ligne. */ countries: string[]; form: Checkout; direct?: { sku: string; qty: number } }) {
  const cart = useStore();
  const { base, t, money, cur, country } = cart, place = COUNTRY[country]!;
  const item = direct ? cart.find(direct.sku) : undefined;
  // Achat direct depuis la fiche produit : seul cet article, le panier n'est pas touché.
  const lines = item ? [{ ...item, qty: Math.max(1, Math.min(direct!.qty, item.available, MAX_QTY)) }] : cart.lines;
  const subtotal = lines.reduce((n, l) => n + l.qty * l.price, 0);
  const clear = item ? () => {} : cart.clear;
  const router = useRouter();
  const [cityId, setCityId] = useState("");
  const [sameWa, setSameWa] = useState(true);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState("");
  const [idemKey] = useState(() => (typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : ""));
  const [phone, setPhone] = useState("");
  const okPhone = mobileOf(phone, country);
  const city = cities.find((c) => c.id === cityId);
  const shipping = city?.fee ?? 0;
  const onlinePayments = countries.length > 0 && isFcfa(cur.code);
  const [chosen, setMethod] = useState<PayMethod>("cod"), method = onlinePayments ? chosen : "cod";
  const [payCountry, setPayCountry] = useState(countries.includes(country) ? country : countries[0] ?? "CM");
  const [paying, setPaying] = useState<string | null>(null);
  const { deal, code } = useDeal(lines, city ? shipping : null);
  // Total annoncé par le serveur quand le sien diffère (prix changé, promotion déjà utilisée) : c'est lui qui fait foi.
  const [quote, setQuote] = useState<{ total: number; discount: number } | null>(null);
  // Un cadeau est ajouté à la commande puis remisé : il ne change pas le total.
  const discount = quote ? quote.discount : deal && !deal.gift ? deal.amount : 0;
  const total = quote?.total ?? subtotal + shipping - discount;
  const due = quote ? money(quote.total) : inCur(localTotal({ lines, shipping, discount }, cur), cur);
  const started = lines.length > 0;
  // Panier abandonné : la saisie est envoyée 2 s après la dernière frappe, une fois le numéro valide.
  const saveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const lastSaved = useRef("");
  const remember = (form: HTMLFormElement) => {
    clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => {
      const f = new FormData(form);
      const get = (k: string) => String(f.get(k) ?? "").trim().slice(0, 60);
      if (!idemKey || !mobileOf(get("phone"), country)) return;
      const payload = { key: idemKey, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })), firstName: get("firstName"), lastName: get("lastName"), phone: get("phone"), cityId: get("city") };
      const sig = JSON.stringify(payload);
      if (sig === lastSaved.current) return;
      lastSaved.current = sig;
      saveCart(storeSlug, payload).catch(() => { lastSaved.current = ""; }); // échec : renvoyé à la prochaine saisie
    }, 2000);
  };
  useEffect(() => () => clearTimeout(saveTimer.current), []);
  useEffect(() => {
    if (started) track("InitiateCheckout", { value: subtotal, items: lines.map((l) => ({ id: l.sku, name: l.productName, value: l.price, quantity: l.qty })) });
    // eslint-disable-next-line react-hooks/exhaustive-deps -- une seule fois à l'ouverture du checkout
  }, [started]);

  if (!lines.length)
    return (
      <div className="sf-page"><div className="sf-wrap"><div className="sf-empty sf-glass"><strong>{t("Votre panier est vide.")}</strong><Link href={`${base}/shop`} className="sf-btn primary">{t("Voir la boutique")}</Link></div></div></div>
    );

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (busy) return;
    const f = new FormData(e.currentTarget);
    const viaWa = (e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "whatsapp";
    const get = (k: string) => String(f.get(k) ?? "").trim();
    const err: Record<string, string> = {};
    if (!get("firstName")) err.firstName = t("Indiquez votre prénom.");
    if (!get("lastName")) err.lastName = t("Indiquez votre nom.");
    if (!mobileOf(get("phone"), country)) err.phone = t("Numéro de mobile invalide, par exemple {0}.", place.sample);
    if (!sameWa && get("whatsapp") && !mobileOf(get("whatsapp"), country)) err.whatsapp = t("Numéro WhatsApp invalide.");
    if (get("email") && !/^\S+@\S+\.\S+$/.test(get("email"))) err.email = t("Email invalide.");
    if (!cityId) err.city = t("Choisissez votre ville.");
    const extra = Object.fromEntries(rules.custom.map((c) => [c.id, get(c.id)]));
    for (const k of missing(rules, { email: get("email"), neighborhood: get("neighborhood"), landmark: get("landmark"), note: get("note"), extra })) err[k] ??= t("Ce champ est obligatoire.");
    setErrors(err);
    if (Object.keys(err).length) {
      e.currentTarget.querySelector<HTMLElement>(Object.keys(err).map((k) => `[id="co-${k}"]`).join(","))?.focus();
      return;
    }
    setBusy(true);
    setFormError("");
    if (method !== "cod") setPaying(t("Ouverture de la page de paiement sécurisée…"));
    // Le serveur recalcule prix, stock, frais et total, attribue le numéro et lance le paiement en ligne si choisi.
    clearTimeout(saveTimer.current);
    placeOrder(storeSlug, {
      idempotencyKey: idemKey, lines: lines.map((l) => ({ sku: l.sku, qty: l.qty })),
      firstName: get("firstName"), lastName: get("lastName"), phone: get("phone"), whatsapp: sameWa ? "" : get("whatsapp"), email: get("email"),
      cityId, neighborhood: get("neighborhood"), landmark: get("landmark"), note: get("note"), extra,
      promo: code, seen: total, rate: cur.rate, payment: method, payCountry, quick: !!quick, source: readSource(),
    }).then((r) => {
      if (!r.ok) {
        setBusy(false); setPaying(null); setFormError(r.error);
        if (r.quote) setQuote(r.quote);
        if (r.field === "rate") router.refresh();
        if (r.field) document.getElementById(`co-${r.field}`)?.focus();
        return;
      }
      // Bordereau (sans téléphone ni email) lu par la page de confirmation, avec les montants calculés par le serveur.
      try {
        sessionStorage.setItem(slipKey(r.number), JSON.stringify({
          store: r.storeName, number: r.number, placedAt: r.placedAt, paid: false, subtotal: r.subtotal, shipping: r.shipping, discount: r.discount,
          paymentLabel: r.payment.method === "cod" ? undefined : t(PAY_LABEL[r.payment.method]), cur: r.cur,
          online: r.payment.method !== "cod", total: r.total, lines: r.lines, trackUrl: `${window.location.host}${base}/suivi-commande`,
        }));
        // Même commande, prête à envoyer sur WhatsApp : la confirmation l'ouvre toute seule si le client a choisi ce bouton.
        if (cart.buy.whatsapp) sessionStorage.setItem(waKey(r.number), JSON.stringify({ open: viaWa, href: waLink(cart.buy.whatsapp, orderText({
          customer: { firstName: get("firstName"), lastName: get("lastName"), phone: mobileOf(get("phone"), country) ?? "" }, lines: r.lines, shipping: r.shipping, discount: r.discount, cur: r.cur,
          city: city?.name ?? "", neighborhood: get("neighborhood"), landmark: get("landmark"),
        })) }));
      } catch { /* stockage indisponible : la confirmation s'affiche sans bordereau */ }
      clear();
      if (r.payment.method !== "cod") { window.location.assign(r.payment.gatewayUrl); return; }
      router.push(`${base}/commande/confirmation/${r.number}?t=${encodeURIComponent(r.token)}`);
    }).catch(() => { setBusy(false); setPaying(null); setFormError(t("Connexion interrompue. Vérifiez votre réseau puis réessayez.")); });
  }

  const error = (name: string) => errors[name] && <span id={`co-${name}-err`} className="sf-error">{errors[name]}</span>;
  const attrs = (name: string) => ({ id: `co-${name}`, name, "aria-invalid": !!errors[name], "aria-describedby": errors[name] ? `co-${name}-err` : undefined });
  const field = (name: string, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, hint?: string) => (
    <label className="sf-field"><span>{label}</span><input className="sf-input" {...attrs(name)} {...props} />{hint && <small>{hint}</small>}{error(name)}</label>
  );
  // Champ réglable : absent, facultatif ou obligatoire, selon la boutique.
  const on = (k: FieldKey) => rules.fields[k] !== "off";
  const named = (k: FieldKey, label: string) => (rules.fields[k] === "required" ? label : t("{0} (facultatif)", label));

  const who = <>
    {cart.countries.length > 1 && <label className="sf-field"><span>{t("Pays de livraison")}</span><CountrySelect onChange={() => { setCityId(""); setQuote(null); }} /></label>}
    <div className="sf-two">
      {field("firstName", t("Prénom"), { autoComplete: "given-name", maxLength: 60 })}
      {field("lastName", t("Nom"), { autoComplete: "family-name", maxLength: 60 })}
    </div>
    {field("phone", t("Téléphone"), { inputMode: "tel", autoComplete: "tel", placeholder: place.sample, value: phone, maxLength: 30, onChange: (e) => setPhone(e.currentTarget.value) })}
    {okPhone && !errors.phone && <small className="sf-muted" role="status" style={{ marginTop: -8 }}>{t("Nous vous appellerons au {0}. Vérifiez qu'il est juste.", displayPhone(okPhone))}</small>}
  </>;
  const where = <>
    <label className="sf-field">
      <span>{t("Ville")}</span>
      <select {...attrs("city")} value={cityId} onChange={(e) => { setCityId(e.target.value); setQuote(null); }}>
        <option value="">{t("Choisir…")}</option>
        {cities.map((c) => <option key={c.id} value={c.id}>{c.name} · {c.fee ? money(c.fee) : t("Offerte")}</option>)}
      </select>
      {error("city")}
    </label>
    {on("neighborhood") && <>
      {field("neighborhood", quick ? t("Lieu de livraison") : named("neighborhood", t("Quartier")), { list: "co-quarters", autoComplete: "address-level3", maxLength: 80, placeholder: city?.neighborhoods.length ? t("Choisir ou saisir") : t(quick ? "Quartier, rue, point de repère" : "Votre quartier") })}
      <datalist id="co-quarters">{city?.neighborhoods.map((n) => <option key={n} value={n} />)}</datalist>
    </>}
  </>;
  const sums = (
    <div className="sf-sum">
      <span>{t("Sous-total")}</span><span className="sf-price">{inCur(localTotal({ lines, shipping: 0 }, cur), cur)}</span>
      {discount > 0 && <DealRow name={deal?.promo.name ?? ""} amount={discount} />}
      <span>{t("Livraison")}</span><span className="sf-price">{!city ? "—" : shipping ? money(shipping) : t("Offerte")}</span>
      <span className="total">{method === "cod" ? t("À payer à la livraison") : t("Total à payer maintenant")}</span><span className="total sf-price">{due}</span>
    </div>
  );
  const saved = <small className="sf-muted">{t("Vos nom, numéro et ville sont enregistrés pendant la saisie pour que nous puissions vous aider à finaliser la commande.")}</small>;
  const failed = formError && <p role="alert" className="sf-error" style={{ fontSize: 14 }}>{formError}</p>;
  const send = (e: React.FormEvent<HTMLFormElement>) => { clearTimeout(saveTimer.current); submit(e); };
  const onWa = (look: string) => <button className={`sf-btn ${look} block`} type="submit" value="whatsapp" disabled={busy}><Icon name="whatsapp" size={18} /> {busy ? t("Envoi…") : t("Commander sur WhatsApp")}</button>;

  if (quick) return (
    <form onSubmit={send} onChange={(e) => remember(e.currentTarget)} noValidate>
      <p>{lines[0]!.productName}{lines[0]!.variantTitle !== "Standard" && ` (${lines[0]!.variantTitle})`} × {lines[0]!.qty}</p>
      {who}
      {where}
      {sums}
      {quick === "whatsapp" ? onWa("primary") : <button className="sf-btn primary block" type="submit" disabled={busy}>{busy ? t("Envoi…") : t("Commander")} <Icon name="check" size={16} /></button>}
      {failed}
      {saved}
    </form>
  );

  return (
    <div className="sf-page">
      <div className="sf-wrap">
        <h1 className="sf-h sf-ct">{t("Commande")}</h1>
        <form className="sf-checkout" onSubmit={send} onChange={(e) => remember(e.currentTarget)} noValidate>
          <div style={{ display: "grid", gap: 20 }}>
            <section className="sf-panel sf-glass">
              <h2>{t("Vos coordonnées")}</h2>
              {who}
              {on("whatsapp") && <label className="sf-option">
                <input type="checkbox" checked={sameWa} onChange={(e) => setSameWa(e.target.checked)} />
                <span>{t("Ce numéro est aussi mon WhatsApp")}</span>
              </label>}
              {on("whatsapp") && !sameWa && field("whatsapp", t("{0} (facultatif)", "WhatsApp"), { inputMode: "tel", placeholder: place.sample, maxLength: 30 })}
              {on("email") && field("email", named("email", "Email"), { type: "email", autoComplete: "email", maxLength: 120 })}
              {saved}
            </section>
            <section className="sf-panel sf-glass">
              <h2>{t("Livraison")}</h2>
              {where}
              {on("landmark") && field("landmark", named("landmark", t("Point de repère")), { maxLength: 160, placeholder: t("Ex. face à la pharmacie, portail bleu") }, t("Aide le livreur à vous trouver."))}
              {rules.custom.map((c) => { const label = c.required ? c.label : t("{0} (facultatif)", c.label); return c.options.length ? (
                <label key={c.id} className="sf-field"><span>{label}</span><select {...attrs(c.id)} defaultValue=""><option value="">{t("Choisir…")}</option>{c.options.map((o) => <option key={o} value={o}>{t(o)}</option>)}</select>{error(c.id)}</label>
              ) : <div key={c.id} style={{ display: "contents" }}>{field(c.id, label, { maxLength: 200 })}</div>; })}
              {on("note") && <label className="sf-field"><span>{named("note", t("Note"))}</span><textarea {...attrs("note")} maxLength={500} />{error("note")}</label>}
            </section>
            <section className="sf-panel sf-glass">
              <h2>{t("Paiement")}</h2>
              {PAY_METHODS.filter((m) => m.key === "cod" || onlinePayments).map((m) => (
                <label key={m.key} className="sf-option">
                  <input type="radio" name="payment" value={m.key} checked={method === m.key} onChange={() => setMethod(m.key)} />
                  <span style={{ flex: 1 }}>
                    <strong>{t(m.label)}</strong>
                    <br /><span className="sf-muted">{t(m.detail)}</span>
                  </span>
                </label>
              ))}
              {method === "mobile_money" && countries.length > 1 && (
                <label className="sf-field"><span>{t("Pays de votre compte Mobile Money")}</span>
                  <select value={payCountry} onChange={(e) => setPayCountry(e.target.value)}>{countries.map((c) => <option key={c} value={c}>{cart.lang === "en" ? COUNTRY[c]?.en : COUNTRIES[c]}</option>)}</select>
                </label>
              )}
            </section>
          </div>
          <aside className="sf-panel sf-glass" style={{ position: "sticky", top: 96 }}>
            <h2>{t("Récapitulatif")}</h2>
            {lines.map((l) => (
              <div className="sf-line" key={l.sku} style={{ gridTemplateColumns: "48px 1fr auto" }}>
                {l.image ? <img src={l.image} alt="" style={{ width: 48, height: 48 }} /> : <span />}
                <span style={{ fontSize: 14 }}>{l.productName}<br /><span className="sf-muted">{l.variantTitle} × {l.qty}</span></span>
                <span className="sf-price" style={{ fontSize: 14 }}>{lineIn(l.price, l.qty, cur)}</span>
              </div>
            ))}
            <GiftRow sku={deal?.gift} />
            {sums}
            {rules.promo && <PromoField lines={lines} shipping={city ? shipping : null} onChange={() => { setQuote(null); setFormError(""); }} />}
            <button className="sf-btn primary block" type="submit" disabled={busy}>{busy ? t("Envoi…") : method === "cod" ? t("Confirmer la commande") : t("Payer {0}", due)} <Icon name={method === "cod" ? "check" : "lock"} size={16} /></button>
            {method === "cod" && cart.buy.whatsapp && onWa("outline")}
            {failed}
            {paying && <p role="status" className="sf-panel" style={{ padding: 12, fontSize: 13.5, border: "1px dashed var(--line)" }}>{paying}</p>}
            <p className="sf-muted" style={{ fontSize: 12.5 }}>{t("En confirmant, vous acceptez nos conditions de vente. Nous vous appelons pour confirmer avant l'expédition.")} <Link href={`${base}/cgv`} style={{ textDecoration: "underline" }}>{t("Lire les conditions")}</Link></p>
          </aside>
        </form>
      </div>
    </div>
  );
}
