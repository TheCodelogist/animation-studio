// What the agent is told: the rules for scene files, the style, the brand and the notes of a round.
import fs from "node:fs";
import path from "node:path";
import { brandContext, brandKit, logoFile } from "../core/brand";
import { normaliseLook } from "../styles/look";
import { lookBrief } from "../styles/lookBrief";
import { remixExamples } from "../styles/remixExamples";
import { exampleCopy } from "./sceneLook";
import { archiveLogo, clearLogo, getVersions, regularFile, vfile } from "./sceneVersions";
import { CAPTION_POS, dir, frameOf, type Project, ROOT, writeJSON } from "../core/server";
import { exampleDirs, findStyle } from "../styles/styles";

/** the brand kit for the scene: its colours (used automatically when there are any; none = the style's own)
 *  and, when asked for, its logo copied into the project (brand/logo.*) so the sandboxed scene can load it */
export function brandBrief(p: Project) {
  const k = brandKit(),
    context = brandContext(),
    out: string[] = [];
  if (context) out.push(context);
  if (k.colors.length)
    out.push(
      `BRAND COLOURS${k.name && ` of ${k.name}`} (use them automatically as the palette of every scene, each in its role, rendered the way the style renders colour; where the style or the notes name other colours, these win; keep captions and labels readable): ${k.colors.map((c) => `${c.role} ${c.hex}`).join(", ")}.`,
    );
  const logo = k.logoInVideo ? logoFile() : null;
  // Older versions all relied on the same project logo. Preserve that
  // dependency before a rebuild replaces it or turns it off.
  const versions = getVersions(p.id);
  if (versions.list.some((v) => v.logo === undefined)) {
    const previous = archiveLogo(p.id);
    for (const v of versions.list) if (v.logo === undefined) v.logo = previous;
    writeJSON(vfile(p.id), versions);
  }
  clearLogo(p.id);
  if (logo) {
    // a JS module holding a data: URL - the sandboxed scene's image / fetch requests carry no Referer, which /files needs
    // (proxy.ts); module imports do. The plain file stays next to it for the agent to look at.
    const b = path.join(dir(p.id), "brand"),
      ext = path.extname(logo),
      mime = ext === ".jpg" ? "image/jpeg" : `image/${ext.slice(1)}`;
    fs.mkdirSync(b, { recursive: true });
    fs.copyFileSync(logo, path.join(b, `logo${ext}`));
    fs.writeFileSync(
      path.join(b, "logo.js"),
      `// the logo of the brand kit, written by the app\nexport const LOGO = "data:${mime};base64,${fs.readFileSync(logo).toString("base64")}";\n`,
    );
    out.push(
      `BRAND LOGO: import { LOGO } from '../brand/logo.js' (a data: URL; load it with await new THREE.TextureLoader().loadAsync(LOGO), never by file path - the sandboxed page cannot fetch project images). brand/logo${ext} is the same picture to look at. Show it on the last shot, small and clean (about a fifth of the frame width, use its image width/height ratio, sRGB map and white MeshBasicMaterial, never an alphaMap), on a calm area or a plain end card.`,
    );
  } else if (versions.list.length)
    out.push("Do not show a brand logo. Remove any previous brand logo imports and artwork.");
  return out.join("\n");
}

export function styleBrief(p: Project, examples: string) {
  const look = normaliseLook(p);
  const { detailed, values } = lookBrief(look, brandKit().colors);
  const s = findStyle(p.style),
    sdir = s && path.join(ROOT, "styles", s.base ?? s.id);
  const dirs = exampleDirs(s).map((e, i) =>
    s?.examples?.includes(e) ? exampleCopy(e, path.join(examples, String(i))) : e,
  );
  const refs = fs.existsSync(path.join(dir(p.id), "refs"))
    ? fs.readdirSync(path.join(dir(p.id), "refs")).map((f) => `refs/${f}`)
    : [];
  return [
    s
      ? `STYLE "${s.name}": ${s.prompt}`
      : look.source === "remix"
        ? ""
        : "STYLE: no preset; follow the user's style notes and reference images.",
    // a look brought from another app (stills + its 2D helpers): match it, rebuilt in three.js
    ...(sdir && fs.existsSync(path.join(sdir, "reference"))
      ? [
          `Look reference for this style (open the preview*.jpg or preview.webp stills with Read and match them; any code there (base.js / example.js / example.html) is the original from another runtime - read it for shapes, layering, timing and motion, then rebuild it in this app's kit): ${path.join(sdir, "reference")}`,
        ]
      : []),
    ...dirs.map(
      (e, i) =>
        `${i ? "Another finished animation" : "Calibrated example"} in this style (study it, reuse its helpers and match its look and code structure): ${e}`,
    ),
    detailed,
    look.source === "remix" ? remixExamples(dir(p.id), examples, values) : "",
    brandBrief(p),
    p.styleNotes ? `User's style notes: ${p.styleNotes}` : "",
    p.setting ? `Setting (the recurring place, characters and props every scene reuses): ${p.setting}` : "",
    p.editNotes
      ? `Story / editing (how the pictures unfold, cuts, camera, pacing; the narration still decides what each scene shows): ${p.editNotes}`
      : "",
    refs.length
      ? `Reference images for the LOOK and CHARACTER DESIGN (open each with Read and use compatible details only; keep the reviewed values and brand palette; draw characters in the same design when the style notes describe them, but take the story, actions and text from the narration, never from the images; do not copy logos or a real person's likeness): ${refs.join(", ")}`
      : "",
  ]
    .filter(Boolean)
    .join("\n");
}

