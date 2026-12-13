export const SITE = {
  url: "https://example.com",

  name: "Odyn Astro Starter",
  titleSeparator: " :: ",
  tagline: "A starting point for experiential sites",
  shortName: "Starter",
  description:
    "A personal Astro starter. Vanilla TypeScript, SCSS, GSAP, a transition conductor, lazy engines and a Cloudflare Worker deploy.",
  author: "Your Name",
  locale: "en",
  ogLocale: "en_US",
  ogImage: "/og-default.png",
  twitterHandle: "",

  theme: "dark" as "system" | "light" | "dark",
  startAtTop: true,
  themeColor: { light: "#f2f2f1", dark: "#141414" },

  noindex: ["/example"],

  nav: [
    { label: "Example", href: "/example" },
    { label: "Notes", href: "/notes" },
  ],

  socials: {
    github: "",
    x: "",
    linkedin: "",
  },

  feed: { title: "Notes", description: "Notes from this site." },
} as const;

export const SOCIAL_LINKS = Object.values(SITE.socials).filter(Boolean) as string[];
