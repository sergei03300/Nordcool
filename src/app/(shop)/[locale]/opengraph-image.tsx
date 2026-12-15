import { ImageResponse } from "next/og";
import { SITE_NAME } from "@/lib/site";

// Default preview image for links shared in messengers and social networks (product pages use the product photo).
export const alt = `${SITE_NAME} — Thermo King & Carrier Transicold parts`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpengraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", padding: 80, background: "linear-gradient(135deg, #0b5cab, #0a2a4a)", color: "#fff" }}>
        <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: 6 }}>{SITE_NAME.toUpperCase()}</div>
        <div style={{ fontSize: 44, marginTop: 24, opacity: 0.9 }}>Thermo King · Carrier Transicold</div>
        <div style={{ fontSize: 34, marginTop: 16, opacity: 0.75 }}>OEM · InPost · PL</div>
      </div>
    ),
    size,
  );
}
