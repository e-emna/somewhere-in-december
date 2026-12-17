import { ClientOnly, createFileRoute } from "@tanstack/react-router";
import { lazy, Suspense } from "react";

const KeepsakeExperience = lazy(() => import("../features/keepsake/KeepsakeExperience"));

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "a keepsake — for you" },
      { name: "description", content: "A little something, tucked away — an interactive 3D keepsake box." },
      { property: "og:title", content: "a keepsake — for you" },
      { property: "og:description", content: "Untie the ribbon and discover four little keepsakes, hand packed for you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <ClientOnly fallback={<div className="keepsake-loading">a keepsake, hand packed…</div>}>
      <Suspense fallback={<div className="keepsake-loading">a keepsake, hand packed…</div>}>
        <KeepsakeExperience />
      </Suspense>
    </ClientOnly>
  );
}
