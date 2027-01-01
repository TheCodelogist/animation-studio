<script setup lang="ts">
import { withBase } from "vitepress";
import samples from "../../samples.json";
import LiveScene from "./LiveScene.vue";

const picks = ["Block Buddies", "Real People 3D", "Painted Cartoon Hosts", "Cube World"].map((style) =>
  samples.find((s) => s.style === style)!,
);
const steps = [
  {
    title: "Ask a question",
    text: "Type a topic, or paste a script you already have. Choose wide or vertical and how long it should be. The agent looks up the facts and writes the narration.",
    link: ["How scripts are written", "/guide/script"],
    shot: "create",
    alt: "The Create page with a question typed in",
  },
  {
    title: "Check it before anything is made",
    text: "You read the script first and change what you want. Pick one of 32 styles, describe your own look, or upload pictures of what you have in mind. The work on the scenes starts when you say so.",
    link: ["All ways to choose a look", "/guide/looks"],
    shot: "review",
    alt: "The review step with the script, the look and the brief",
  },
  {
    title: "Direct it",
    text: "The scene opens in an editor with a timeline. Move the camera with the mouse. Circle something on the picture and write what should change. The agent edits the scene, and Undo brings the old one back.",
    link: ["Tour of the editor", "/guide/editor"],
    shot: "mark",
    alt: "The editor with a circle drawn on the picture and a note next to it",
  },
  {
    title: "Render",
    text: "Your computer draws every frame and joins them with the sound into an MP4, in 1080p or 4K. You can also take the clean video, the audio tracks, the subtitles and the code.",
    link: ["Formats and files", "/guide/render"],
    shot: "render",
    alt: "The render window with 1080p and 4K",
  },
];
const facts = [
  [
    "Every part can be changed",
    "The scene is code. Change one label, one colour or one sentence and leave the rest as it is.",
  ],
  ["Sharp at any size", "The frames are drawn from geometry. A 4K render has real 4K detail."],
  ["Timed to the words", "The pictures, the captions and the effects follow the timing of each spoken word."],
  ["On your computer", "There is no account and no upload of your videos. The app only answers on your own machine."],
  ["Three agents", "Works with Claude Code, Codex and Antigravity. You can switch for every single message."],
  [
    "Works without a voice too",
    "With an ElevenLabs key you get a narrator. Without one you get captions and sound effects.",
  ],
];
</script>

<template>
  <main class="home">
    <section class="hero">
      <div>
        <h1>Ask a question.<br /><em>Get a 3D animation.</em></h1>
        <p>
          Animation Studio turns a topic into a narrated animation, with the AI agent you already have. It is free, open
          source and runs on your own computer.
        </p>
        <p class="actions">
          <a class="main" :href="withBase('/guide/install')">Install it</a>
          <a :href="withBase('/guide/first-video')">See how a video is made</a>
        </p>
        <small>macOS, Windows and Linux · Claude Code, Codex or Antigravity</small>
      </div>
      <LiveScene
        id="why-we-can-see-the-far-side-of-a-black-h"
        title="Why we can see the far side of a black hole's disc"
        :start="7"
        wide
        auto
      />
    </section>

    <section class="point">
      <h2>That picture is not a video</h2>
      <p>
        It is a 3D scene, and your browser is drawing it right now. Drag it and look from another side. An AI agent
        wrote it as <a href="https://threejs.org">three.js</a> code from a script about black holes. That is the idea
        behind Animation Studio: the agent builds a scene you can still change, and the app films it.
      </p>
    </section>

    <section class="steps">
      <h2>From question to MP4 in four steps</h2>
      <article v-for="(s, i) in steps" :key="s.shot">
        <div>
          <b>{{ i + 1 }}</b>
          <h3>{{ s.title }}</h3>
          <p>{{ s.text }}</p>
          <a :href="withBase(s.link[1])">{{ s.link[0] }} →</a>
        </div>
        <img :src="withBase(`/shots/${s.shot}.jpg`)" :alt="s.alt" loading="lazy" width="2160" height="1350" />
      </article>
      <p class="after">
        A one-minute video takes roughly 25 minutes, and most of that is the agent at work while you do something else.
        <a :href="withBase('/guide/cost')">What it costs</a>
      </p>
    </section>

    <section>
      <h2>32 styles, and any look you can describe</h2>
      <p class="lead">These run live as well. Press one, then drag it.</p>
      <div class="picks">
        <div v-for="s in picks" :key="s.id">
          <LiveScene
            :id="s.id"
            :title="s.title"
            :wide="s.wide"
            :mb="s.mb"
            crop
            v-bind="s.wide ? { start: 44, cover: '/shots/people.jpg' } : {}"
          />
          <strong>{{ s.style }}</strong>
          <span>{{ s.title }}</span>
        </div>
      </div>
      <p class="after">
        <a :href="withBase('/guide/gallery')">Open the gallery with all 32 →</a>
      </p>
    </section>

    <section class="facts">
      <h2>Why a scene and not a generated video?</h2>
      <div>
        <article v-for="[title, text] in facts" :key="title">
          <h3>{{ title }}</h3>
          <p>{{ text }}</p>
        </article>
      </div>
    </section>

    <section class="example">
      <a href="https://www.youtube.com/shorts/-DXV9UDc6FQ">
        <img
          :src="withBase('/shots/example.jpg')"
          alt="A bee unrolls its tongue around a drop of nectar"
          loading="lazy"
        />
      </a>
      <div>
        <h2>Made with nothing but a question</h2>
        <p>
          “How do bees turn flower nectar into sugary honey?” That one line was the start of this 45-second video. The
          look came from a short description: sculpted bees, translucent nectar and finely textured wax.
        </p>
        <a href="https://www.youtube.com/shorts/-DXV9UDc6FQ">Watch it on YouTube →</a>
      </div>
    </section>

    <section class="end">
      <h2>Try it with a finished sample first</h2>
      <p>
        The app comes with 32 animations. You can open them, change them and render them without an agent and without a
        key.
      </p>
      <p class="actions">
        <a class="main" :href="withBase('/guide/install')">Install Animation Studio</a>
        <a href="https://github.com/TheCodelogist/animation-studio">View the code on GitHub</a>
      </p>
    </section>
  </main>
