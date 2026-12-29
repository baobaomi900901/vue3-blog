<script setup>
import { computed, nextTick, ref, shallowRef, watchPostEffect } from 'vue'
import { experience, github, githubPath, pages, signaturePath, skills, uiautoma } from './tabletContent.js'

const props = defineProps({ focused: Boolean })
const skillIcons = [
  'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
  'M9 9l12 4-5 2 4 4-2 2-4-4-2 5zM8 3v2M3 8h2M4 4l1.5 1.5M13 4l-1.5 1.5M4 13l1.5-1.5',
  'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
  'M10 4q0 8 8 9-8 1-8 9-1-8-8-9 7-1 8-9ZM19 2v6m-3-3h6',
  'M4 7h16v13H4zM12 7V3m-1 0h2M8 12v2m8-2v2M2 12v3m20-3v3M10 17h4',
]
const current = ref(0)
const switched = ref(false)
const page = computed(() => pages[current.value])
const skill = shallowRef(null)
const expanded = ref(null)
const profile = ref(null)
const description = ref(null)
// Keep multi-word terms together without changing the original text or spaces.
const paragraphs = computed(() =>
  (skill.value ? [skill.value.detail] : page.value.paragraphs).map(line =>
    line.split(/([a-zA-Z]+(?: [a-zA-Z]+)+)/)
  )
)

watchPostEffect(() => {
  if (props.focused) profile.value?.focus({ preventScroll: true })
})

function select(index) {
  if (index !== current.value) switched.value = true
  current.value = (index + pages.length) % pages.length
  skill.value = null
  expanded.value = null
}

async function pickSkill(group) {
  skill.value = skill.value === group ? null : group
  await nextTick()
  description.value?.scrollIntoView({ block: 'nearest' })
}

async function toggleJob(index, button) {
  expanded.value = expanded.value === index ? null : index
  await nextTick()
  button.scrollIntoView({ block: 'nearest' })
}

function navigate(event) {
  if (event.altKey || event.metaKey || event.ctrlKey) return
  if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return
  event.preventDefault()
  profile.value.focus({ preventScroll: true })
  select(current.value + (event.key === 'ArrowRight' ? 1 : -1))
}

const touch = shallowRef(null)
function swipe(event) {
  if (!touch.value || event.touches.length) return
  const dx = event.changedTouches[0].clientX - touch.value.clientX
  const dy = event.changedTouches[0].clientY - touch.value.clientY
  touch.value = null
  if (Math.abs(dx) < 40 || Math.abs(dx) < Math.abs(dy) * 1.5) return
  if (event.cancelable) event.preventDefault()
  select(current.value + (dx < 0 ? 1 : -1))
}
</script>

<template>
  <section
    ref="profile" class="profile" tabindex="-1" aria-label="个人介绍" lang="zh-CN"
    @keydown="navigate"
    @touchstart.passive="touch = $event.touches.length === 1 ? $event.touches[0] : null"
    @touchend="swipe" @touchcancel="touch = null"
  >
    <button class="turn prev" aria-label="上一页" @click="select(current - 1)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m15 5-7 7 7 7" /></svg>
    </button>
    <button class="turn next" aria-label="下一页" @click="select(current + 1)">
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
    </button>
    <header class="profile-header">
      <span class="page-marks" aria-hidden="true">
        <span v-for="(item, i) in pages" :key="item.id" :class="{ active: current === i }"></span>
      </span>
      <span aria-hidden="true">{{ page.id }}</span>
      <span class="sr-only" aria-live="polite">{{ page.label }}，第 {{ current + 1 }} 页，共 {{ pages.length }} 页</span>
    </header>

    <div :key="page.id" role="group" :aria-label="page.label"
      class="page" :class="[page.id, { switched }]" tabindex="0">
      <div class="copy">
        <h2>{{ page.title }}</h2>
        <div ref="description" class="text" aria-live="polite">
          <h3 v-if="skill">{{ skill.name }}</h3>
          <p v-for="(line, i) in paragraphs" :key="i">
            <span v-for="(part, j) in line" :key="j" :class="{ term: j % 2 }">{{ part }}</span>
          </p>
        </div>
      </div>

      <div v-if="page.id === 'about'" class="portrait">
        <img src="../assets/mobytang-portrait.jpg" alt="MobyTang 的照片" draggable="false" />
      </div>
      <div v-if="page.id === 'skills'" class="skill-list">
        <button v-for="(group, i) in skills" :key="group.name" :aria-pressed="skill === group"
          @click="pickSkill(group)">
          <svg class="symbol" viewBox="0 0 24 24" aria-hidden="true"><path :d="skillIcons[i]" /></svg>
          <span>
            <strong>{{ group.name }}</strong>
            <span class="tools">{{ group.tools.join(' · ') }}</span>
          </span>
          <span class="toggle" aria-hidden="true"></span>
        </button>
      </div>

      <div v-if="page.id === 'experience'" class="chapters">
        <component v-for="(job, i) in experience" :key="job.year" :is="job.detail ? 'button' : 'div'"
          class="chapter" :aria-expanded="job.detail ? expanded === i : null"
          @click="job.detail && toggleJob(i, $event.currentTarget)">
          <span class="meta"><b>{{ job.year }}</b>{{ job.role }}</span>
          <span v-if="job.detail" class="toggle" aria-hidden="true"></span>
          <strong>{{ job.title }}</strong>
          <span v-if="expanded === null || expanded === i" class="summary">{{ job.summary }}</span>
          <span v-if="expanded === i" class="detail">{{ job.detail }}</span>
        </component>
      </div>
    </div>

    <div class="profile-links">
      <a class="github" :href="github" target="_blank" rel="noopener noreferrer" aria-label="GitHub（在新标签页中打开）">
        <svg viewBox="0 0 256 250" aria-hidden="true"><path :d="githubPath" /></svg>
        GitHub
      </a>
      <a :href="uiautoma" target="_blank" rel="noopener noreferrer"
        title="我开发的屏幕元素探测器" aria-label="uiautoma.com，屏幕元素探测器（在新标签页中打开）">
        <img src="../assets/uiautoma.png" alt="" width="32" height="32" />
        uiautoma.com
      </a>

      <svg class="signature" viewBox="0 0 120 38" aria-hidden="true">
        <path :d="signaturePath"/>
      </svg>
    </div>
  </section>
