// Server only. Acorn parses source text. No module loader, interpreter or scene callbacks.
import fs from "node:fs";
import path from "node:path";
import { createHash } from "node:crypto";
import { parse, type AnyNode as Node, type Program } from "acorn";
import {
  defaultCaptionFont,
  defaultCaptions,
  isCaptionSize,
  isCaptionFont,
  type Category,
  type Captions,
  type Character,
  type Font,
  type LookProfile,
} from "./lookProfile";

type Options = {
  scene: string;
  sourceVersion: number;
  captions?: Captions;
  project?: string;
  root?: string;
  styles?: string[];
};
const MAX_FILES = 32,
  MAX_BYTES = 2_000_000,
  MAX_FILE = 512_000;
const kitFiles = new Set([
  "character.js",
  "captions.js",
  "captionFonts.js",
  "camera.js",
  "direction.js",
  "props.js",
  "scale.js",
  "paint.js",
  "lit.js",
  "shiny.js",
  "surfaces.js",
]);
const fingerprint = (text: string) => createHash("sha256").update(text).digest("hex");
type FileRef = { root: string; name: string; kind: "local" | "kit" | "style" };
type Dependency = { file: FileRef; hash: string };
const cache = new Map<string, { dependencies: Dependency[]; profile: LookProfile }>();