</template>

<style scoped>
.home {
  max-width: 1200px;
  margin: 0 auto;
  padding: 0 24px 96px;
}
section {
  margin-top: 112px;
}
h1 {
  font-size: clamp(38px, 5vw, 60px);
  font-weight: 800;
  line-height: 1.06;
  letter-spacing: -0.03em;
}
h1 em {
  font-style: normal;
  background: linear-gradient(100deg, #ff3d8f, #ff8a3d);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
}
h1,
h2 {
  text-wrap: balance;
}
h2 {
  font-size: clamp(26px, 3vw, 36px);
  font-weight: 750;
  line-height: 1.2;
  letter-spacing: -0.02em;
}
h3 {
  font-size: 20px;
  font-weight: 700;
}
p {
  color: var(--vp-c-text-2);
  line-height: 1.65;
  text-wrap: pretty;
}
a {
  color: var(--vp-c-brand-1);
  font-weight: 600;
}
.hero {
  display: grid;
  grid-template-columns: 5fr 7fr;
  align-items: center;
  gap: 48px;
  margin-top: 56px;
}
.hero p {
  margin-top: 20px;
  font-size: 18px;
}
.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 12px;
}
.actions a {
  padding: 10px 20px;
  border: 1px solid var(--vp-c-divider);
  border-radius: 10px;
  font-size: 16px;
  color: var(--vp-c-text-1);
}
.actions .main {
  border-color: transparent;
  background: linear-gradient(100deg, #ff4f86, #ff8a3d);
  color: #1a0710;
}
.hero small {
  display: block;
  margin-top: 18px;
  color: var(--vp-c-text-3);
}
.point {
  max-width: 760px;
}
.point p,
.lead {
  margin-top: 14px;
  font-size: 18px;
}
.steps article {
  display: grid;
  grid-template-columns: 4fr 7fr;
  align-items: center;
  gap: 48px;
  margin-top: 56px;
}
.steps article:nth-of-type(even) {
  grid-template-columns: 7fr 4fr;
}
.steps article:nth-of-type(even) div {
  order: 2;
}
.steps b {
  display: inline-block;
  margin-bottom: 8px;
  font-size: 15px;
  color: var(--vp-c-brand-1);
}
.steps p {
  margin: 10px 0 14px;
}
.steps img {
  height: auto;
  border: 1px solid var(--vp-c-divider);
  border-radius: 14px;
}
.after {
  margin-top: 36px;
}
.picks {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: 24px;
  margin-top: 28px;
}
.picks strong,
.picks span {
  display: block;
  margin-top: 6px;
  font-size: 14px;
  line-height: 1.4;
}
.picks span {
  color: var(--vp-c-text-2);
}
.facts > div {
  display: grid;
  grid-template-columns: repeat(3, 1fr);
  gap: 36px 40px;
  margin-top: 32px;
}
.facts p {
  margin-top: 6px;
}
.example {
  display: grid;
  grid-template-columns: 260px 1fr;
  align-items: center;
  gap: 56px;
}
.example img {
  border-radius: 14px;
}
.example p {
  max-width: 560px;
  margin: 14px 0;
}
.end .actions,
.end p {
  margin-top: 16px;
}
@media (max-width: 860px) {
  section {
    margin-top: 80px;
  }
  .hero,
  .steps article,
  .steps article:nth-of-type(even),
  .example {
    grid-template-columns: 1fr;
    gap: 24px;
  }
  .steps article:nth-of-type(even) div {
    order: 0;
  }
  .picks {
    grid-template-columns: 1fr 1fr;
  }
  .facts > div {
    grid-template-columns: 1fr;
  }
  .example img {
    max-width: 260px;
  }
}
</style>
