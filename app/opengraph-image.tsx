import { ImageResponse } from "next/og";

export const alt = "Meldora: a workspace for software teams";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#f7f6f2", color: "#242925", padding: "64px 76px" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16, fontSize: 32, fontWeight: 700, color: "#285548" }}>
          <svg width="48" height="48" viewBox="0 0 96 96" fill="none">
            <path d="M26 14h12c7.7 0 14 6.3 14 14v47c-9.4-8-19.3-11.8-32-11.8h-2c-5 0-9-4-9-9V24c0-5.5 4.5-10 10-10Z" fill="#25483F" />
            <path d="M70 14H66c-7.7 0-14 6.3-14 14v47c9.4-8 19.3-11.8 32-11.8h2c5 0 9-4 9-9V24c0-5.5-4.5-10-10-10Z" fill="#B66A45" />
            <path d="M52 30v39M22 29h14M22 39h17M22 49h13M64 29h10M61 39h13M65 49h9" stroke="#F5F3EC" strokeWidth="2.5" strokeLinecap="round" />
          </svg>
          Meldora
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 24 }}>
          <div style={{ display: "flex", fontSize: 66, fontWeight: 700, lineHeight: 1.1, maxWidth: 940 }}>
            Keep the context behind your team’s work connected.
          </div>
          <div style={{ display: "flex", fontSize: 27, color: "#626760" }}>
            Tasks, documents, decisions and GitHub in one workspace.
          </div>
        </div>
        <div style={{ display: "flex", gap: 12, alignItems: "center", color: "#285548", fontSize: 22 }}>
          <div style={{ width: 40, height: 2, background: "#b66a45" }} />
          meldora.site
        </div>
      </div>
    ),
    size,
  );
}