function captionBrief(p: Project) {
  const baseline = Math.round(frameOf(p).H * CAPTION_POS[p.captions?.pos ?? "lower"]);
  if (p.format !== "long")
    return `- Fill frame. Safe area for all text, labels, numbers and logos: x 65-960, y 270-1250. Avoid caption baseline y ${baseline}.\n`;
  return p.captions?.on === false
    ? ""
    : `- Keep faces and labels clear of the centred caption line at baseline y ${baseline}.\n`;
}

export type Round = "review" | "fix" | "edit";
export const contract = (p: Project, task: "build" | Round) =>
  `Only edit project scene files for animation. Protect scene/index.html and scene/words.js. App, kit and styles are read-only.
- scene/shotplan.js exports plan. Deterministic time only, seeded randomness. Cover speech plus ~1 s at 30 fps, ${frameOf(p).W}x${frameOf(p).H}.
${captionBrief(p)}- Give every sentence a literal visual on its word timing. narration.txt and words.json override SCRIPT.md. Use its beat sheet only for unchanged sentences and design the rest from the brief.` +
  (task === "edit"
    ? ""
    : `\n- Keep the facts, story structure and chosen style. ${task === "build" ? "Plan" : "Preserve"} each beat's movement, lighting, camera and sound cues together on the actual WORDS timings. The app makes the audio.`) +
  (task === "build"
    ? `
- Batch required reads once. Use this API summary. Look up only missing signatures or examples in the header of ${ROOT}/kit/stage.js or specific kit modules. Never dump libraries, reread generated files wholesale or run build/check commands. The app tests your files.
- Import 'three', 'three/addons/...', 'kit/<file>.js', 'styles/<style>/<file>.js'. Split sets into scene/env.js or siblings. './words.js' exports WORDS [{word,start,end}] in seconds. From kit/captions.js use captions = captionsFromWords(WORDS,{tail:1}), frames = captions.frames.
- plan = {world:'lit', frames, camera, captions, async build({scene,THREE,overlay,W,H}) { /* add objects */ return [{update(t,frame,camera,set){}}] }}. Use world:'painted' for unlit scenes. kit/camera.js cameraPath({pos,look,fov}).key(frame,{pos,look,fov}).drift(frames,{by:[x,y,z]}), degrees, increasing keys. Keep camera moving, dissolve between places.
- Optional kit/direction.js (30 fps). Build move = track([{frame:0,value:0},{frame:30,value:1,ease:'launch',anticipate:true}]) once and sample .at(frame). Use increasing integer frames and numbers, vectors or '#rrggbb'. Destination easing is optional (soft/snap/launch/fall/settle/hold). Try follow(move,{frames:18}) for damped motion or stagger(move,index,gapFrames) for delays.
- focusTrack(namedPoints,[{frame:0,subject:'gear'},...]).at(frame) gives a look point. Pass frameSubject({look,width,aspect:${frameOf(p).W}/${frameOf(p).H},fov:50}) to cameraPath or .key (visible world width, vertical FOV in degrees).
- Optional plan.direction = {events:[{id:'turn',subject:'gear',from:0,to:30}]} holds up to 512 movements in inclusive scene frames. Use unique ids and stable subject names (letter first, then letters, digits, _ or -, max 64).
- For measured review, name the moving Object3D after its subject, or set target to its exact name. For a label, include chars (character count) over its visible span. Optional peak and contact are frames inside the event. Set effect:true for an intentional lighting change over that span. Optional direction.tracks lists {id,keys} for track(keys), up to 4096 keys total. Reference one by its id in the event's track field.
- Declare important physical actions in plan.direction.events with stable ids independent of timing. Example: {id:'gear-lock',subject:'gear',from:30,to:60,contact:57,sound:{at:'contact',name:'metal click',seconds:1,syncOffset:0.05}}. Use up to 16 sounds. Choose at:'start' for from, 'peak' for peak speed (give a peak frame or a numeric track up to 18000 frames long), or 'contact' with a contact frame. Use short English sound names (letters, digits and spaces, max 40), duration seconds 0.5-4 and optional syncOffset in seconds from the audible file start to its accent (default 0, less than seconds). The last frame after speech can carry a cue.
- Only when a pause in the music helps a payoff, add direction.silences:[{from:45,to:57,recovery:12}] to mute from the first frame until the payoff frame, then return over recovery frames (1-300 frames each, max 16 pauses).`
    : "\n- Preserve existing movement event ids and sound cues when changing timing.");

export const styleFolder = (p: Project) => findStyle(p.style)?.base ?? p.style;

// Fresh rounds use the files as state. Keep tool results small within each turn too.
export const roundBrief = (p: Project, task: Round = "edit") => {
  const s = findStyle(p.style),
    context = brandContext();
  return (
    `Work on the current three.js scene. Batch targeted searches, then read just the relevant ranges before editing. Start with the affected symbol or timestamp. Inspect kit APIs only if needed. Avoid full-file dumps and duplicate reads. The app runs the checks.\n${contract(p, task)}\n` +
    (regularFile(path.join(dir(p.id), "brand", "logo.js"))
      ? "Preserve the original logo on the final shot, including its colours and proportions. Never apply the palette to the logo or use it as an alpha mask.\n"
      : "") +
    (context ? context + "\n" : "") +
    lookBrief(normaliseLook(p), brandKit().colors).detailed +
    "\n" +
    (s ? `STYLE "${s.name}": ${s.prompt}\n` : "") +
    (p.styleNotes ? `User's style notes: ${p.styleNotes}\n` : "") +
    (p.setting ? `Setting: ${p.setting}\n` : "") +
    (task === "review"
      ? `Advisory only. Do framing and light lead the eye from subject to reveal? Check code against words.json for anticipation and follow-through around big moves and any sound cues at the action's start, peak speed or contact. Missing cues are fine.\n`
      : "")
  );
};
