import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "บอลเดลี่ · ข่าวพรีเมียร์ลีก & ลาลีกา",
    short_name: "บอลเดลี่",
    description: "รวมข่าวพรีเมียร์ลีกและลาลีกาแบบอัปเดตอัตโนมัติ",
    start_url: "/",
    display: "standalone",
    background_color: "#09090b",
    theme_color: "#0f9d58",
    icons: [
      { src: "/icon/192", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon/512", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
