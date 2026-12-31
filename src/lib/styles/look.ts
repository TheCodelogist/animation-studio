import {
  categoryKeys,
  validOverrides,
  validProfile,
  type Category,
  type LookProfile,
  type Overrides,
} from "./lookProfile";

// Only Remix can carry a video. An absent version is a legacy selection or
// a deep link that still needs to resolve against the saved videos.
export type Inheritance = Record<Category, boolean>;
export type Remix = {
  source: "remix";
  baseVideo: string;
  sourceVersion?: number;
  profile?: LookProfile;
  inherit?: Inheritance;
  overrides?: Overrides;
  instructions?: string;
};

export function inheritance(look: Remix, profile: LookProfile, all?: boolean): Inheritance {
  if (all === undefined && look.inherit) return look.inherit;
  return Object.fromEntries(
    categoryKeys.map((key) => {
      // Older drafts stored manual descriptions directly on the profile.
      const described = key !== "captions" && profile[key].length > 0;
      const detected = profile.confidence[key] !== "Needs description";
      return [key, all ?? (detected || described || look.overrides?.[key] !== undefined)];
    }),
  ) as Inheritance;
}

export function editedProfile(look: Remix, profile: LookProfile): LookProfile {
  return { ...profile, ...look.overrides, captions: { ...profile.captions, ...look.overrides?.captions } };
}

export type Look =
  | { source: "auto" | "custom" | "manual" }
  | { source: "builtin"; style: string }
  | { source: "saved"; style: string; profile?: LookProfile }
  | Remix;

type Legacy = { style?: string; baseVideo?: string; manual?: boolean };
export type LookProject = Legacy & { look?: Look };
export const isSavedStyle = (id: string) => /^my\d+$/.test(id);

export function styleLook(style: string): Look {
  if (!style) return { source: "auto" };
  if (style === "custom") return { source: "custom" };
  return { source: isSavedStyle(style) ? "saved" : "builtin", style };
}

export function normaliseLook(project: LookProject): Look {
  if (project.look) return project.look;
  // Older projects could store both. The base animation used to win.
  if (project.baseVideo) return { source: "remix", baseVideo: project.baseVideo };
  if (project.manual) return { source: "manual" };
  return styleLook(project.style ?? "");
}

export function reviewLook(project: LookProject, mode: unknown): Look {
  const initial = normaliseLook(project);
  if (mode === "manual") return { source: "manual" };
  if (mode === "style" && initial.source === "manual") return { source: "auto" };
  return initial;
}

export function legacyFields(look: Look) {
  return {
    style: look.source === "builtin" || look.source === "saved" ? look.style : look.source === "custom" ? "custom" : "",
    baseVideo: look.source === "remix" ? look.baseVideo : "",
    manual: look.source === "manual",
  };
}

export function lookFields(look: Look) {
  return { look, ...legacyFields(look) };
}

export function sameLook(a: Look, b: Look) {
  if (a.source !== b.source) return false;
  if ("style" in a) return "style" in b && a.style === b.style;
  if (a.source === "remix")
    return b.source === "remix" && a.baseVideo === b.baseVideo && a.sourceVersion === b.sourceVersion;
  return true;
}

export function sourceChanged(look: Remix, current: number) {
  return look.sourceVersion !== undefined && look.sourceVersion !== current;
}

export function refreshRemix(look: Remix, sourceVersion: number): Remix {
  return { ...look, profile: undefined, sourceVersion };
}

function invalid(): never {
  throw new Error("Choose one valid look source.");
}

// Strict on new submissions. Migration precedence only applies to stored data.
export function submittedLook(body: Record<string, unknown>): Look {
  const { style, manual, baseVideo, look } = body;
  if (look === undefined) {
    // Older forms submit the three original fields.
    if (
      (style !== undefined && typeof style !== "string") ||
      (baseVideo !== undefined && typeof baseVideo !== "string") ||
      (manual !== undefined && typeof manual !== "boolean") ||
      [style, baseVideo, manual].filter(Boolean).length > 1
    )
      invalid();
    return normaliseLook({ style, manual, baseVideo });
  }
  if (!look || typeof look !== "object" || Array.isArray(look)) invalid();
  const input = look as Record<string, unknown>;
  const source = input.source;
  let result: Look;
  if (source === "remix") {
    const { baseVideo, sourceVersion } = input;
    if (
      typeof baseVideo !== "string" ||
      !/^[a-z0-9-]+$/.test(baseVideo) ||
      typeof sourceVersion !== "number" ||
      !Number.isSafeInteger(sourceVersion) ||
      sourceVersion < 0
    )
      invalid();
    result = { source, baseVideo, sourceVersion };
  } else if (source === "builtin" || source === "saved") {
    if (typeof input.style !== "string" || styleLook(input.style).source !== source) invalid();
    result = { source, style: input.style };
  } else if (source === "custom" || source === "manual" || source === "auto") {
    result = { source };
  } else invalid();
  if (input.profile !== undefined) {
    if (
      (result.source !== "remix" && result.source !== "saved") ||
      !validProfile(input.profile) ||
      (result.source === "remix" && result.sourceVersion !== input.profile.sourceVersion)
    )
      invalid();
    result.profile = input.profile;
  }
  if (result.source === "remix") {
    const { inherit, overrides, instructions } = input;
    if (inherit !== undefined) {
      if (
        !inherit ||
        typeof inherit !== "object" ||
        Array.isArray(inherit) ||
        Object.keys(inherit).length !== categoryKeys.length ||
        !categoryKeys.every((k) => Object.hasOwn(inherit, k) && typeof (inherit as Inheritance)[k] === "boolean")
      )
        invalid();
      result.inherit = inherit as Inheritance;
    }
    if (overrides !== undefined) {
      if (!validOverrides(overrides)) invalid();
      result.overrides = overrides;
    }
    if (instructions !== undefined) {
      if (typeof instructions !== "string" || instructions.length > 1500) invalid();
      result.instructions = instructions;
    }
  }
  if (Object.keys(input).some((key) => !Object.hasOwn(result, key))) invalid();
  for (const [key, value] of Object.entries(legacyFields(result))) {
    if (body[key] !== undefined && body[key] !== value) invalid();
  }
  return result;
}

export function remixHref(id: string, version: number) {
  return `/create?remix=${encodeURIComponent(id)}&version=${version}`;
}

export function createLook(params: Pick<URLSearchParams, "get">): Look {
  const baseVideo = params.get("remix");
  if (baseVideo) {
    const version = params.get("version");
    return {
      source: "remix",
      baseVideo,
      sourceVersion: version && /^\d+$/.test(version) ? Number(version) : undefined,
    };
  }
  if (params.get("manual") === "1") return { source: "manual" };
  return styleLook(params.get("style") ?? "");
}
