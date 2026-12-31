// The brand kit every video is made with: a name, what the videos are for, colours by role and a logo (a file in data/brand/).
// Kept as one row of the settings table. No colours = the style picks its own.
import fs from "node:fs";
import path from "node:path";
import { dataDir, db } from "./db";

export const BRAND_ROLES = ["Primary", "Secondary", "Accent", "Background", "Text"] as const;
export type BrandKit = {
  name: string;
  colors: { hex: string; role: string }[];
  logo?: string; // the file's extension
  logoInVideo: boolean;
  about: string; // what the videos are for and who watches them
};

export function brandKit(): BrandKit {
  const row = db().prepare("select value from settings where key = 'brand'").get() as { value: string } | undefined;
  return { name: "", colors: [], logoInVideo: false, about: "", ...(row && (JSON.parse(row.value) as BrandKit)) };
}
const store = (change: Partial<BrandKit>) =>
  db()
    .prepare("insert or replace into settings (key, value) values ('brand', ?)")
    .run(JSON.stringify({ ...brandKit(), ...change }));

export const setBrandName = (name: string) => store({ name: name.trim().slice(0, 80) });

export function setBrandKit(k: { colors: unknown; logoInVideo?: unknown; about?: unknown }) {
  if (!Array.isArray(k.colors) || k.colors.length > 8) throw new Error("Up to 8 colours.");
  const colors = k.colors.map((c) => ({ hex: String(c?.hex ?? "").toUpperCase(), role: String(c?.role ?? "") }));
  for (const c of colors)
    if (!/^#[0-9A-F]{6}$/.test(c.hex) || !(BRAND_ROLES as readonly string[]).includes(c.role))
      throw new Error(`Not a colour: ${c.hex || "(empty)"}`);
  store({
    colors,
    logoInVideo: !!k.logoInVideo,
    ...(typeof k.about === "string" && { about: k.about.trim().slice(0, 2000) }),
  });
}

/** the user's own description for the agent: every script, topic list and scene is made with it in mind ("" when not set) */
export function brandContext() {
  const { about } = brandKit();
  return about
    ? `BRAND CONTEXT (who these videos are made for and why - every choice of topic, story, wording and ending must serve it; never contradict it): ${about}`
    : "";
}

const brandDir = () => path.join(dataDir(), "brand");
export function logoFile() {
  const ext = brandKit().logo,
    f = ext && path.join(brandDir(), `logo.${ext}`);
  return f && fs.existsSync(f) ? f : null;
}
/** a data: URL (png / jpeg / webp) replaces the logo; null removes it (no SVG: it can carry scripts) */
export function setLogo(dataUrl: string | null) {
  let ext: string | undefined, picture: Buffer | undefined;
  if (dataUrl) {
    const m = /^data:image\/(png|jpeg|webp);base64,(.+)$/.exec(dataUrl);
    if (!m) throw new Error("Use a PNG, JPG or WebP image.");
    picture = Buffer.from(m[2], "base64");
    if (picture.length > 3_000_000) throw new Error("The logo is too large (3 MB at most).");
    ext = m[1] === "jpeg" ? "jpg" : m[1];
  }
  fs.rmSync(brandDir(), { recursive: true, force: true }); // only now: a refused picture leaves the old logo in place
  if (picture) {
    fs.mkdirSync(brandDir(), { recursive: true });
    fs.writeFileSync(path.join(brandDir(), `logo.${ext}`), picture);
  }
  store({ logo: ext });
}
