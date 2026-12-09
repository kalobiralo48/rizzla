export interface SiteConfig {
  readonly title: string;
  readonly shortTitle: string;
  readonly stampTitle: string;
  readonly editionLabel: string;
  readonly description: string;
  readonly keywords: readonly string[];
  readonly themeColor: string;
  readonly creatorHandle: string;
  readonly creatorUrl: string;
}

export const siteConfig: SiteConfig = {
  title: "Rizzla - Roll, Light and Puff",
  shortTitle: "RIZZLA",
  stampTitle: "RIZZLA",
  editionLabel: "EST. UNBLEACHED",
  description:
    "An interactive 3D WebGL rolling, ignition, and prism smoke ritual crafted in unbleached hemp paper.",
  keywords: [
    "Rizzla",
    "Roll Light and Puff",
    "interactive 3D",
    "WebGL",
    "Three.js",
    "React Three Fiber",
    "unbleached hemp paper",
    "creative coding",
  ],
  themeColor: "#0D0D0E",
  creatorHandle: "@biramichu",
  creatorUrl: "https://www.instagram.com/muktinath_darsan/",
};

export function getSiteUrl(): string {
  if (process.env.NEXT_PUBLIC_APP_URL) {
    return process.env.NEXT_PUBLIC_APP_URL.replace(/\/+$/, "");
  }
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}
