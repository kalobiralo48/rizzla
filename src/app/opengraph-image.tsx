import { ImageResponse } from "next/og";

import { siteConfig } from "@/shared/config/site";

export const alt = siteConfig.title;
export const size = {
  width: 1200,
  height: 630,
};
export const contentType = "image/png";

export default function OpenGraphImage(): ImageResponse {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
          backgroundColor: "#0D0D0E",
          color: "#E8DFCF",
          backgroundImage:
            "radial-gradient(circle at 72% 45%, rgba(217, 155, 82, 0.18) 0%, rgba(13, 13, 14, 0) 58%)",
        }}
      >
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            fontSize: 20,
            letterSpacing: "0.22em",
            color: "#D99B52",
          }}
        >
          <span>{siteConfig.shortTitle}</span>
          <span>{siteConfig.editionLabel}</span>
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              fontSize: 72,
              fontWeight: 700,
              lineHeight: 1.05,
              color: "#F2EAE0",
            }}
          >
            {siteConfig.title}
          </div>
          <div
            style={{
              fontSize: 28,
              lineHeight: 1.4,
              color: "#AEA393",
              maxWidth: "820px",
            }}
          >
            {siteConfig.description}
          </div>
        </div>

        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
            borderTop: "1px solid rgba(232, 223, 207, 0.16)",
            paddingTop: 24,
            fontSize: 20,
            letterSpacing: "0.14em",
            color: "#9E9382",
          }}
        >
          <span>01 PREP → 07 PRISM SMOKE</span>
          <span>BY {siteConfig.creatorHandle.toUpperCase()}</span>
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}

