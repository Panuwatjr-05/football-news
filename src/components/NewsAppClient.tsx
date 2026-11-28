"use client";

import dynamic from "next/dynamic";
import PageSkeleton from "./PageSkeleton";

// The news app reads localStorage (favorites, language, theme) on first render,
// so it is rendered on the client only.
const NewsApp = dynamic(() => import("./NewsApp"), {
  ssr: false,
  loading: PageSkeleton,
});

export default NewsAppClient;
function NewsAppClient() {
  return <NewsApp />;
}
