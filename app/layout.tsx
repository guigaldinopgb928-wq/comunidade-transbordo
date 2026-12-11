import type { Metadata } from "next";
import "./globals.css";

const siteUrl = "https://comunidade-transbordo.vercel.app";
const siteTitle = "2º Encontro Transbordo Alquimia Feminina";
const siteDescription =
  "Participe do 2º Encontro Transbordo Alquimia Feminina em Porangaba: uma tarde de histórias, conexões, comunidade e crescimento entre mulheres.";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "Comunidade Transbordo",
  title: {
    default: siteTitle,
    template: "%s | Comunidade Transbordo",
  },
  description: siteDescription,
  keywords: [
    "Comunidade Transbordo",
    "Alquimia Feminina",
    "evento feminino",
    "Porangaba",
    "mulheres empreendedoras",
    "encontro de mulheres",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
  openGraph: {
    type: "website",
    locale: "pt_BR",
    url: siteUrl,
    siteName: "Comunidade Transbordo Alquimia Feminina",
    title: siteTitle,
    description: siteDescription,
    images: [
      {
        url: "/og.png",
        width: 1200,
        height: 630,
        alt: "Comunidade Transbordo Alquimia Feminina - 2º Encontro",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: ["/og.png"],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR">
      <head>
        <meta httpEquiv="Content-Security-Policy" content="upgrade-insecure-requests" />
        <link rel="preload" href="/fonts/cormorant-garamond-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="preload" href="/fonts/montserrat-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
        <link rel="dns-prefetch" href="https://www.sympla.com.br" />
        <link rel="dns-prefetch" href="https://chat.whatsapp.com" />
      </head>
      <body>{children}</body>
    </html>
  );
}
