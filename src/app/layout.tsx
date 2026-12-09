import type { Metadata, Viewport } from "next";
import type { JSX, ReactNode } from "react";

import { getSiteUrl, siteConfig } from "@/shared/config/site";
import { fontDisplay, fontMono, fontSans } from "@/shared/lib/fonts";
import { cn } from "@/shared/lib/utils";

import "./globals.css";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  title: {
    default: siteConfig.title,
    template: `%s | ${siteConfig.shortTitle}`,
  },
  description: siteConfig.description,
  keywords: [...siteConfig.keywords],
  authors: [{ name: siteConfig.creatorHandle, url: siteConfig.creatorUrl }],
  creator: siteConfig.creatorHandle,
  alternates: {
    canonical: "/",
  },
  openGraph: {
    title: siteConfig.title,
    description: siteConfig.description,
    url: "/",
    siteName: siteConfig.shortTitle,
    locale: "en_US",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: siteConfig.title,
    description: siteConfig.description,
    creator: siteConfig.creatorHandle,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
};

export const viewport: Viewport = {
  themeColor: siteConfig.themeColor,
  viewportFit: "cover",
};

export default function RootLayout({
  children,
}: {
  children: ReactNode;
}): JSX.Element {
  return (
    <html
      lang="en"
      className={cn(
        "dark",
        fontDisplay.variable,
        fontSans.variable,
        fontMono.variable,
      )}
    >
      <body className="min-h-screen bg-[#0D0D0E] text-[#E8DFCF] antialiased selection:bg-[#D99B52]/30 selection:text-[#F5EFE4]">
        {children}
      </body>
    </html>
  );
}
