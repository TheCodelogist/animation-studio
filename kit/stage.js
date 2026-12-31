// One call wires everything a render needs from a single shot-plan object:
//   createStage({ frames, camera, build, captions, fps = 30, lint = true, world = 'lit', look = 'day', shadow, samples })
//     world    'lit' (default): the real-light world of lib/lit.js - sun shadows, AO, sky, looks. ctx.lit is the lit world; the page's import
//              map needs "three/addons/": "/jsm/".   'painted': the legacy unlit world of lib/paint.js (plain three.js scene, MSAA canvas).
//     look     lit only: the look the build starts in ('day' | 'golden' | 'night' | overrides, see lit.js LOOKS); shadow / samples go to createLitWorld.
//              Build every set in the DAY look (surfaces solve their albedo in the look that is active), then switch: lit.setLook('night').
//              The look that is active when a set is finished (the next ctx.set() or the end of build) is the look that set is drawn with.
//     ctx.set(name) lit only: starts the set `name` -> its THREE.Group. From here on lit.scene is that group, so everything lit.js / grass.js /
//              surfaces.js / shiny.js add (make createShiny(lit) per set, after ctx.set) lands in the set, and the look is reset to plan.look.
//              Modules that change the look per frame (lit.arc) run after the set's look is applied.
//              Flat things (lit.addCharacter, fx.js) are converted for the lit target once, after build: add them to the scene / set in build.
//     frames   total frame count (30 fps)
//     camera   a cameraPath (lib/camera.js) or any object with at(frame) -> { pos, yaw, pitch, roll, fov }
//     build    async (ctx) => [modules]; ctx = { THREE, scene, camera, renderer, overlay, W, H, fps, frames }; a module is
//              anything with update(t, frame, camera). Add meshes to ctx.scene yourself.
//     captions [{ text, from, to }] (lib/captions.js layoutNarration makes them) - drawn last, over everything
//     sets     { name: THREE.Group } - one group per place; fill it in build() through ctx.sets.name = group (groups without a parent
//              are added to the scene). Only the set the camera names (cameraPath({ set }), dissolve({ set })) is visible; during a
//              dissolve the old set is rendered with the old camera, the new set with the new one, and the two pictures are mixed.
//              Modules get the set name as 4th argument: update(t, frame, camera, set) - and are called twice on a dissolve frame.
//     For the checker (written to meta.json by render.mjs, see window.META below):
//     explain    [{ word, from, to, mesh }]   colour-emphasis spans (frames) on the explained part
//     explainers [{ word, point: [x, y, z], nth = 0 }]   the prop that shows a number / name / adjective: must be in frame on its word
//     metal      [mesh, ...]                  hero metal parts (their screen boxes are probed)
//     payoff     frame of the biggest event (last 75 frames)
//     direction  optional { events: [{ id, subject, from, to }] } in inclusive scene frames (kit/direction.js)
//                Optional event fields: peak/contact frames, sound ({at, name, seconds, syncOffset} or legacy boolean), effect (intentional
//                lighting change), target (required Object3D name), chars (character count for a label),
//                track (id in direction.tracks [{id, keys}]).
//                Optional silences: [{from, to, recovery}] in frames, with recovery starting at to.
//     lines      [{ who: 'boss', from, to, text }]   a character's line voiced by the narrator, frames [from, to): the speaker (createCharacter({ name })) must have a
//                say() over it (lip sync, character.js) - if not: console.warn LINE-NO-SAY, `--probe` exits 1. Everyone else is hush()ed for those frames.
// It sets window.renderAt(t) (a pure function of t - no clocks, no deltas), window.FRAMES, window.FPS, window.GPU,
// window.CAPTIONS and finally window.READY = true, which kit/render.mjs waits for. Also window.renderMs(t) (GPU ms per frame) and, lit, window.lit.
import * as THREE from 'three';
import { logoPlanes } from './brand.js';
import { captions as makeCaptions, captionsFromWords, editCaptions, frameOf } from './captions.js';
import { lintCamera } from './camera.js';
import { directionMeta } from './direction.js';
import { S } from './scale.js';
import { TW, warp, unwarp } from './timewarp.js';

