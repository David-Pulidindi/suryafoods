import type { Metadata, Viewport } from "next";
import "@fontsource-variable/bricolage-grotesque";
import "@fontsource-variable/hanken-grotesk";
import "./globals.css";
import { SITE_URL } from "@/content/site";
import { getSettings } from "@/lib/settings";

export async function generateMetadata(): Promise<Metadata> {
  const { seo, business, social } = await getSettings();
  const image = { url: "/og.jpg", width: 1200, height: 630, alt: "Surya 3 Star Tea and One Horse tea packs" };
  return {
    metadataBase: new URL(SITE_URL),
    title: { default: seo.title, template: `%s | ${business.name}` },
    description: seo.description,
    applicationName: business.name,
    keywords: ["Surya 3 Star Tea", "One Horse tea", "Elaichi tea", "cardamom tea", "Assam tea", "Coonoor tea", "tea in Rajahmundry", "East Godavari tea"],
    authors: [{ name: business.legalName, url: SITE_URL }],
    creator: business.legalName,
    publisher: business.legalName,
    category: "food",
    formatDetection: { telephone: true, email: false, address: false },
    alternates: { canonical: "/" },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
    verification: {
      google: seo.googleVerification || undefined,
      other: seo.bingVerification ? { "msvalidate.01": seo.bingVerification } : undefined,
    },
    openGraph: { type: "website", siteName: business.name, locale: "en_IN", url: "/", title: seo.title, description: seo.description, images: [image] },
    twitter: { card: "summary_large_image", title: seo.title, description: seo.description, images: [image.url] },
    icons: { icon: [{ url: "/icon.png", sizes: "256x256", type: "image/png" }], apple: [{ url: "/apple-icon.png", sizes: "180x180" }] },
    manifest: "/manifest.webmanifest",
    other: social.facebook ? { "article:publisher": social.facebook } : undefined,
  };
}

export const viewport: Viewport = {
  themeColor: "#17564e",
  colorScheme: "light",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-IN">
      <body>{children}</body>
    </html>
  );
}
