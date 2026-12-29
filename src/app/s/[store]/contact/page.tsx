import { ContactForm } from "@/components/store/contact-form";
import { loadFront, titled, type FrontParams } from "@/components/store/ctx";
import { type Live, TemplatePage } from "@/components/store/site";

export const generateMetadata = titled("Contact");

export default async function Contact({ params, searchParams }: FrontParams & { searchParams: Promise<Live> }) {
  const ctx = await loadFront(params), { t } = ctx;
  const page = (
    <div className="sf-wrap sf-center">
      <div>
        <div className="sf-ct" style={{ textAlign: "center", marginBottom: 22 }}>
          <div className="sf-eyebrow">{t("Une question ?")}</div>
          <h1 className="sf-h" style={{ marginTop: 8, fontSize: "clamp(40px, 6vw, 64px)" }}>{t("Contact")}</h1>
        </div>
        <ContactForm />
      </div>
    </div>
  );
  return <TemplatePage slug="_contact" {...ctx} live={(await searchParams).apercu === "1"} parts={{ page }} />;
}
