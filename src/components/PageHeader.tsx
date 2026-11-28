import Link from "next/link";
import { Icon } from "./Icon";
import { LiveTicker } from "./LiveBits";
import Wordmark from "./Wordmark";

/** Header for inner pages: a way back to the news, the masthead and the live ticker. */
export default function PageHeader({ children }: { children?: React.ReactNode }) {
  return (
    <header className="sticky top-0 z-30 bg-black text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <Link
          href="/"
          className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-sm text-zinc-300 hover:bg-white/10 hover:text-white"
        >
          <Icon name="arrowLeft" />
          หน้าข่าว
        </Link>
        <div className="ml-auto flex items-center gap-1">{children}</div>
        <Link href="/" className="ml-2 shrink-0" aria-label="บอลเดลี่ หน้าแรก">
          <Wordmark className="text-[18px]" />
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
      className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-medium text-zinc-300 hover:bg-white/10 hover:text-white"
    >
      {children}
    </Link>
  );
}