// Only ordinary, single-link files under a canonical root. Check every directory
// before descending, including the scene/version directory itself.
function read(file: FileRef, limit: number) {
  const root = path.resolve(file.root);
  try {
    if (fs.realpathSync(root) !== root) return;
    let full = root;
    for (const part of file.name.split("/")) {
      if (
        !/^[\w-][\w.-]*$/.test(part) ||
        /^(data|audio|node_modules|(?:words|narration|voice|timing|voice[-_.]?timing)\.m?js)$/i.test(part)
      )
        return;
      full = path.join(full, part);
      if (fs.lstatSync(full).isSymbolicLink()) return;
    }
    const st = fs.lstatSync(full);
    if (!st.isFile() || st.nlink !== 1 || st.size > limit) return;
    const fd = fs.openSync(full, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
    try {
      const check = fs.fstatSync(fd);
      if (check.ino !== st.ino || check.dev !== st.dev || check.nlink !== 1 || check.size > limit) return;
      const buf = Buffer.alloc(check.size);
      return buf.toString("utf8", 0, fs.readSync(fd, buf));
    } finally {
      fs.closeSync(fd);
    }
  } catch {
    return;
  }
}

function imported(from: FileRef, spec: string, options: Options): FileRef | undefined {
  if (spec.length > 240 || !/^[\w./-]+\.m?js$/.test(spec)) return;
  if (spec.startsWith("./") || spec.startsWith("../")) {
    const name = path.posix.join(path.posix.dirname(from.name), spec);
    if (name.startsWith(".") || (from.kind === "kit" && !kitFiles.has(name))) return;
    return { ...from, name };
  }
  const [folder, id, ...rest] = spec.split("/");
  const root = options.root ?? process.cwd();
  if (folder === "kit" && !rest.length && kitFiles.has(id))
    return { kind: "kit", root: path.join(root, "kit"), name: id };
  if (
    folder === "styles" &&
    /^[a-z0-9-]+$/.test(id) &&
    !/^my\d+$/.test(id) &&
    options.styles?.includes(id) &&
    rest.length
  )
    return { kind: "style", root: path.join(root, "styles", id), name: rest.join("/") };
}

// A closed literal domain. Unknown values stay unknown, including calls, getters
// and computed expressions. Maps avoid inherited keys such as constructor.
type Value = string | number | boolean | Fields | Value[] | undefined;
class Fields extends Map<string, Value> {}
const label = (n?: Node | null): string =>
  n?.type === "Identifier"
    ? n.name
    : n?.type === "Literal" && typeof n.value === "string"
      ? n.value
      : n?.type === "MemberExpression" && (!n.computed || n.property.type === "Literal")
        ? label(n.property)
        : "";
const str = (v: Value) => (typeof v === "string" ? v.slice(0, 100) : "");
const fields = (v: Value) => (v instanceof Fields ? v : new Fields());

function literals(scope: Fields, kitCharacter: boolean, truncated: () => void) {
  let remaining = 80_000;
  function resolve(n?: Node | null, depth = 0): Value {
    if (!n) return;
    if (depth > 12 || --remaining < 0) {
      truncated();
      return;
    }
    const next = (node?: Node | null) => resolve(node, depth + 1);
    switch (n.type) {
      case "Literal":
        if (typeof n.value === "string") return n.value.length <= 512 ? n.value : undefined;
        if (typeof n.value === "number" || typeof n.value === "boolean") return n.value;
        break;
      case "Identifier":
        return scope.get(n.name);
      case "UnaryExpression": {
        const v = next(n.argument);
        if (n.operator === "-" && typeof v === "number") return -v;
        break;
      }
      case "ArrayExpression":
        return n.elements.slice(0, 64).map(next);
      case "MemberExpression": {
        const key = n.computed ? str(next(n.property)) : label(n.property);
        return fields(next(n.object)).get(key);
      }
      case "TemplateLiteral": {
        let text = n.quasis[0].value.cooked ?? "";
        for (const [i, expr] of n.expressions.entries()) {
          const v = next(expr);
          if (typeof v !== "string" && typeof v !== "number") return;
          text += v + (n.quasis[i + 1].value.cooked ?? "");
          if (text.length > 512) return;
        }
        return text;
      }
      case "BinaryExpression": {
        if (n.operator !== "+") return;
        const a = next(n.left),
          b = next(n.right);
        if (typeof a === "number" && typeof b === "number") return a + b;
        if (["string", "number"].includes(typeof a) && ["string", "number"].includes(typeof b))
          return (String(a) + b).slice(0, 512);
        break;
      }
      case "ObjectExpression": {
        const result = new Fields();
        for (const prop of n.properties.slice(0, 96)) {
          if (prop.type === "SpreadElement") {
            for (const [k, v] of fields(next(prop.argument))) {
              if (result.size >= 96 || --remaining < 0) {
                truncated();
                break;
              }
              result.set(k, v);
            }
          } else if (prop.kind === "init" && !prop.computed) result.set(label(prop.key), next(prop.value));
        }
        return result;
      }
      case "CallExpression": {
        if (n.callee.type === "MemberExpression" && label(n.callee.object) === "Object" && label(n.callee) === "freeze")
          return next(n.arguments[0]);
        // kit/character.js declares presets as fam(family, outfit, features).
        if (kitCharacter && label(n.callee) === "fam") {
          const name = str(next(n.arguments[0])),
            family = fields(fields(scope.get("FAMILIES")).get(name));
          const outfit = new Fields([
            ["top", family.get("top")],
            ["bottom", family.get("bottom")],
            ...fields(next(n.arguments[1])),
          ]);
          return new Fields([["family", name], ["outfit", outfit], ...fields(next(n.arguments[2]))]);
        }
      }
    }
  }
  return resolve;
}

function hex(v: Value, numeric = false) {
  if (typeof v === "number" && numeric && Number.isInteger(v) && v >= 0 && v <= 0xffffff)
    return "#" + v.toString(16).padStart(6, "0");
  if (typeof v !== "string" || !/^#([a-f\d]{3}|[a-f\d]{6})$/i.test(v)) return "";
  return (v.length === 4 ? "#" + [...v.slice(1)].map((x) => x + x).join("") : v).toLowerCase();
}

function describe(options: Fields) {
  const parts: string[] = [];
  function visit(key: string, value: Value, depth: number) {
    if (parts.length >= 20) return;
    if (value instanceof Fields && depth < 2) {
      for (const [k, v] of value) visit(key + " " + k, v, depth + 1);
    } else if (typeof value === "string" || typeof value === "number" || typeof value === "boolean")
      parts.push(key + " " + String(value).slice(0, 80));
  }
  for (const [k, v] of options)
    if (
      /^(appearance|description|family|hair|facialHair|eyes|skin|headFill|hat|glasses|torso|scale|build|outfit|clothing|shirt|top|pants|bottom|shoes|dress|coat|jacket|accessories|color|colour)$/i.test(
        k,
      )
    )
      visit(k, v, 0);
  return parts.join(", ").slice(0, 600);
}

const moves = new Map(
  Object.entries({
    cameraPath: "Camera path",
    key: "Keyframed movement",
    pushIn: "Push-in",
    push: "Push-in",
    drift: "Drift",
    orbit: "Orbit",
    hold: "Hold",
    dissolve: "Cross-dissolve",
    shake: "Shake",
    kick: "Kick",
    wash: "Colour wash",
    flash: "Flash",
    cut: "Cut",
    pan: "Pan",
    zoom: "Zoom",
    frameSubject: "Subject framing",
    focusTrack: "Subject tracking",
  }),
);

function analyse(options: Options, dependencies: Dependency[]): LookProfile {
  let partial = false,
    bytes = 0,
    nodes = 0;
  const modules = new Map<string, Fields>();
  const colours = new Map<string, { count: number; role: string }>();
  const fonts = new Map<string, Font>(),
    characters = new Map<string, Character>();
  const motion = new Set<string>();
  let layout = new Set<string>();
  const { on, pos, color, size, font: family } = { ...defaultCaptions, ...options.captions };
  const captions = {
    on,
    pos,
    color,
    ...(isCaptionSize(size) && { size }),
    ...(isCaptionFont(family) && { font: family }),
    grouping: "Up to 2 words, 9 characters, minimum 3 frames",
  };
  const uncertain = new Set<Category>();
  let hasCaptions = false,
    outlined = false,
    dashed = false,
    hiddenEdges = false;
  const take = (file: FileRef) => {
    const source = read(file, Math.min(MAX_FILE, MAX_BYTES - bytes));
    bytes += source ? Buffer.byteLength(source) : 0;
    dependencies.push({ file, hash: source === undefined ? "" : fingerprint(source) });
    return source;
  };
  function swatch(v: Value, role: string, numeric = false) {
    const key = hex(v, numeric);
    if (!key) return;
    const old = colours.get(key);
    colours.set(key, { count: (old?.count ?? 0) + 1, role: old?.role || role.slice(0, 100) });
  }
  function font(v: Value, weight = "") {
    if (typeof v !== "string" || v.length > 512) return;
    const css = /^(.*?)\b\d+(?:\.\d+)?(?:px|pt|em|rem)(?:\/\S+)?\s+(.+)$/i.exec(v);
    const family = (css?.[2] ?? v)
      .split(",")[0]
      .trim()
      .replace(/^["']|["']$/g, "")
      .slice(0, 100);
    weight ||= css?.[1].match(/\b(?:[1-9]00|bold|normal|lighter|bolder)\b/i)?.[0] ?? "";
    if (family && !hex(family) && fonts.size < 16) fonts.set(family + "/" + weight, { family, weight });
  }
  function framing(fov: unknown) {
    if (typeof fov === "number" && fov > 0 && fov < 180) motion.add(`${fov}° field of view`);
  }

  function load(file: FileRef, depth: number): Fields {
    const key = path.join(file.root, file.name);
    const known = modules.get(key);
    if (known) return known;
    const exports = new Fields();
    if (depth > 8 || modules.size >= MAX_FILES || bytes >= MAX_BYTES) {
      partial = true;
      return exports;
    }
    modules.set(key, exports);
    const source = take(file);
    if (!source) {
      partial = true;
      return exports;
    }
    let tree: Program;
    try {
      tree = parse(source, { ecmaVersion: "latest", sourceType: "module" });
    } catch (error) {
      partial = true;
      // Preserve complete declarations above a malformed line. Retry once only.
      if (!(error instanceof SyntaxError) || !("pos" in error) || typeof error.pos !== "number") return exports;
      const end = source.lastIndexOf("\n", error.pos - 1);
      if (end <= 0) return exports;
      try {
        tree = parse(source.slice(0, end), { ecmaVersion: "latest", sourceType: "module" });
      } catch {
        return exports;
      }
    }

    const scope = new Fields(),
      aliases = new Map<string, string>(),
      origins = new Map<string, string>();
    for (const item of tree.body) {
      if (item.type !== "ImportDeclaration") continue;
      const spec = String(item.source.value);
      if (spec === "three" || spec.startsWith("three/") || spec === "./words.js") continue;
      const target = imported(file, spec, options);
      if (!target) {
        partial = true;
        continue;
      }
      const values = load(target, depth + 1);
      for (const s of item.specifiers) {
        const local = s.local.name;
        const name =
          s.type === "ImportSpecifier" ? label(s.imported) : s.type === "ImportDefaultSpecifier" ? "default" : "*";
        scope.set(local, name === "*" ? values : values.get(name));
        aliases.set(local, name);
        origins.set(local, target.name);
      }
    }
    const resolve = literals(scope, file.kind === "kit" && file.name === "character.js", () => {
      partial = true;
    });
    const cameras = new Set<string>(),
      props = new Set<string>(),
      cameraCalls = new Set<Node>();
    let lastZ: number | undefined;
    const local = file.kind === "local";
    function inspect(n: Node, parent?: Node) {
      if (n.type === "VariableDeclarator" && n.id.type === "Identifier" && n.init) {
        const name = n.id.name,
          value = resolve(n.init);
        scope.set(name, value);
        if (!local) return;
        if (n.init.type === "CallExpression") {
          if (cameraCalls.has(n.init)) cameras.add(name);
          const factory = label(n.init.callee);
          if ((aliases.get(factory) ?? factory) === "createProps") props.add(name);
        }
        if (/^(C|PAL|palette|colou?rs|theme)$/i.test(name)) {
          if (value === undefined) uncertain.add("colours");
          for (const [k, v] of fields(value)) {
            if (v === undefined) uncertain.add("colours");
            swatch(v, k, true);
          }
        }
        if (/^(font|typeface)(family|_.*)?$/i.test(name)) font(value);
      }
      if (!local) return; // Imported library defaults count only when referenced from scene code.
      if (n.type === "Literal" && typeof n.value === "string") {
        const role =
          parent?.type === "Property"
            ? label(parent.key)
            : parent?.type === "VariableDeclarator"
              ? label(parent.id)
              : "";
        swatch(n.value, role);
        if (n.value.length <= 512 && /\b\d+(px|pt)\s+\S/i.test(n.value)) font(n.value);
      }
      if (n.type === "MemberExpression")
        swatch(resolve(n), label(n), /^(C|PAL|palette|colou?rs)$/i.test(label(n.object)));
      if (n.type === "Property" || n.type === "AssignmentExpression") {
        const name = n.type === "Property" ? label(n.key) : label(n.left);
        const value = n.type === "Property" ? n.value : n.right;
        if (name === "dashed" && value.type === "Literal" && value.value === true) dashed = true;
        if (name === "depthFunc" && label(value) === "GreaterDepth") hiddenEdges = true;
        if (/^(fillStyle|strokeStyle|fill|colou?r|emissive|background|stroke)$/i.test(name)) {
          const colour = resolve(value);
          if (colour === undefined) uncertain.add("colours");
          swatch(colour, name, true);
        }
        if (/^(font|fontFamily|typeface)$/i.test(name)) {
          const obj = fields(resolve(parent));
          const w = obj.get("fontWeight") ?? obj.get("weight");
          const family = resolve(value);
          if (typeof family !== "string") uncertain.add("fonts");
          font(family, typeof w === "number" ? String(w) : str(w));
        }
        if (name === "captions" && value.type === "Literal" && value.value === false) captions.on = false;
      }
      if (n.type === "ImportExpression") partial = true;
      if (n.type !== "CallExpression" && n.type !== "NewExpression") return;
      const called = label(n.callee),
        method = n.callee.type === "MemberExpression" ? n.callee.object : undefined;
      const name = method ? called : (aliases.get(called) ?? called);
      const receiver = label(method);
      const args = n.arguments;
      const assigned = parent?.type === "VariableDeclarator" ? label(parent.id) : "";
      if (name === "EdgesGeometry") outlined = true;
      if (name === "Color" || name === "setHex") swatch(resolve(args[0]), "Colour", true);
      if (name === "captionsFromWords" || name === "layoutNarration") {
        hasCaptions = true;
        const opts = fields(resolve(args[1]));
        const value = (k: string, fallback: number) => (typeof opts.get(k) === "number" ? opts.get(k) : fallback);
        const customGrouping =
          opts.has("chunks") ||
          (!!args[1] && !opts.size && args[1].type !== "ObjectExpression") ||
          ["maxWords", "maxChars", "minFrames"].some((k) => opts.has(k) && typeof opts.get(k) !== "number");
        if (customGrouping) uncertain.add("captions");
        captions.grouping = customGrouping
          ? "Custom word groups"
          : `Up to ${value("maxWords", 2)} words, ${value("maxChars", 9)} characters, minimum ${value("minFrames", 3)} frames`;
        const defaults = modules.get(path.join(options.root ?? process.cwd(), "kit", "captions.js"))?.get("CAPTION");
        if (captions.on) font(captions.font ?? fields(defaults).get("font") ?? defaultCaptionFont);
      }
      const builder =
        /^(?:build|make|draw|create)(?:Character|Person|Pilot|Passenger|Hero|Traveller|Traveler|Man|Woman|Child|Worker|Actor|Avatar|Driver|Kid|Girl|Boy|Robot|Mascot)\w*$/.test(
          name,
        );
      if (builder) {
        const arg = args[name === "drawCharacter" ? 1 : 0];
        const opts = fields(resolve(arg));
        const preset =
          arg?.type === "ObjectExpression" ? arg.properties.find((p) => p.type === "SpreadElement")?.argument : arg;
        const presetName =
          preset?.type === "MemberExpression" &&
          /presets/i.test(aliases.get(label(preset.object)) ?? label(preset.object))
            ? label(preset)
            : "";
        const helper = (presetName ? "PRESETS." + presetName : called).slice(0, 100);
        const person =
          str(opts.get("name")) ||
          assigned ||
          presetName ||
          str(opts.get("preset")) ||
          name.replace(/^(build|make|draw|create)/, "");
        const description = describe(opts);
        if (person && (person !== "Character" || description)) {
          if (!description || !/^(create|draw)Character$/.test(name)) uncertain.add("characters");
          if (characters.size < 16) characters.set(person, { name: person.slice(0, 100), description, helper });
        } else partial = true;
      }
      const isCamera =
        !method || cameraCalls.has(method) || cameras.has(receiver) || /^(cam|camera|path)$/.test(receiver);
      if (moves.has(name) && (isCamera || name === "cameraPath")) {
        cameraCalls.add(n);
        motion.add(moves.get(name)!);
        const opts = fields(resolve(args[name === "cameraPath" || name === "frameSubject" ? 0 : 1]));
        framing(opts.get("fov"));
        if (str(opts.get("set"))) layout.add("Set " + str(opts.get("set")));
        const pos = opts.get("pos"),
          z = Array.isArray(pos) ? pos[2] : undefined;
        if (name === "key" && typeof z === "number" && lastZ !== undefined && z !== lastZ) {
          motion.add(z < lastZ ? "Possible push-in" : "Possible pull-back");
          uncertain.add("camera");
        }
        if (typeof z === "number") lastZ = z;
      }
      if (name === "set" && /^(ctx|context|stage)$/.test(receiver)) {
        const set = str(resolve(args[0]));
        if (set) layout.add("Set " + set);
        if (label(args[1])) layout.add(label(args[1]));
      }
      if (
        !builder &&
        ((/^(?:make|build|draw|create|add)(?:[A-Z]\w*)$/.test(name) &&
          !/^(createStage|createElement|createLinearGradient|createRadialGradient|addColorStop)$/.test(name)) ||
          props.has(receiver) ||
          origins.get(receiver || called) === "props.js" ||
          (/^(env|props|sets)\.m?js$/.test(file.name) &&
            /^(cabin|room|house|window|seat|table|chair|tree|door|car|street|cloud|sky|floor|wall)$/i.test(name)))
      ) {
        layout.add((receiver ? receiver + "." : "") + called);
      }
    }
    function walk(n: Node, parent?: Node, level = 0) {
      if (++nodes > 150_000 || level > 180) {
        partial = true;
        return;
      }
      // Do not let local declarations overwrite top-level constants in a sibling helper.
      const saved = n.type === "BlockStatement" && scope.size < 512 ? new Fields(scope) : null;
      for (const child of Object.values(n)) {
        if (Array.isArray(child)) {
          for (const item of child) if (item?.type) walk(item, n, level + 1);
        } else if (child?.type) walk(child, n, level + 1);
      }
      inspect(n, parent);
      if (saved) {
        scope.clear();
        for (const [k, v] of saved) scope.set(k, v);
      }
    }
    if (local) walk(tree);
    else {
      // Library function bodies can contain many unused palettes and presets.
      // Only evaluate their top-level literal declarations.
      for (const item of tree.body) {
        const declaration = item.type === "ExportNamedDeclaration" ? item.declaration : item;
        if (declaration?.type === "VariableDeclaration") for (const decl of declaration.declarations) inspect(decl);
      }
    }
    for (const item of tree.body) {
      if (item.type === "ExportDefaultDeclaration") exports.set("default", resolve(item.declaration));
      if (item.type !== "ExportNamedDeclaration") continue;
      if (item.declaration?.type === "VariableDeclaration")
        for (const decl of item.declaration.declarations) {
          const name = label(decl.id);
          exports.set(name, scope.get(name));
        }
      for (const spec of item.specifiers) exports.set(label(spec.exported), scope.get(label(spec.local)));
    }
    return exports;
  }

  load({ kind: "local", root: options.scene, name: "shotplan.js" }, 0);
  if (options.project) {
    const camera = take({ kind: "local", root: options.project, name: "edit/camera.json" });
    if (camera)
      try {
        const shots = JSON.parse(camera)?.shots;
        if (Array.isArray(shots))
          for (const shot of shots.slice(0, 256)) {
            motion.add("Edited camera holds");
            if (shot?.drift) motion.add("Drift");
            framing(shot?.fov);
          }
      } catch {
        partial = true;
      }
  }
  // Carry the drawing technique with the props. Colour literals alone cannot
  // distinguish a technical line drawing from a shaded scene.
  if (outlined && dashed && hiddenEdges) {
    layout = new Set(["Technical line drawing with solid visible outlines and dashed hidden edges", ...layout]);
  }
  if (colours.size > 24) uncertain.add("colours");
  const incomplete = partial || uncertain.size > 0;
  uncertain.add("layout");
  if (!hasCaptions) uncertain.add("captions");
  const confidence = (category: Category, count: number) =>
    !count ? "Needs description" : uncertain.has(category) || partial ? "Estimated" : "Detected";
  return {
    version: 1,
    sourceVersion: options.sourceVersion,
    partial: incomplete,
    confidence: {
      characters: confidence("characters", characters.size),
      fonts: confidence("fonts", fonts.size),
      colours: confidence("colours", colours.size),
      captions: confidence("captions", 1),
      camera: confidence("camera", motion.size),
      layout: confidence("layout", layout.size),
    },
    characters: [...characters.values()],
    fonts: [...fonts.values()],
    colours: [...colours]
      .sort((a, b) => b[1].count - a[1].count)
      .slice(0, 24)
      .map(([hex, { role }]) => ({ hex, role })),
    captions,
    camera: [...motion].join(", ").slice(0, 1500),
    layout: [...layout].join(", ").slice(0, 1500),
  };
}

export function extractLook(options: Options): LookProfile {
  const key = JSON.stringify({ ...options, root: options.root ?? process.cwd(), scene: path.resolve(options.scene) });
  const hit = cache.get(key);
  if (
    hit &&
    hit.dependencies.every(({ file, hash }) => {
      const text = read(file, MAX_FILE);
      return (text === undefined ? "" : fingerprint(text)) === hash;
    })
  )
    return structuredClone(hit.profile);
  const dependencies: Dependency[] = [];
  const profile = analyse(options, dependencies);
  if (cache.size >= 48) {
    const oldest = cache.keys().next();
    if (!oldest.done) cache.delete(oldest.value);
  }
  cache.set(key, { dependencies, profile: structuredClone(profile) });
  return profile;
}
