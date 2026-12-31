export function player(audio: boolean) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Animation player</title>
<link rel="icon" href="data:,">
<style>
  body { margin:0; height:100dvh; display:grid; grid-template-rows:1fr auto; background:#101217; color:#fff; font:16px system-ui }
  iframe { border:0; width:100%; height:100%; min-height:0 }
  footer { display:flex; align-items:center; gap:1em; padding:1em; font-variant-numeric:tabular-nums }
  input { flex:1; min-width:0; accent-color:#81dfc5 }
  button { background:#81dfc5; border:0; padding:.6em; width:5em; border-radius:.5em; cursor:pointer; font:inherit }
</style>
</head>
<body>
<iframe title="Animation"></iframe>
<footer>
  <button disabled>Play</button>
  <input type="range" aria-label="Playback position" min="0" step="any" value="0" disabled>
  <output>Loading…</output>
</footer>
<script>
const scene = document.querySelector('iframe'), toggle = document.querySelector('button');
const bar = document.querySelector('input'), statusText = document.querySelector('output');
const audio = ${audio ? "new Audio()" : "null"};
let playing = false, duration, start, frame;
function time(t) { return Math.floor(t/60) + ':' + String(Math.floor(t%60)).padStart(2, '0'); }
function draw(t) {
  bar.value = t;
  statusText.textContent = time(t) + ' / ' + time(duration);
  scene.contentWindow.__edit.seek(Math.min(t, duration - 1/30));
}
function pause() {
  playing = false;
  cancelAnimationFrame(frame);
  audio?.pause();
  toggle.textContent = 'Play';
}
function tick() {
  if (!playing) return;
  const t = audio ? audio.currentTime : (performance.now() - start)/1000;
  if (audio?.ended || t >= duration) { pause(); draw(duration); return; }
  draw(t);
  frame = requestAnimationFrame(tick);
}
function seek(t) {
  if (audio) audio.currentTime = t;
  start = performance.now() - 1000*t;
  draw(t);
}
bar.oninput = () => seek(+bar.value);
toggle.onclick = async () => {
  if (playing) return pause();
  seek(+bar.value >= duration ? 0 : +bar.value);
  playing = true;
  toggle.textContent = 'Pause';
  try { await audio?.play(); tick(); }
  catch { pause(); statusText.textContent = 'Cannot play mix.wav'; }
};
scene.onload = async () => {
  try {
    const w = scene.contentWindow;
    // The module can still be awaiting fonts or scene assets after iframe load.
    const deadline = performance.now() + 120000;
    while (!w.READY) {
      if (w.SCENE_ERROR || performance.now() > deadline) throw new Error(w.SCENE_ERROR || 'Scene timed out');
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    const project = await fetch('../source/project.json').then(r => r.json());
    w.__edit.shots = project.shots;
    // the whole file first: a plain local server cannot jump inside a sound
    if (audio) audio.src = URL.createObjectURL(await fetch('./mix.wav').then(r => r.blob()));
    duration = w.FRAMES / 30;
    bar.max = duration;
    draw(0);
    toggle.disabled = bar.disabled = false;
  } catch (error) {
    console.error(error);
    statusText.textContent = 'Scene unavailable. Serve the unzipped folder over HTTP.';
  }
};
scene.src = '../source/scene/index.html';
</script>
</body></html>
`;
}

export function guide(width: number, height: number, frames: number, geo: boolean) {
  return `# Your editable animation

This cut is ${width} × ${height} at 30 frames per second, ${(frames / 30).toFixed(2)} seconds long.

## Watch it

Unzip the whole folder. Keep **player**, **source** and **layers** together.
Open a terminal in the folder containing this README. Run
\`python3 -m http.server 8000 --bind 127.0.0.1\` (on Windows use \`py -3\` in place of \`python3\`).
Visit http://127.0.0.1:8000/player/ in a recent browser with WebGL enabled.
Press Play or drag the slider. Press Ctrl+C in the terminal to stop the server.
Opening the HTML by double-clicking can block JavaScript modules. All playback files are local.

## Edit the animation

**source** contains the live animation. Open scene/shotplan.js in a text editor and follow its imports to the other scene files.
The scene loads through scene/index.html. Save a change and hard-refresh the player to preview it.

- **Text** — Search the scene files for a label and edit the quoted words. For speech captions, edit the word strings in scene/words.js. Some cues find words by name, so update matching cue names too. The script and narration files, when present, are writing references.
- **Colours** — Search for a colour like 0x6fa8dc or #6fa8dc and change the six digits. Look in the imported style module for shared colours. Caption appearance is set by CAPTION_STYLE in scene/index.html.
- **Timing** — 30 frames make one second. Change keyframe numbers in the shot plan or camera holds in project.json (shots). Word times are in seconds. words.json follows the recorded voice. If TIMEWARP is set in scene/index.html it maps voice seconds to the original scene seconds. captions.json lists the scene caption frames before that mapping.
- **Voice** — Record to the same cues and replace the voice track in your editor. For a different pace adjust the word times and scene cues too. Original audio inputs are in source/audio when present. The mix in project.json records the gains and cue times. To hear a new mix in the player, export a stereo WAV starting at zero to player/mix.wav. For a previously silent animation change the audio constant in player/index.html to new Audio().

## Rebuild the edit

**layers** holds rendered files. In Premiere Pro, DaVinci Resolve or CapCut, create a ${width} × ${height} timeline at 30 fps.
Place video_clean.mp4 at zero. It is silent and has no speech captions. Artwork and labels drawn by the scene remain in the picture.
Put each available WAV (voice, music, sfx) on its own audio track at zero. Keep the leading silence. Start at unity gain because levels, fades and ducking are already applied. Use a master limiter to control peaks.
Import captions.srt as subtitles at zero and style the text. In CapCut use the local captions import. The PNG stills are full-size thumbnail options.
Use the player's mix.wav as a listening reference only, or mute the separate tracks when using it.
Editing the live source does not update the rendered files automatically.

## Licences

The project-specific scene code is yours to edit. The included kit and style code is provided under GNU AGPL-3.0 (source/AGPL.txt).
Three.js and its addons use the MIT licence (source/three/LICENSE).${geo ? " World Atlas uses the ISC licence (source/geo/LICENSE) with public-domain Natural Earth data." : ""}
Keep the licence notices with any copies. Music, voices, logos and other supplied assets retain their own usage terms.
`;
}