// frame size: 1080x1920 (9:16) unless the page sets globalThis.FRAME = { W, H } before loading the kit (16:9 = 1920x1080)
export const W = globalThis.FRAME?.W ?? 1080, H = globalThis.FRAME?.H ?? 1920;
export async function createStage(plan) {
  // the user turned captions on for a scene built without them: make them from the voice's word timing (scene/words.js)
  if (!plan.captions?.length && globalThis.CAPTION_STYLE?.on) {
    try { const { WORDS } = await import(new URL('./words.js', location.href).href); if (WORDS?.length) plan.captions = captionsFromWords(WORDS); }   // on the plan itself: build() may still add plan.render to it
    catch (e) { console.warn('captions: no word timing', e); }
  }
  if (plan.captions?.length && globalThis.CAPTION_EDITS) plan.captions = editCaptions(plan.captions, globalThis.CAPTION_EDITS, plan.frames);
  const fps = plan.fps ?? 30;
  if (!(plan.frames >= 1)) throw new Error('shot plan needs frames');
  const mk = (id) => { let c = document.getElementById(id); if (!c) { c = document.createElement('canvas'); c.id = id; document.body.appendChild(c); } c.width = W * S; c.height = H * S; c.style.cssText = `position:absolute;left:0;top:0;width:${W * S}px;height:${H * S}px`; return c; };
  document.body.style.cssText = 'margin:0;background:#000;overflow:hidden';
  const glc = mk('gl'), overlay = mk('overlay'), octx = overlay.getContext('2d');
  const world = plan.world ?? 'lit'; if (world !== 'lit' && world !== 'painted') throw new Error(`plan.world "${world}" (have: lit, painted)`);
  // lit.js is loaded only when used: it imports three/addons, which the import map of a legacy (painted) scene does not have
  const lit = world === 'lit' ? (await import('./lit.js')).createLitWorld({ canvas: glc, look: plan.look, shadow: plan.shadow, samples: plan.samples }) : null;
  const renderer = lit?.renderer ?? new THREE.WebGLRenderer({ canvas: glc, antialias: true, alpha: false, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1); renderer.setSize(W * S, H * S, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping;   // authored hex colours reach the frame unchanged
  const gl = renderer.getContext(), dbg = gl.getExtension('WEBGL_debug_renderer_info');
  window.GPU = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);
  const scene = lit?.root ?? new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, W / H, 0.1, lit ? 2000 : 5000);
  camera.rotation.order = 'YXZ';
  glc.addEventListener('webglcontextlost', () => console.error('WebGL context lost'));          // render.mjs then reloads the page and carries on from that frame
  const sets = plan.sets ?? {}, ctx = { THREE, scene, camera, renderer, overlay, W, H, fps, frames: plan.frames, sets, lit };
  // lit: one look per set = the look that is active when the set is finished ('' = everything outside ctx.set())
  const looks = {}, snap = () => JSON.parse(JSON.stringify(lit.look)), look0 = lit && snap(); let building = '';
  ctx.set = (name) => { if (!lit) throw new Error('ctx.set() is for the lit world (painted: ctx.sets.name = group)'); if (sets[name]) throw new Error(`set "${name}" exists already`);
    looks[building] = snap(); building = name; const g = sets[name] = new THREE.Group(); g.name = name; scene.add(g); lit.beginSet(g); lit.setLook(look0); return g; };
  const mods = ((await plan.build(ctx)) ?? []).filter(Boolean);
  if (lit) { looks[building] = snap(); lit.beginSet(null);
    scene.traverse((o) => { for (const m of [o.material].flat()) if (m?.userData.flat) lit.flatMaterial(m); }); }   // fx.js sprites / particles: raw sRGB -> the linear lit target
  for (const g of Object.values(sets)) if (!g.parent) scene.add(g);
  if (globalThis.BRAND_LOGO) mods.push(logoPlanes(scene, globalThis.BRAND_LOGO, THREE.SRGBColorSpace));
  // Reserve META.direction for validated plan events, including when a custom camera supplies metadata.
  const { direction: ignored, ...cm } = plan.camera.meta?.(plan.frames) ?? {}, caps = plan.captions ?? [];
  for (const s of cm.sets ?? []) if (s.set != null && !sets[s.set]) throw new Error(`camera names set "${s.set}" but plan.sets has only: ${Object.keys(sets).join(', ') || '(none)'}`);
  // a dissolve starts on a sentence or clause start, +-6 frames (measured: 9 of 10)
  const starts = caps.filter((c, i) => !i || /[.,!?;:]$/.test(caps[i - 1].text)).map((c) => c.from);
  for (const d of cm.dissolves ?? []) { d.offset = starts.length ? starts.map((f) => d.from - f).sort((a, b) => Math.abs(a) - Math.abs(b))[0] : null;
    if (Math.abs(d.offset) > 6) console.warn(`dissolve at frame ${d.from} starts ${d.offset} frames from the nearest sentence / clause start (aim for +-6)`); }
  const cast = mods.filter((m) => m.probe).length, named = (m) => m.name || m.uuid;
  if (plan.frames > 1350 && cast < 3) console.warn(`cast of ${cast}: a 45 s+ video needs at least 3 distinct characters`);
  for (const e of plan.explain ?? []) if (!lit && !(e.to - e.from >= 45)) console.warn(`explain span "${e.word}" lasts ${e.to - e.from} frames (the colour stays for the sentence: 45+)`);
  // a narrator-voiced character line: its speaker's mouth moves (say), every other mouth is shut (hush)
  const lines = (plan.lines ?? []).map((l) => { const said = Math.max(0, ...mods.filter((m) => m.says && m.name === l.who).flatMap((m) => m.says.map((s) => Math.min(s.to, l.to) - Math.max(s.from, l.from)))) / (l.to - l.from);
    for (const m of mods) if (m.hush && m.name !== l.who) m.hush(l.from, l.to);
    if (said < 0.8) console.warn(`LINE-NO-SAY f${l.from}-${l.to}: "${l.text ?? ''}" is ${l.who}'s line but ${said > 0 ? 'only ' + Math.round(said * 100) + ' % of it has' : 'no character named "' + l.who + '" has'} a say() - ch.say({ from, to, track: MOUTH, mood }) (character.js; createCharacter({ name: '${l.who}' }))`);
    return { who: l.who, from: l.from, to: l.to, text: l.text ?? '', said: +said.toFixed(2) }; });
  window.SOLID_ALLOW = plan.solidAllow ?? [];
  const metadata = directionMeta(plan.direction, plan.frames);
  const cinema = globalThis.CINEMATIC_EXPORT === true && metadata.direction
    ? (await import('./cinema.js')).createCinema(ctx, metadata.direction.events) : null;
  window.META = { ...cm, cast, lines, payoff: plan.payoff ?? null, explain: (plan.explain ?? []).map((e) => ({ ...e, mesh: e.mesh && named(e.mesh) })),
    world, emphasis: mods.flatMap((m) => m.emphasis ?? []), ...metadata };
  // dissolve: the old shot is rendered to the canvas, copied into a texture, and laid over the new shot with alpha 1 - mix.
  // Same pipeline for both (MSAA, raw sRGB), so the mix is linear in the encoded pixel values, like a video dissolve.
  const tex = new THREE.FramebufferTexture(W * S, H * S), mixCam = new THREE.Camera();
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, uniforms: { t: { value: tex }, a: { value: 0 } },
    vertexShader: 'varying vec2 v; void main() { v = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }', fragmentShader: 'uniform sampler2D t; uniform float a; varying vec2 v; void main() { gl_FragColor = vec4(texture2D(t, v).rgb, a); }' }));
  quad.frustumCulled = false;
  const blend = (texture, opacity) => {
    quad.material.uniforms.t.value = texture;
    quad.material.uniforms.a.value = opacity;
    renderer.autoClear = false; renderer.render(quad, mixCam); renderer.autoClear = true;
  };
  if (plan.captions?.length) mods.push(await makeCaptions(plan.captions, overlay));
  if (plan.lint !== false) { const bad = lintCamera((f) => plan.camera.at(f), plan.frames); if (bad.length) throw new Error('camera lint failed (no jumps: a change of place is camera.dissolve(); holds up to 48 frames):\n  ' + bad.slice(0, 12).join('\n  ')); }
  window.FRAMES = plan.frames; window.FPS = fps; window.CAPTIONS = plan.captions ?? [];
  const pass = (t, frame, c, set) => {
    camera.position.set(c.pos[0], c.pos[1], c.pos[2]); camera.rotation.set(c.pitch, c.yaw, c.roll ?? 0, 'YXZ');
    camera.fov = c.fov; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true);
    for (const [name, g] of Object.entries(sets)) g.visible = set == null || name === set;
    octx.setTransform(S, 0, 0, S, 0, 0); octx.clearRect(0, 0, W, H);   // the overlay is drawn in 1080x1920 coordinates
    if (lit) lit.setLook(looks[set] ?? looks['']);                                // before the modules: a lit.arc() module then ramps from it
    for (const m of mods) m.update(t, frame, camera, set);
    if (lit && c.flash > 0) lit.setLook({ grade: { exposure: lit.look.grade.exposure * (1 + 0.45 * c.flash) } });   // camera.flash(): brighter light for 1-2 frames, no veil
    if (lit) lit.update(t, frame, camera);
    cinema?.prepare(frame);
    // plan.render(renderer, scene, camera): a style's own final pass (e.g. tilt-shift); it must draw to the canvas
    if (lit) lit.render(camera); else if (plan.render) plan.render(renderer, scene, camera); else renderer.render(scene, camera);
    cinema?.apply();
  };
  window.renderAt = (t) => {
    const frame = t * fps, c = plan.camera.at(frame);
    if (c.blend) {
      pass(t, frame, c.blend, c.blend.set); renderer.copyFramebufferToTexture(tex);
      pass(t, frame, c, c.set);
      blend(tex, 1 - c.blend.mix);
    } else pass(t, frame, c, c.set);
    if (c.wash > 0) { octx.globalCompositeOperation = 'destination-over'; octx.fillStyle = `rgba(255, 253, 248, ${c.wash})`; octx.fillRect(0, 0, W, H); octx.globalCompositeOperation = 'source-over'; }   // under the captions
  };
  if (TW) {   // the voice runs at its own pace (kit/timewarp.js): t is voice time, the scene draws its own time for it
    const drawAt = window.renderAt; window.renderAt = (t) => drawAt(warp(TW, t));
    window.FRAMES = Math.ceil(unwarp(TW, plan.frames / fps) * fps);
  }
  if (cinema) {
    const sample = new THREE.FramebufferTexture(W * S, H * S);
    window.renderAt = cinema.shutter(window.renderAt, () => renderer.copyFramebufferToTexture(sample), () => blend(sample, 0.4), window.FRAMES);
  }
  // staging probe (node kit/render.mjs <scene> --probe): where things land on the 1080x1920 frame, without rendering stills.
  // -> { camera: { pos, yaw, pitch, fov } (degrees), points: [{ x, y, depth }], characters: [{ head: { x, y, px }, feet: { x, y }, visible }],
  //      metal: [{ mesh, box: [x0, y0, x1, y1] | null }] }; depth < 0 = behind the camera
  // BODY-IN-PROP (render.mjs --probe): does a flat figure's body, legs or head pass THROUGH set geometry (a desk, a chair, a table, a counter, a podium)?
  // The figure is a card in the plane plane(frame, camera) gives; its body = a rectangle from 8 cm over the feet to the chin (+-0.3 head x torso wide around the hip), its head
  // a square of 0.84 head diameters. A grid of points on those rectangles is tested against every solid mesh of the figure's own set: a point is INSIDE a mesh when a ray from it
  // toward the camera AND one away from it both hit the mesh (both faces counted), within 1.5 m. Contact is allowed: the feet (the bottom 8 cm), a seat under a seated figure's
  // hip (the body test starts 6 cm above the hip when the hip is lowered), hands (not tested), carried props (an ancestor with userData.grip), and meshes with userData.noSolid
  // (walls, floors and glass are never inside the card: they do not straddle it). Returns [{ mesh, share }] = the meshes the card passes through, share = part of its test points.
  const ray = new THREE.Raycaster(), solidCache = new Map(), V = (a) => new THREE.Vector3(...a);
  const solidsOf = (root) => { if (solidCache.has(root)) return solidCache.get(root); const list = [];
    for (const c of mods) if (c.probe && c.object) c.object.traverse((o) => { o.userData.isCharacter = true; });   // the figures themselves (cards, shadows, contact discs)
    root.traverse((o) => { if (!o.isMesh || o.isInstancedMesh || o.userData.noSolid || o.userData.isCharacter) return; const mats = [o.material].flat();
      if (mats.some((m) => !m || (m.transparent && m.opacity < 0.9) || m.depthWrite === false || m.isShaderMaterial && !m.lights)) return;
      for (let q = o; q; q = q.parent) { if (q.userData?.grip || q.userData?.noSolid || q.userData?.isCharacter) return; if (q === root) break; }
      list.push(o); });
    solidCache.set(root, list); return list; };
  const bodyInProp = (m, frame) => { if (!m.plane) return [];
    let root = m.object; while (root.parent && root.parent !== scene) root = root.parent; let shown = m.stateAt(frame).visible; for (let o = m.object; o && shown; o = o.parent) shown = o.visible; if (!shown) return [];
    const P = m.plane(frame, camera), S = P.S, pose = S.pose, k = P.k, hip = pose.hip, q = m.probe(frame), tor = m.look?.torso ?? 1, seated = hip[1] > -1.05;
    const pts = [], bodyBot = seated ? -hip[1] * k + 0.06 : 0.08, bodyTop = q.up - q.size * 0.5, cx = hip[0] * k * P.flip, hw = 0.3 * tor * k;
    for (let i = 0; i <= 4; i++) for (let j = 0; j <= 8; j++) if (bodyTop > bodyBot) pts.push([cx - hw + 2 * hw * i / 4, bodyBot + (bodyTop - bodyBot) * j / 8]);
    for (let i = 0; i <= 3; i++) for (let j = 0; j <= 3; j++) pts.push([q.side - 0.42 * q.size + 0.84 * q.size * i / 3, q.up - 0.42 * q.size + 0.84 * q.size * j / 3]);
    const world = pts.map(([u, v]) => P.o.clone().addScaledVector(P.right, u).addScaledVector(P.up, v)), n = P.normal, hits = [];
    const box = new THREE.Box3(), corners = [...Array(8)].map(() => new THREE.Vector3());
    for (const mesh of solidsOf(root)) { let on = true; for (let o = mesh; o && on; o = o.parent) on = o.visible; if (!on) continue;
      box.setFromObject(mesh); if (box.isEmpty()) continue; let lo = Infinity, hi = -Infinity;
      corners.forEach((c, i) => { c.set(i & 1 ? box.max.x : box.min.x, i & 2 ? box.max.y : box.min.y, i & 4 ? box.max.z : box.min.z); const d = c.clone().sub(P.o).dot(n); lo = Math.min(lo, d); hi = Math.max(hi, d); });
      if (!(lo < -0.02 && hi > 0.02)) continue;                                                // the mesh does not straddle the card: in front of it or behind it
      const exp = box.clone().expandByScalar(0.01); let inside = 0;
      const mats = [mesh.material].flat(), sides = mats.map((mm) => mm.side); mats.forEach((mm) => { mm.side = THREE.DoubleSide; });
      for (const w of world) { if (!exp.containsPoint(w)) continue; ray.set(w, n); ray.far = 1.5; const a = ray.intersectObject(mesh, false).length; if (!a) continue; ray.set(w, n.clone().negate()); if (ray.intersectObject(mesh, false).length) inside++; }
      mats.forEach((mm, i) => { mm.side = sides[i]; });
      if (inside < 2) continue; let nm = mesh.name, o = mesh.parent; while (!nm && o && o !== root) { nm = o.name; o = o.parent; } o = nm === mesh.name ? mesh.parent : o?.parent;
        while (o && o !== root && !o.name) o = o.parent;
        hits.push({ mesh: (nm || 'unnamed mesh') + (o && o !== root && o.name ? ' in ' + o.name : ''), share: +(inside / world.length).toFixed(2) }); }
    return hits; };
  // METAL-PLAIN / METAL-SHARP (render.mjs --probe, WARN): every visible mesh with a shiny.metal material (material.userData.metal = its preset) covering >= 0.5 % of the frame.
  // plain = 'iron' / 'steel' (or their R2) on a hero part; sharp = a craft preset ('machined' | 'cast' | 'cable' | 'bolt') on an unbevelled BoxGeometry or an ExtrudeGeometry without bevel.
  // shortcut: area = the screen rectangle of the mesh's own bounding box (no occlusion, rotated thin parts overestimate); a GPU pixel count if it flags too much.
  const PLAIN = /^(iron|steel)(R2)?$/, CRAFT = /^(machined|turned|cast|cable|bolt)$/, lb = new THREE.Box3(), lv = new THREE.Vector3();
  const metalLint = () => { const out = [];
    scene.traverse((o) => { if (!o.isMesh || !o.geometry) return; const kind = [o.material].flat().map((m) => m?.userData?.metal).find(Boolean); if (!kind) return;
      const g = o.geometry, sharp = g.type === 'BoxGeometry' || (g.type === 'ExtrudeGeometry' && [g.parameters?.options].flat().some((op) => op && op.bevelEnabled === false));
      const what = PLAIN.test(kind) ? 'METAL-PLAIN' : CRAFT.test(kind) && sharp ? 'METAL-SHARP' : null; if (!what) return;
      let on = true, set = ''; for (let q = o; q && on; q = q.parent) { on = q.visible; if (q.parent === scene) set = q.name; } if (!on) return;
      if (o.isInstancedMesh) lb.setFromObject(o); else { if (!g.boundingBox) g.computeBoundingBox(); lb.copy(g.boundingBox); }
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (let i = 0; i < 8; i++) { lv.set(i & 1 ? lb.max.x : lb.min.x, i & 2 ? lb.max.y : lb.min.y, i & 4 ? lb.max.z : lb.min.z); if (!o.isInstancedMesh) lv.applyMatrix4(o.matrixWorld);
        if (lv.clone().applyMatrix4(camera.matrixWorldInverse).z >= -camera.near) continue; lv.project(camera); x0 = Math.min(x0, lv.x); x1 = Math.max(x1, lv.x); y0 = Math.min(y0, lv.y); y1 = Math.max(y1, lv.y); }
      const area = Math.max(0, Math.min(1, x1) - Math.max(-1, x0)) * Math.max(0, Math.min(1, y1) - Math.max(-1, y0)) / 4; if (area < 0.005) return;
      let n = o; while (n && !n.name && n.parent !== scene) n = n.parent;
      out.push({ what, kind, mesh: (n?.name && n.parent !== scene ? n.name : o.name) || `unnamed ${g.type}`, set, area: +(area * 100).toFixed(1) }); });
    return out; };
  window.probe = (frame, points = []) => {
    window.renderAt(frame / fps);
    const px = (p) => { const v = new THREE.Vector3(...p), depth = -v.clone().applyMatrix4(camera.matrixWorldInverse).z; v.project(camera); return { x: Math.round((v.x + 1) / 2 * W), y: Math.round((1 - v.y) / 2 * H), depth: +depth.toFixed(2) }; };
    const c = plan.camera.at(frame), deg = (r) => +(r * 180 / Math.PI).toFixed(1);
    return { frame, camera: { pos: c.pos.map((v) => +v.toFixed(3)), yaw: deg(c.yaw), pitch: deg(c.pitch), fov: +c.fov.toFixed(1) }, points: points.map(px),
      metalLint: metalLint(), metal: (plan.metal ?? []).map((m) => { const b = new THREE.Box3().setFromObject(m), q = [0, 1, 2, 3, 4, 5, 6, 7].map((i) => px([i & 1 ? b.max.x : b.min.x, i & 2 ? b.max.y : b.min.y, i & 4 ? b.max.z : b.min.z]));
        let on = !q.some((p) => p.depth <= 0); for (let o = m; o && on; o = o.parent) on = o.visible;
        const box = [Math.max(0, Math.min(...q.map((p) => p.x))), Math.max(0, Math.min(...q.map((p) => p.y))), Math.min(W, Math.max(...q.map((p) => p.x))), Math.min(H, Math.max(...q.map((p) => p.y)))];
        return { mesh: named(m), box: on && box[2] > box[0] && box[3] > box[1] ? box : null }; }),
      characters: mods.filter((m) => m.probe).map((m) => { const q = m.probe(frame), ry = Math.atan2(camera.position.x - q.feet[0], camera.position.z - q.feet[2]);
        const hc = [q.feet[0] + Math.cos(ry) * q.side, q.feet[1] + q.up, q.feet[2] - Math.sin(ry) * q.side], h = px(hc), top = px([hc[0], hc[1] + q.size / 2, hc[2]]);
        let on = q.visible; for (let o = m.object; o && on; o = o.parent) on = o.visible;        // a character of a set that is not on screen counts as hidden
        return { visible: on, head: { x: h.x, y: h.y, px: Math.round(2 * Math.hypot(top.x - h.x, top.y - h.y)), depth: h.depth }, feet: px(q.feet), short: +(m.reach?.short ?? 0).toFixed(3), expr: m.stateAt ? m.stateAt(frame).expr.slice(0, 3).join('/') : '', name: m.name ?? '', inside: bodyInProp(m, frame), shadow: on && m.shadowGap ? m.shadowGap(frame) : null }; }) };   // short: metres a pinned hand (carry / pin) cannot reach
  };
  // SHADOW-DETACHED selftest: on the first figure with a measured shadow at `frame`, a shadow slid 0.3 m off the feet and one drawing a stale texture must both be caught
  window.shadowSelftest = (frame) => { window.renderAt(frame / fps); const m = mods.find((c) => c.shadowGap?.(frame)); if (!m) return null; const ok = m.shadowGap(frame), ms = m.shadowMeshes;
    for (const s of ms) { s.position.x += 0.3; if (!s.matrixAutoUpdate) s.matrix.elements[12] += 0.3; } const slid = m.shadowGap(frame); for (const s of ms) { s.position.x -= 0.3; if (!s.matrixAutoUpdate) s.matrix.elements[12] -= 0.3; }
    const mp = ms[0].material.map; ms[0].material.map = null; const stale = m.shadowGap(frame); ms[0].material.map = mp;
    return { who: m.name ?? '', ok, slid, stale }; };
  // every plan.explainers entry on the first frame of the caption that holds its word
  window.explainers = () => (plan.explainers ?? []).map((e) => { const frame = frameOf(caps, e.word, e.nth ?? 0); return { word: e.word, frame, point: e.point, ...window.probe(frame, [e.point]).points[0] }; });
  window.renderMs = (t, n = 5) => { const px = new Uint8Array(4), t0 = performance.now(); for (let i = 0; i < n; i++) { window.renderAt(t); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); } return (performance.now() - t0) / n; };   // readPixels = wait for the GPU
  // window.blocked(t): how much of the view is covered by something right in front of the lens (a wall the camera sits
  // behind, a car roof pillar across the picture). A 7x7 grid of rays from the camera; share of rays that hit a solid
  // mesh closer than `near` metres. The app's scene check reports shots where this is large.
  const ray2 = new THREE.Raycaster(), ndc = new THREE.Vector2();
  window.blocked = (t, near = 0.6) => {
    window.renderAt(t); let hit = 0, n = 0;
    const solids = []; scene.traverse((o) => { if (!o.isMesh || !o.visible || o.userData.noSolid) return; let on = true; for (let q = o; q && on; q = q.parent) on = q.visible; if (!on) return;
      const m = [o.material].flat()[0]; if (m && m.transparent && m.opacity < 0.5) return; solids.push(o); });
    for (let i = 0; i < 7; i++) for (let j = 0; j < 7; j++) {
      ndc.set(-0.9 + (1.8 * i) / 6, -0.9 + (1.8 * j) / 6); ray2.setFromCamera(ndc, camera); ray2.far = near; n++;
      if (ray2.intersectObjects(solids, false).length) hit++;
    }
    return +(hit / n).toFixed(2);
  };
  if (lit) window.lit = lit;
  if (window.META.direction && new URLSearchParams(location.search).has('review')) {
    const { createReview } = await import('./review.js');
    window.__review = createReview(ctx, window.META, caps);
  }
  window.renderAt(0);
  window.READY = true;
  return ctx;
}
