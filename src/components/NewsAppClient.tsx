"use client";

import dynamic from "next/dynamic";

// The news app reads localStorage (favorites, language, theme) on first render,
// so it is rendered on the client only.
const NewsApp = dynamic(() => import("./NewsApp"), {
  ssr: false,
  loading: () => (
    <div className="flex min-h-screen items-center justify-center text-4xl">
      <span className="animate-bounce">⚽</span>
    </div>
  ),
});

export default NewsAppClient;
function NewsAppClient() {
  return <NewsApp />;
}
