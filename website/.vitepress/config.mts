import { defineConfig } from "vitepress";

const repo = "https://github.com/TheCodelogist/animation-studio";
const about = "Turn a topic or your own script into a narrated 3D animation, with the AI agent you already have.";
// GitHub Pages serves the site from /animation-studio/. An own domain needs SITE_BASE=/ and SITE_URL.
const base = process.env.SITE_BASE ?? "/animation-studio/";
const url = process.env.SITE_URL ?? "https://thecodelogist.github.io/animation-studio/";

export default defineConfig({
  title: "Animation Studio",
  description: about,
  lang: "en-GB",
  base,
  cleanUrls: true,
  appearance: "dark",
  sitemap: { hostname: url },
  head: [
    ["link", { rel: "icon", type: "image/svg+xml", href: base + "logo.svg" }],
    ["meta", { property: "og:title", content: "Animation Studio" }],
    ["meta", { property: "og:description", content: about }],
    ["meta", { property: "og:image", content: url + "shots/editor.jpg" }],
    ["meta", { name: "twitter:card", content: "summary_large_image" }],
  ],
  themeConfig: {
    logo: "/logo.svg",
    nav: [
      { text: "Install", link: "/guide/install" },
      { text: "Guide", link: "/guide/first-video", activeMatch: "/guide/(?!install|gallery)" },
      { text: "Gallery", link: "/guide/gallery" },
    ],
    sidebar: [
      {
        text: "Start here",
        items: [
          { text: "How it works", link: "/guide/how-it-works" },
          { text: "Install", link: "/guide/install" },
          { text: "Your first video", link: "/guide/first-video" },
          { text: "Gallery", link: "/guide/gallery" },
        ],
      },
      {
        text: "Making videos",
        items: [
          { text: "Script", link: "/guide/script" },
          { text: "Looks and styles", link: "/guide/looks" },
          { text: "The editor", link: "/guide/editor" },
          { text: "Voice, music and effects", link: "/guide/sound" },
          { text: "Render and export", link: "/guide/render" },
          { text: "Settings and brand kit", link: "/guide/settings" },
        ],
      },
      {
        text: "Every button explained",
        items: [
          { text: "Create", link: "/screens/create" },
          { text: "Animations and samples", link: "/screens/library" },
          { text: "The editor", link: "/screens/editor" },
          { text: "Styles", link: "/screens/styles" },
          { text: "Settings and brand kit", link: "/screens/settings" },
        ],
      },
      {
        text: "Good to know",
        items: [
          { text: "Time and cost", link: "/guide/cost" },
          { text: "Privacy and safety", link: "/guide/privacy" },
          { text: "Problems and answers", link: "/guide/help" },
        ],
      },
      {
        text: "For developers",
        items: [
          { text: "Inside a scene", link: "/guide/scene" },
          { text: "Working on the code", link: "/guide/code" },
        ],
      },
    ],
    outline: [2, 3],
    search: { provider: "local" },
    socialLinks: [{ icon: "github", link: repo }],
    editLink: { pattern: repo + "/edit/main/website/:path", text: "Improve this page" },
    footer: {
      message: "Free software under the GNU AGPL-3.0. The videos you make are yours.",
      copyright: 'Did it save you time? <a href="https://buymeacoffee.com/thecodelogist">Buy me a coffee</a>',
    },
  },
});