</template>

<style scoped>
.profile {
  color-scheme: light;
  --surface: #fff;
  --ink: #080a0e;
  --blue: #214fe4;
  --rule: #dfe3ea;
  --muted: #556074;
  --secondary: #252b35;
  --selected: #f3f6ff;
  --scroll-thumb: #b3bccb;
  --mono: "SFMono-Regular", Consolas, "Liberation Mono", monospace;
  width: 100%;
  height: 100%;
  overflow: hidden;
  border-radius: 3.36% / 4.51%;
  container-type: inline-size;
  background: var(--surface);
  box-shadow: 0 0 0 1px var(--surface);
  color: var(--ink);
  font-family: "PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif;
  font-weight: 400;
  display: grid;
  position: relative;
  grid-template-rows: max(30px, 11%) minmax(0, 1fr) max(34px, 13%);
  outline: none;
  touch-action: pan-y pinch-zoom;
}
@media (prefers-color-scheme: dark) {
  .profile {
    color-scheme: dark;
    --surface: #121419;
    --ink: #f1f3f8;
    --blue: #8dafff;
    --rule: #343a46;
    --muted: #abb5c8;
    --secondary: #d1d7e2;
    --selected: #1d2a45;
    --scroll-thumb: #566176;
  }
}
button, a {
  font-family: inherit;
  color: inherit;
  cursor: pointer;
  transition: color .2s, background-color .2s;
}
button:hover, a:hover { color: var(--blue); }
.profile :focus-visible { outline: 2px solid var(--blue); outline-offset: -2px; }
svg {
  flex: none;
  width: 1em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
  stroke-linejoin: round;
}
.turn {
  position: absolute;
  top: 50%;
  display: grid;
  place-items: center;
  width: 6cqw;
  height: max(48px, 12cqw);
  font-size: clamp(16px, 3.6cqw, 36px);
  color: var(--muted);
  opacity: 0;
  pointer-events: none;
  transform: translate(var(--offset), -50%);
  transition: opacity .2s, transform .2s ease-out, color .2s;
}
.prev { left: 0; --offset: -25%; }
.next { right: 0; --offset: 25%; }
.profile:hover .turn, .turn:focus-visible {
  opacity: 1;
  pointer-events: auto;
  transform: translate(0, -50%);
}
.turn:focus-visible { outline: none; color: var(--blue); }
.profile-links, .profile-links a {
  display: flex;
  align-items: center;
}
.profile-links {
  margin-inline: 6cqw;
  line-height: 1;
  border-top: 1px solid var(--rule);
  font: 500 max(12px, 1.87cqw)/1 system-ui, sans-serif;
  gap: 4cqw;
}
.profile-links a { height: 100%; gap: .52em; white-space: nowrap; }
.github svg, .profile-links img { width: 1.38em; height: 1.38em; fill: currentColor; stroke: none; }
.signature { margin-left: auto; width: 15cqw; stroke-width: 2.2; }

