<script setup lang="ts">
import { withBase } from "vitepress";
import { nextTick, ref } from "vue";
import samples from "../../samples.json";
import LiveScene from "./LiveScene.vue";

const open = ref<(typeof samples)[number]>();
const dialog = ref<HTMLDialogElement>();
async function show(sample: (typeof samples)[number]) {
  open.value = sample;
  await nextTick();
  dialog.value?.showModal();
}
</script>

<template>
  <div class="gallery">
    <button v-for="s in samples" :key="s.id" @click="show(s)">
      <img :src="withBase(`/samples/${s.id}.jpg`)" alt="" loading="lazy" />
      <strong>{{ s.style }}</strong>
      <span>{{ s.title }}</span>
    </button>
  </div>
  <dialog ref="dialog" @close="open = undefined" @click.self="dialog?.close()">
    <div v-if="open" :class="{ wide: open.wide }">
      <header>
        <p>
          <strong>{{ open.style }}</strong><br />{{ open.title }}
        </p>
        <button aria-label="Close" @click="dialog?.close()">✕</button>
      </header>
      <LiveScene :id="open.id" :key="open.id" :title="open.title" :wide="open.wide" :mb="open.mb" />
    </div>
  </dialog>
</template>

<style scoped>
.gallery {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(170px, 1fr));
  gap: 18px;
  margin: 24px 0;
}
.gallery button {
  display: flex;
  flex-direction: column;
  text-align: left;
  font-size: 13px;
  line-height: 1.4;
  color: var(--vp-c-text-2);
}
.gallery img {
  width: 100%;
  aspect-ratio: 4 / 5;
  object-fit: cover;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  transition: transform 0.2s;
}
.gallery button:hover img {
  transform: translateY(-3px);
}
.gallery strong {
  margin-top: 8px;
  font-size: 14px;
  color: var(--vp-c-text-1);
}
dialog {
  margin: auto;
  max-width: 94vw;
  max-height: 96vh;
  padding: 18px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 16px;
  background: var(--vp-c-bg);
  color: var(--vp-c-text-1);
}
dialog::backdrop {
  background: rgb(0 0 0 / 0.7);
}
dialog > div {
  width: min(82vw, calc((96vh - 190px) * 9 / 16));
}
dialog > div.wide {
  width: min(88vw, calc((96vh - 190px) * 16 / 9));
}
dialog header {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  margin-bottom: 12px;
  font-size: 14px;
}
dialog p {
  margin: 0;
}
dialog header button {
  width: 32px;
  height: 32px;
}
</style>
