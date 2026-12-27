import { createFileRoute } from "@tanstack/react-router";
import { DissectLanding } from "~/components/dissect-landing";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dissect: understand the code your agent writes" },
      {
        name: "description",
        content:
          "Dissect explains your codebase, and each change a coding agent makes to it, when you ask.",
      },
      { property: "og:title", content: "Dissect" },
      { property: "og:description", content: "Understand the code your agent writes." },
      { property: "og:site_name", content: "Dissect" },
      { name: "theme-color", content: "#171716" },
    ],
    links: [
      { rel: "icon", href: `${import.meta.env.BASE_URL}dissect.svg`, type: "image/svg+xml" },
      {
        rel: "stylesheet",
        href: "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible+Mono&family=Atkinson+Hyperlegible+Next:wght@400;500;600&display=swap",
      },
    ],
  }),
  component: DissectLanding,
});