.page, .chapters {
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: var(--scroll-thumb) transparent;
}
.page {
  display: grid;
  grid-template-columns: 39% minmax(0, 1fr);
  grid-template-rows: minmax(0, 1fr);
  gap: 5cqw;
  margin-inline: 6cqw;
  padding-block: 4.5cqw;
}
.page.switched { animation: enter .28s ease-out; }
@keyframes enter { from { opacity: 0; } }
.about { grid-template-columns: 61% minmax(0, 1fr); gap: 1cqw; }
.copy { align-self: start; }
.portrait {
  place-self: center end;
  width: 88%;
  aspect-ratio: 1;
  border-radius: 50%;
  overflow: hidden;
}
.portrait img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  transform: scale(1.25);
  transform-origin: 50% 9%;
}
.profile-header {
  display: flex;
  align-items: center;
  margin-inline: 6cqw;
  border-bottom: 1px solid var(--rule);
  gap: .7em;
  font: 600 max(10px, 1.6cqw)/1.55 var(--mono);
  letter-spacing: .11em;
  text-transform: uppercase;
  color: var(--blue);
}
.page-marks { display: flex; gap: .32em; }
.page-marks span {
  width: 1.45em;
  height: max(2px, .22em);
  background: currentColor;
  opacity: .2;
}
.page-marks .active { opacity: 1; }
h2 {
  margin: 0 0 3.4cqw;
  font-size: 5.05cqw;
  font-weight: 700;
  line-height: 1.22;
  letter-spacing: -.035em;
}
.text {
  font-size: max(13px, 2.08cqw);
  line-height: 1.78;
  text-wrap: pretty;
}
.text p + p { margin-top: .9em; }
.term { white-space: nowrap; }
h3 { font-weight: 600; color: var(--blue); margin-bottom: .55em; }
.skill-list { display: grid; grid-template-rows: repeat(5, 1fr); }
.skill-list button, .chapter {
  position: relative;
  text-align: left;
  width: 100%;
}
.skill-list button {
  display: flex;
  align-items: center;
  gap: 1.6cqw;
  padding: .7cqw .5cqw;
}
.skill-list button + button { border-top: 1px solid var(--rule); }
.skill-list button[aria-pressed="true"] { color: var(--blue); background: var(--selected); }
.symbol { width: max(17px, 3.25cqw); color: var(--blue); }
.skill-list strong, .chapters strong { display: block; font-size: max(14px, 2.22cqw); line-height: 1.45; font-weight: 600; }
.tools, .meta {
  color: var(--muted);
  font: 400 max(11px, 1.72cqw)/1.45 system-ui, sans-serif;
}
.tools { display: block; margin-top: .3em; }
.toggle {
  display: grid;
  place-items: center;
  flex: none;
  width: 1.25em;
  height: 1.25em;
  margin-left: auto;
  color: var(--blue);
  font-size: max(12px, 1.9cqw);
}
.toggle::before, .toggle::after {
  content: "";
  grid-area: 1/1;
  width: .86em;
  height: 1.5px;
  background: currentColor;
}
.toggle::after { transform: rotate(90deg); transition: transform .22s; }
:is([aria-expanded="true"],[aria-pressed="true"]) .toggle::after { transform: none; }

.chapters { padding-right: 1.2cqw; }
.chapter {
  display: block;
  padding: 0 0 3cqw 3.6cqw;
  font-size: max(12px, 1.88cqw);
  line-height: 1.58;
}
.chapter:last-child { padding-bottom: 0; }
.chapter:not(:last-child)::before {
  content: "";
  position: absolute;
  left: .95cqw;
  top: .95em;
  height: 100%;
  width: 1px;
  background: var(--rule);
}
.chapter::after {
  content: "";
  position: absolute;
  left: .95cqw;
  top: .95em;
  transform: translate(-50%,-50%);
  background: var(--surface);
  border: 1.5px solid var(--blue);
  width: .65em;
  height: .65em;
  border-radius: 50%;
}
.chapter:first-child::after, .chapter[aria-expanded="true"]::after { background: var(--blue); }
.chapters .toggle { position: absolute; right: .2em; top: .25em; }
.meta { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 .8em; padding: .25em 1.8em .28em 0; }
.meta b { color: var(--blue); font-family: var(--mono); }
.summary, .detail { display: block; margin-top: .4em; color: var(--secondary); }
@container (max-width: 560px) {
  .profile-header, .profile-links, .page { margin-inline: 5cqw; }
  .turn { width: 5cqw; }
  .profile-links a { gap: .34em; }
  .page { display: block; position: relative; padding: 4cqw 2cqw 4cqw 0; }
  h2 { font-size: 6cqw; margin-bottom: 5cqw; }
  .about h2 { display: flex; align-items: center; min-height: 14cqw; max-width: 76%; }
  .portrait { position: absolute; width: 18cqw; top: 2cqw; right: 3cqw; }
  .text { line-height: 1.65; }
  .skill-list, .chapters { margin-top: 4cqw; }
  .skill-list button { padding: 2.4cqw 1cqw; gap: 3cqw; }
  .chapters { overflow: visible; padding: 0; }
  .chapter { padding-left: 5cqw; padding-bottom: 5cqw; }
  .chapter::after, .chapter:not(:last-child)::before { left: 1.6cqw; }
}
@container (max-width: 320px) {
  .signature { display: none; }
  h2 { font-size: 5.75cqw; }
}
@media (prefers-reduced-motion: reduce) {
  .page.switched { animation: none; }
  button, a, .turn, .toggle::after { transition: none; }
}
</style>
