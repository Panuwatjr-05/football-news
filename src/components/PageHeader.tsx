import Link from "next/link";
import { Icon } from "./Icon";
import { LiveTicker } from "./LiveBits";
import Wordmark from "./Wordmark";

/** Header for inner pages: a way back to the news, the masthead and the live ticker. */
export default function PageHeader({
  children,
  back = { href: "/", label: "หน้าข่าว" },
}: {
  children?: React.ReactNode;
  /** Where the back pill goes; the news by default. */
  back?: { href: string; label: string };
}) {
  return (
    <header className="sticky top-0 z-30 bg-black text-white">
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
        <Link
          href={back.href}
          className="group inline-flex shrink-0 items-center gap-2 rounded-full border border-white/15 bg-white/5 py-1 pl-1 pr-3.5 text-sm font-semibold text-zinc-100 transition-colors hover:border-white/30 hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
        >
          <span className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-black transition-transform duration-200 group-hover:-translate-x-0.5 motion-reduce:transition-none">
            <Icon name="arrowLeft" />
          </span>
          {back.label}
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
