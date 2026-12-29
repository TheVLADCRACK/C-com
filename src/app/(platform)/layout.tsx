import type { Metadata } from "next";
import { cookies } from "next/headers";
import "@/styles/platform.css";

export const metadata: Metadata = {
  title: { default: "C-com", template: "%s · C-com" },
  icons: { icon: "/logo.svg", apple: "/icons/apple-touch-icon.png" },
  appleWebApp: { capable: true, title: "C-com", statusBarStyle: "default" },
  robots: { index: false, follow: false },
};

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("nx-theme")?.value;
  return <div className="nx" data-theme={theme === "clair" || theme === "sombre" ? theme : undefined}>{children}</div>;
}
