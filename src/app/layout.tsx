import type { Metadata, Viewport } from "next";
import { Geist, IBM_Plex_Sans_Thai } from "next/font/google";
import "./globals.css";

// Geist draws Latin letters and digits; Thai glyphs fall through to IBM Plex Sans Thai
// (only its Thai subset is loaded, so it never overrides Geist's Latin).
const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin"] });
const thai = IBM_Plex_Sans_Thai({
  variable: "--font-thai",
  subsets: ["thai"],
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "บอลเดลี่ · ข่าวพรีเมียร์ลีก & ลาลีกา",
  description: "รวมข่าวพรีเมียร์ลีกและลาลีกาแบบอัปเดตอัตโนมัติ",
  appleWebApp: { capable: true, title: "บอลเดลี่", statusBarStyle: "default" },
};

export const viewport: Viewport = { themeColor: "#0b7a45" };

// Applies the saved theme before first paint so the page doesn't flash.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="th" className={`${geistSans.variable} ${thai.variable} h-full antialiased`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="min-h-full font-sans">{children}</body>
    </html>
  );
}
