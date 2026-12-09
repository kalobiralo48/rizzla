import type { JSX } from "react";

import { RollingRitualExperience } from "@/features/rolling-ritual";
import { getSiteUrl, siteConfig } from "@/shared/config/site";

const structuredData = {
  "@context": "https://schema.org",
  "@type": "WebApplication",
  name: siteConfig.title,
  description: siteConfig.description,
  url: getSiteUrl(),
  applicationCategory: "MultimediaApplication",
  operatingSystem: "Any",
  author: {
    "@type": "Person",
    name: siteConfig.creatorHandle,
    url: siteConfig.creatorUrl,
  },
};

export default function HomePage(): JSX.Element {
  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger -- Static JSON-LD structured data for search engine indexing
        dangerouslySetInnerHTML={{ __html: JSON.stringify(structuredData) }}
      />
      <RollingRitualExperience />
    </>
  );
}
