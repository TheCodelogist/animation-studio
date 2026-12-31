"use client";
import { saveJson } from "@/lib/browser/saveNotice";
// The brand kit: name, logo and colours by role. Every new scene is coloured with them
// automatically (src/lib/scene/scene.ts brandBrief); with no colours each style picks its own. Colours can be taken from the logo.
import { useEffect, useState } from "react";
import { ImagePlus, Loader2, Pipette, Plus, Trash2, X } from "lucide-react";
import { readFiles } from "@/lib/browser/client";

const ROLES = ["Primary", "Secondary", "Accent", "Background", "Text"] as const;
type Color = { hex: string; role: string };
type Kit = { colors: Color[]; logo?: string; logoInVideo?: boolean; about?: string };

const lum = (hex: string) => {
  const n = parseInt(hex.slice(1), 16);
  return (0.2126 * (n >> 16) + 0.7152 * ((n >> 8) & 255) + 0.0722 * (n & 255)) / 255;
};
const hexOf = (r: number, g: number, b: number) =>
  "#" +
  [r, g, b]
    .map((v) => Math.round(v).toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();

/** the logo's main colours: opaque pixels grouped into coarse buckets, the biggest distinct ones, given roles by lightness */
async function paletteOf(src: string): Promise<Color[]> {
  const img = new Image();
  img.src = src;
  await img.decode();
  const c = document.createElement("canvas");
  c.width = c.height = 96;
  const g = c.getContext("2d")!;
  g.drawImage(img, 0, 0, 96, 96);
  const d = g.getImageData(0, 0, 96, 96).data,
    buckets = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (let i = 0; i < d.length; i += 4) {
    if (d[i + 3] < 200) continue;
    const k = ((d[i] >> 4) << 8) | ((d[i + 1] >> 4) << 4) | (d[i + 2] >> 4),
      o = buckets.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    o.n++;
    o.r += d[i];
    o.g += d[i + 1];
    o.b += d[i + 2];
    buckets.set(k, o);
  }
  const picked: [number, number, number][] = [];
  for (const o of [...buckets.values()].sort((a, b) => b.n - a.n)) {
    const p: [number, number, number] = [o.r / o.n, o.g / o.n, o.b / o.n];
    if (picked.every((q) => Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]) > 70)) picked.push(p);
    if (picked.length === 5) break;
  }
  const free: string[] = [...ROLES];
  const take = (r: string) => {
    const i = free.indexOf(r);
    return i >= 0
      ? free.splice(i, 1)[0]
      : (free.splice(
          free.findIndex((x) => x !== "Background" && x !== "Text"),
          1,
        )[0] ?? free.shift()!);
  };
  return picked.map((p) => {
    const hex = hexOf(...p),
      l = lum(hex);
    return { hex, role: take(l > 0.88 ? "Background" : l < 0.15 ? "Text" : "Primary") };
  });
}

