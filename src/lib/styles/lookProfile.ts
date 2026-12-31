// Shared, serialisable visual data. Scene syntax and filesystem access stay on the server.
import {
  captionSizes,
  isCaptionSize,
  captionFonts,
  defaultCaptionFont,
  isCaptionFont,
} from "../../../kit/captionFonts.js";
export { captionSizes, isCaptionSize, defaultCaptionFont, isCaptionFont };

export const categories = {
  characters: "Characters",
  fonts: "Fonts",
  colours: "Colours",
  captions: "Captions",
  camera: "Camera and motion",
  layout: "Layout and props",
} as const;
export type Category = keyof typeof categories;
export type Confidence = "Detected" | "Estimated" | "Needs description";
export type Swatch = { hex: string; role: string };
export type Character = { name: string; description: string; helper: string };
export type Font = { family: string; weight: string };
export type CaptionFont = keyof typeof captionFonts;
export const captionFamilies = Object.keys(captionFonts) as CaptionFont[];
export type Captions = {
  on: boolean;
  pos: "top" | "middle" | "lower" | "bottom";
  color: string;
  font?: CaptionFont;
  size?: keyof typeof captionSizes;
};
export const defaultCaptions: Captions = { on: true, pos: "lower", color: "#fefdfc" };

// A reviewed caption choice wins. Older profiles only have detected scene
// fonts, which may contain arbitrary labels or faces missing on the renderer.
export function effectiveCaptionFont(captions: Captions, fonts: Font[] = []): CaptionFont {
  if (isCaptionFont(captions.font)) return captions.font;
  for (const { family } of fonts) {
    const name = family.trim().toLowerCase();
    const match = captionFamilies.find((f) => f.toLowerCase() === name);
    if (match) return match;
  }
  return defaultCaptionFont;
}

export type LookProfile = {
  version: 1;
  sourceVersion: number;
  partial: boolean;
  confidence: Record<Category, Confidence>;
  characters: Character[];
  fonts: Font[];
  colours: Swatch[];
  captions: Captions & { grouping: string };
  camera: string;
  layout: string;
};

export const categoryKeys = Object.keys(categories) as Category[];
export const isHex = (s: string) => /^#[\da-f]{6}$/i.test(s);
export function effectivePalette(profile: LookProfile, brand?: Swatch[]) {
  return brand?.length ? brand : profile.colours;
}

export type VisualValues = Partial<Pick<LookProfile, Category>>;
export type Overrides = Omit<VisualValues, "captions"> & { captions?: Partial<LookProfile["captions"]> };

const record = (value: unknown, keys: string[]) =>
  !!value &&
  typeof value === "object" &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  keys.every((k) => Object.hasOwn(value, k));
const text = (s: unknown, max = 100) => typeof s === "string" && s.length <= max;
const hex = (s: unknown) => text(s) && isHex(s as string);

function validValues(p: Partial<LookProfile>, keys: Category[]) {
  return keys.every((key) => {
    switch (key) {
      case "characters":
        return (
          Array.isArray(p.characters) &&
          p.characters.length <= 16 &&
          p.characters.every(
            (c) =>
              record(c, ["name", "description", "helper"]) &&
              text(c.name) &&
              text(c.description, 600) &&
              text(c.helper),
          )
        );
      case "fonts":
        return (
          Array.isArray(p.fonts) &&
          p.fonts.length <= 16 &&
          p.fonts.every((f) => record(f, ["family", "weight"]) && text(f.family) && text(f.weight))
        );
      case "colours":
        return (
          Array.isArray(p.colours) &&
          p.colours.length <= 24 &&
          p.colours.every((c) => record(c, ["hex", "role"]) && hex(c.hex) && text(c.role))
        );
      case "captions": {
        const c = p.captions;
        const fields = ["on", "pos", "color", "grouping"];
        if (c && Object.hasOwn(c, "size")) {
          if (!isCaptionSize(c.size)) return false;
          fields.push("size");
        }
        if (c && Object.hasOwn(c, "font")) {
          if (!isCaptionFont(c.font)) return false;
          fields.push("font");
        }
        return (
          !!c &&
          record(c, fields) &&
          typeof c.on === "boolean" &&
          ["top", "middle", "lower", "bottom"].includes(c.pos) &&
          hex(c.color) &&
          text(c.grouping, 300)
        );
      }
      case "camera":
      case "layout":
        return text(p[key], 1500);
      default:
        return false;
    }
  });
}

export function validOverrides(input: unknown): input is Overrides {
  if (!input || typeof input !== "object" || Array.isArray(input)) return false;
  const patch = input as Overrides;
  if ("captions" in patch && (!patch.captions || typeof patch.captions !== "object" || Array.isArray(patch.captions)))
    return false;
  return validValues(
    { ...patch, captions: { ...defaultCaptions, grouping: "", ...patch.captions } },
    Object.keys(patch) as Category[],
  );
}

export function validProfile(input: unknown): input is LookProfile {
  if (!input || typeof input !== "object") return false;
  const p = input as LookProfile;
  return (
    record(p, ["version", "sourceVersion", "partial", "confidence", ...categoryKeys]) &&
    p.version === 1 &&
    Number.isSafeInteger(p.sourceVersion) &&
    p.sourceVersion >= 0 &&
    typeof p.partial === "boolean" &&
    record(p.confidence, categoryKeys) &&
    categoryKeys.every((k) => ["Detected", "Estimated", "Needs description"].includes(p.confidence[k])) &&
    validValues(p, categoryKeys)
  );
}
