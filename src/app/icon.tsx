import { ImageResponse } from "next/og";

// PWA / home-screen icons: /icon/192 and /icon/512
export function generateImageMetadata() {
  return [192, 512].map((s) => ({ id: String(s), size: { width: s, height: s }, contentType: "image/png" }));
}

export default async function Icon({ id }: { id: Promise<string> }) {
  const s = Number(await id);
  return new ImageResponse(<Logo size={s} />, { width: s, height: s });
}

export function Logo({ size }: { size: number }) {
  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "linear-gradient(135deg, #0f9d58, #0b7a44)",
      }}
    >
      <div
        style={{
          width: size * 0.62,
          height: size * 0.62,
          borderRadius: "50%",
          background: "white",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          color: "#0b7a44",
          fontSize: size * 0.26,
          fontWeight: 800,
          letterSpacing: -size * 0.01,
        }}
      >
        BD
      </div>
    </div>
  );
}