export function BrandKit() {
  const [agent, setAgent] = useState("");
  const [kit, setKit] = useState<Kit | null>(null),
    [saved, setSaved] = useState<Kit | null>(null);
  const [name, setName] = useState(""),
    [savedName, setSavedName] = useState(""),
    [logoV, setLogoV] = useState(0);
  const [busy, setBusy] = useState(""),
    [err, setErr] = useState("");
  useEffect(() => {
    void fetch("/api/brand")
      .then((r) => r.json())
      .then((d) => {
        setAgent(d.agent);
        setName(d.brand.name);
        setSavedName(d.brand.name);
        setKit(d.brand);
        setSaved(d.brand);
      });
  }, []);
  const post = async (body: object, what: string) => {
    setErr("");
    setBusy(what);
    const r = await saveJson("/api/brand", { method: "POST", body: JSON.stringify(body) });
    setBusy("");
    if (r.error) {
      setErr(r.error);
      return null;
    }
    return r;
  };
  if (!kit || !saved)
    return (
      <section className="panel">
        <div className="px-4 py-6">
          <Loader2 className="h-4 w-4 animate-spin text-muted-foreground" />
        </div>
      </section>
    );

  const rename = async () => {
    if (name.trim() !== savedName && (await post({ name }, "name"))) setSavedName(name.trim());
  };
  const upload = async (files: FileList | File[] | null) => {
    const [u] = await readFiles(files);
    if (!u) return;
    const r = await post({ logo: u }, "logo");
    if (!r) return;
    setLogoV(Date.now());
    setKit({ ...kit, logo: r.brand.logo });
    setSaved({ ...saved, logo: r.brand.logo });
  };
  const removeLogo = async () => {
    const r = await post({ logo: null }, "logo");
    if (r) {
      setKit({ ...kit, logo: undefined, logoInVideo: false });
      setSaved({ ...saved, logo: undefined });
    }
  };
  const fromLogo = async () => {
    setBusy("pick");
    try {
      setKit({ ...kit, colors: await paletteOf(`/api/brand/logo?v=${logoV}`) });
    } catch {
      setErr("Could not read the logo's colours.");
    }
    setBusy("");
  };
  const setColor = (i: number, c: Partial<Color>) =>
    setKit({ ...kit, colors: kit.colors.map((x, j) => (j === i ? { ...x, ...c } : x)) });
  const valid = kit.colors.every((c) => /^#[0-9A-F]{6}$/i.test(c.hex));
  const dirty =
    JSON.stringify({ c: kit.colors, l: !!kit.logoInVideo, a: kit.about ?? "" }) !==
    JSON.stringify({ c: saved.colors, l: !!saved.logoInVideo, a: saved.about ?? "" });
  const save = async () => {
    const r = await post(
      {
        brand: {
          colors: kit.colors.map((c) => ({ ...c, hex: c.hex.toUpperCase() })),
          logoInVideo: kit.logoInVideo,
          about: kit.about ?? "",
        },
      },
      "save",
    );
    if (r) {
      setKit(r.brand);
      setSaved(r.brand);
    }
  };
  const role = (r: string) => kit.colors.find((c) => c.role === r)?.hex;
  const bg = role("Background") ?? "#F4F4F2",
    fg = role("Text") ?? (lum(bg) > 0.5 ? "#111111" : "#FFFFFF"),
    main = role("Primary") ?? kit.colors[0]?.hex,
    accent = role("Accent") ?? role("Secondary");

  return (
    <div className="space-y-5">
      <section className="panel">
        <div className="panel-head">Identity</div>
        <div className="flex flex-wrap items-start gap-5 p-4">
          <div className="space-y-2">
            <div
              className="flex h-28 w-28 items-center justify-center overflow-hidden rounded-xl border border-dashed border-border bg-[repeating-conic-gradient(hsl(var(--muted))_0_25%,transparent_0_50%)] bg-[length:16px_16px]"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                void upload([...e.dataTransfer.files]);
              }}
            >
              {kit.logo ? (
                <img
                  src={`/api/brand/logo?v=${logoV}`}
                  alt="Logo"
                  className="max-h-full max-w-full object-contain p-2"
                />
              ) : (
                <span className="px-2 text-center text-[11px] text-muted-foreground">Drop the logo here</span>
              )}
            </div>
            <div className="flex gap-1.5">
              <label className="btn h-7 cursor-pointer px-2 text-xs">
                {busy === "logo" ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <ImagePlus className="h-3.5 w-3.5" />
                )}
                {kit.logo ? "Replace" : "Upload"}
                <input
                  type="file"
                  hidden
                  accept="image/png,image/jpeg,image/webp"
                  onChange={(e) => upload(e.target.files)}
                />
              </label>
              {kit.logo && (
                <button className="btn h-7 px-2 text-xs" onClick={removeLogo}>
                  <X className="h-3.5 w-3.5" />
                  Remove
                </button>
              )}
            </div>
          </div>
          <div className="min-w-[220px] flex-1 space-y-1.5">
            <label htmlFor="brand-name" className="text-xs font-medium">
              Name
            </label>
            <input
              id="brand-name"
              className="field h-9"
              maxLength={80}
              value={name}
              onChange={(e) => setName(e.target.value)}
              onBlur={rename}
              onKeyDown={(e) => e.key === "Enter" && e.currentTarget.blur()}
            />
            <p className="text-[11px] text-muted-foreground">
              Given to {agent} with the brand colours. PNG, JPG or WebP logo with a transparent background works best.
            </p>
          </div>
          <div className="w-full space-y-1.5">
            <label htmlFor="co-about" className="text-xs font-medium">
              About you and your videos
            </label>
            <textarea
              id="co-about"
              className="field min-h-[96px] py-2 text-sm"
              maxLength={2000}
              value={kit.about ?? ""}
              onChange={(e) => setKit({ ...kit, about: e.target.value })}
              placeholder="What you do, who the videos are for and what they should make viewers do. E.g. “We make explainer animations for businesses; every video should make a business owner want one for their own product.”"
            />
            <p className="text-[11px] text-muted-foreground">
              {agent} reads this before every topic list, script and scene. Save with “Save brand kit”.
            </p>
          </div>
        </div>
      </section>

      <section className="panel">
        <div className="panel-head flex items-center justify-between">
          Brand colours
          {kit.logo && (
            <button
              className="flex items-center gap-1 normal-case tracking-normal text-primary hover:underline"
              onClick={fromLogo}
              disabled={busy === "pick"}
            >
              {busy === "pick" ? <Loader2 className="h-3 w-3 animate-spin" /> : <Pipette className="h-3 w-3" />}Take
              colours from the logo
            </button>
          )}
        </div>
        <div className="space-y-3 p-4">
          <p className="text-xs text-muted-foreground">
            {kit.colors.length
              ? "Every new scene and every editor chat change uses these colours, each in its role, drawn the way the chosen style draws."
              : "No colours yet: each style picks its own palette. Add the brand colours to colour every new video automatically."}
          </p>
          {!!kit.colors.length && (
            <ul className="space-y-2">
              {kit.colors.map((c, i) => (
                <li key={i} className="grid grid-cols-[36px_104px_132px_minmax(0,1fr)_36px] items-center gap-2">
                  <label
                    className="relative h-9 w-9 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border"
                    style={{ background: /^#[0-9A-F]{6}$/i.test(c.hex) ? c.hex : "transparent" }}
                    title="Pick a colour"
                  >
                    <input
                      type="color"
                      className="absolute inset-0 cursor-pointer opacity-0"
                      value={/^#[0-9A-F]{6}$/i.test(c.hex) ? c.hex : "#000000"}
                      onChange={(e) => setColor(i, { hex: e.target.value.toUpperCase() })}
                      aria-label={`Colour ${i + 1}`}
                    />
                  </label>
                  <input
                    className={`field h-9 font-mono uppercase ${/^#[0-9A-F]{6}$/i.test(c.hex) ? "" : "border-destructive"}`}
                    value={c.hex}
                    maxLength={7}
                    aria-label={`Hex code ${i + 1}`}
                    onChange={(e) =>
                      setColor(i, { hex: ("#" + e.target.value.replace(/[^0-9a-f]/gi, "")).slice(0, 7).toUpperCase() })
                    }
                  />
                  <select
                    className="field h-9 py-0"
                    value={c.role}
                    onChange={(e) => setColor(i, { role: e.target.value })}
                    aria-label={`Role of colour ${i + 1}`}
                  >
                    {ROLES.map((r) => (
                      <option key={r}>{r}</option>
                    ))}
                  </select>
                  <span className="truncate text-[11px] text-muted-foreground">
                    {
                      {
                        Primary: "Main shapes and the hero object",
                        Secondary: "Supporting shapes",
                        Accent: "The one thing to look at",
                        Background: "Sky, walls, paper",
                        Text: "Captions and labels",
                      }[c.role]
                    }
                  </span>
                  <button
                    className="btn h-9 w-9 justify-center px-0"
                    aria-label={`Remove colour ${i + 1}`}
                    onClick={() => setKit({ ...kit, colors: kit.colors.filter((_, j) => j !== i) })}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap items-center gap-2">
            {kit.colors.length < 8 && (
              <button
                className="btn"
                onClick={() =>
                  setKit({
                    ...kit,
                    colors: [
                      ...kit.colors,
                      { hex: "#2563EB", role: ROLES.find((r) => !kit.colors.some((c) => c.role === r)) ?? "Accent" },
                    ],
                  })
                }
              >
                <Plus className="h-4 w-4" />
                Add colour
              </button>
            )}
            {!!kit.colors.length && (
              <button className="btn" onClick={() => setKit({ ...kit, colors: [] })}>
                Clear colours
              </button>
            )}
          </div>
          {!!kit.colors.length && main && (
            <div className="flex items-center gap-3 rounded-lg border border-border p-2">
              <div
                className="relative flex h-24 w-[54px] shrink-0 flex-col items-center justify-end overflow-hidden rounded-md p-1.5"
                style={{ background: bg }}
                aria-hidden
              >
                <div className="mb-1.5 h-7 w-7 rounded-full" style={{ background: main }} />
                {accent && (
                  <div className="absolute right-2 top-3 h-2.5 w-2.5 rounded-sm" style={{ background: accent }} />
                )}
                <div className="h-1.5 w-9 rounded-full" style={{ background: fg }} />
              </div>
              <p className="text-xs text-muted-foreground">
                A rough preview of how the roles share a frame: background, the main shape, the accent and the caption.
              </p>
            </div>
          )}
        </div>
      </section>

      <section className="panel">
        <div className="panel-head">Logo in videos</div>
        <label className={`flex items-start gap-3 p-4 text-sm ${kit.logo ? "cursor-pointer" : "opacity-50"}`}>
          <input
            type="checkbox"
            className="mt-1"
            disabled={!kit.logo}
            checked={!!kit.logoInVideo}
            onChange={(e) => setKit({ ...kit, logoInVideo: e.target.checked })}
          />
          <span>
            <b>Show the logo on the last shot</b>
            <br />
            <span className="text-xs text-muted-foreground">
              {kit.logo
                ? "Small and clean on a calm area or a plain end card, in every new scene."
                : "Upload a logo first."}
            </span>
          </span>
        </label>
      </section>

      <div className="sticky bottom-3 flex items-center justify-end gap-3">
        {err && (
          <p role="alert" className="mr-auto text-xs text-destructive">
            {err}
          </p>
        )}

        <button className="btn btn-primary shadow-lg" disabled={!dirty || !valid || busy === "save"} onClick={save}>
          {busy === "save" && <Loader2 className="h-4 w-4 animate-spin" />}Save brand kit
        </button>
      </div>
    </div>
  );
}
