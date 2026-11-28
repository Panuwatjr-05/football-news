"use client";

import dynamic from "next/dynamic";
import PageSkeleton from "./PageSkeleton";

// Reads favorites / read history from localStorage, so it renders on the client only.
const TeamPage = dynamic(() => import("./TeamPage"), {
  ssr: false,
  loading: PageSkeleton,
});

export default function TeamPageClient({ id }: { id: string }) {
  return <TeamPage id={id} />;
}
