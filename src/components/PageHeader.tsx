import Link from "next/link";
import { Icon } from "./Icon";
import { LiveTicker } from "./LiveBits";

/** Header for inner pages: a way back to the news, the masthead and the live ticker. */
export default function PageHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 border-b border-zinc-200 bg-white/85 backdrop-blur dark:border-zinc-800 dark:bg-zinc-950/85">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-sm text-zinc-500 hover:bg-zinc-100 hover:text-zinc-800 dark:text-zinc-400 dark:hover:bg-zinc-800"
        >
          <Icon name="arrowLeft" />
          หน้าข่าว
        </Link>
        <div className="ml-auto flex items-center gap-1">{children}</div>
        <Link href="/" className="ml-2 inline-flex shrink-0 items-center gap-1.5 text-sm font-bold" aria-label="บอลเดลี่ หน้าแรก">
          <Icon name="ball" className="h-5 w-5 text-pitch-ink" />
          <span className="hidden sm:inline">บอลเดลี่</span>
        </Link>
      </div>
      <LiveTicker />
    </header>
  );
}

/** A plain text link in the inner-page header. */
export function HeaderLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <Link
      href={href}
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-zinc-700 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
    >
      {children}
    </Link>
  );
}
