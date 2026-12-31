import type { Config } from "tailwindcss";
// Tokens copied from video-studio/frontend so both apps look the same.
const hsl = (v: string) => `hsl(var(--${v}))`;
export default {
  darkMode: ["class"],
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        border: hsl("border"),
        input: hsl("input"),
        ring: hsl("ring"),
        background: hsl("background"),
        foreground: hsl("foreground"),
        primary: { DEFAULT: hsl("primary"), foreground: hsl("primary-foreground") },
        secondary: { DEFAULT: hsl("secondary"), foreground: hsl("secondary-foreground") },
        destructive: { DEFAULT: hsl("destructive"), foreground: hsl("destructive-foreground") },
        muted: { DEFAULT: hsl("muted"), foreground: hsl("muted-foreground") },
        accent: { DEFAULT: hsl("accent"), foreground: hsl("accent-foreground") },
        card: { DEFAULT: hsl("card"), foreground: hsl("card-foreground") },
        recessed: hsl("recessed"),
        cue: hsl("cue"),
        ready: hsl("ready"),
        attention: hsl("attention"),
        claude: hsl("claude"),
      },
      borderRadius: { lg: "var(--radius)", md: "calc(var(--radius) - 2px)", sm: "calc(var(--radius) - 4px)" },
    },
  },
} satisfies Config;
