<script setup lang="ts">
// A scene of samples/ running in the visitor's browser. It is driven with the same messages the editor uses (kit/edit.js).
import { withBase } from "vitepress";
import { onBeforeUnmount, onMounted, ref } from "vue";

const props = defineProps<{
  id: string;
  title: string;
  wide?: boolean;
  mb?: number;
  crop?: boolean;
  start?: number;
  cover?: string;
  auto?: boolean;
}>();
const box = ref<HTMLElement>(),
  frame = ref<HTMLIFrameElement>();
const on = ref(false),
  ready = ref(false),
  failed = ref(false),
  playing = ref(false),
  turned = ref(false),
  t = ref(props.start ?? 0),
  length = ref(0);
let raf = 0,
  last = 0,
  watcher: IntersectionObserver | undefined;

const send = (message: object) => frame.value?.contentWindow?.postMessage({ __editor: true, ...message }, "*");
const clock = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, "0")}`;

function tick(now: number) {
  t.value = (t.value + Math.min(0.1, (now - last) / 1000)) % length.value;
  last = now;
  send({ op: "seek", t: t.value });
  raf = requestAnimationFrame(tick);
}
function play(yes: boolean) {
  cancelAnimationFrame(raf);
  playing.value = yes;
  if (!yes) return;
  last = performance.now();
  raf = requestAnimationFrame(tick);
}
function seek(event: Event) {
  t.value = Number((event.target as HTMLInputElement).value);
  send({ op: "seek", t: t.value });
}
function resetCamera() {
  turned.value = false;
  send({ op: "mode", mode: "view" });
}
function heard(event: MessageEvent) {
  if (!frame.value || event.source !== frame.value.contentWindow || !event.data?.__scene) return;
  if (event.data.event === "error") failed.value = true;
  if (event.data.event !== "ready") return;
  length.value = event.data.frames / 30;
  ready.value = true;
  // the first drag frees the camera; the wheel and a vertical swipe always scroll the page
  const scene = frame.value.contentWindow as Window & { __edit: { mode: string } };
  scene.document.body.style.touchAction = "pan-y";
  const free = () => {
    scene.__edit.mode = "camera";
    turned.value = true;
  };
  scene.addEventListener("pointerdown", free, { capture: true });
  scene.addEventListener("wheel", (event) => event.stopImmediatePropagation(), { capture: true });
  play(true);
}
onMounted(() => {
  addEventListener("message", heard);
  // a scene off the screen stands still; the first one starts by itself on a computer that can take it
  const calm = matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches;
  watcher = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting && props.auto && !calm) on.value = true;
    if (!entry.isIntersecting && playing.value) play(false);
  });
  watcher.observe(box.value!);
});
onBeforeUnmount(() => {
  removeEventListener("message", heard);
  watcher?.disconnect();
  play(false);
});
</script>

<template>
  <figure ref="box" class="live" :class="{ wide: wide && !crop, crop: wide && crop }">
    <div class="screen">
      <img :src="withBase(cover ?? `/samples/${id}.jpg`)" :alt="title" loading="lazy" />
      <iframe
        v-if="on && !failed"
        ref="frame"
        :title="`${title}, live scene`"
        :src="withBase(`/live/${id}/scene/index.html`)"
        :class="{ ready }"
      />
      <button v-if="!on" class="start" @click="on = true">
        ▶ Run this scene{{ mb && mb > 10 ? ` · ${mb} MB` : "" }}
      </button>
      <p v-else-if="failed" class="note">This scene needs a browser with WebGL 2.</p>
      <p v-else-if="!ready" class="note">Building the scene…</p>
      <p v-else-if="!turned" class="note hint">Drag to turn the camera</p>
    </div>
    <figcaption v-if="ready">
      <button :aria-label="playing ? 'Pause' : 'Play'" @click="play(!playing)">{{ playing ? "❚❚" : "▶" }}</button>
      <input type="range" min="0" :max="length - 1 / 30" step="any" :value="t" aria-label="Position" @input="seek" />
      <span>{{ clock(t) }} / {{ clock(length) }}</span>
      <button :disabled="!turned" @click="resetCamera">Reset camera</button>
    </figcaption>
  </figure>
</template>

<style scoped>
.live {
  margin: 0;
  width: 100%;
}
.screen {
  position: relative;
  aspect-ratio: 9 / 16;
  overflow: hidden;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
  background: #000;
}
.wide .screen {
  aspect-ratio: 16 / 9;
}
img,
iframe {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  border: 0;
  object-fit: cover;
}
/* a wide scene in a vertical card: just right of its middle, where the people stand */
.crop iframe {
  left: 50%;
  width: calc(100% * 256 / 81);
  transform: translateX(-57%);
}
iframe {
  opacity: 0;
  transition: opacity 0.4s;
}
iframe.ready {
  opacity: 1;
  cursor: grab;
}
.start,
.note {
  position: absolute;
  left: 50%;
  bottom: 18px;
  transform: translateX(-50%);
  margin: 0;
  padding: 8px 16px;
  border-radius: 999px;
  background: rgb(0 0 0 / 0.72);
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  line-height: 20px;
  white-space: nowrap;
}
.start:hover {
  background: var(--brand);
  color: #1a0710;
}
.hint {
  pointer-events: none;
}
figcaption {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 10px 2px 0;
  font-size: 13px;
  color: var(--vp-c-text-2);
  font-variant-numeric: tabular-nums;
}
figcaption input {
  flex: 1;
  min-width: 40px;
  accent-color: var(--vp-c-brand-1);
}
figcaption button {
  min-width: 28px;
  height: 28px;
  font-weight: 600;
  color: var(--vp-c-text-1);
}
figcaption button:disabled {
  opacity: 0.4;
}
</style>
