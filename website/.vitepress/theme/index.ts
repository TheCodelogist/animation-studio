import type { Theme } from "vitepress";
import DefaultTheme from "vitepress/theme";
import Gallery from "./Gallery.vue";
import Home from "./Home.vue";
import LiveScene from "./LiveScene.vue";
import "./style.css";

export default {
  extends: DefaultTheme,
  enhanceApp: ({ app }) => {
    app.component("Home", Home).component("Gallery", Gallery).component("LiveScene", LiveScene);
  },
} satisfies Theme;
