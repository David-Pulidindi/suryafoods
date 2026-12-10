import { CartProvider } from "@/components/CartProvider";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { AnnouncementBar, WhatsAppButton } from "@/components/SiteBits";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const settings = await getSettings();
  return (
    <CartProvider>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <AnnouncementBar settings={settings} />
      <Header />
      <main id="main">{children}</main>
      <Footer />
      <WhatsAppButton settings={settings} />
    </CartProvider>
  );
}
