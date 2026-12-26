<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { images } from '../hooks/images'
import Glaze from '../contents/Glaze.md'
import Billing from '../contents/contentNew06.md'
import Transit from '../contents/contentNew05.md'
import DataView from '../contents/contentNew04.md'
import CMS from '../contents/contentNew03.md'
import Templates from '../contents/contentNew02.md'
import Segi from '../contents/contentNew01.md'
import ISlace from '../contents/contentOld05.md'
import Lego from '../contents/contentOld04.md'
import Hkt from '../contents/contentOld03.md'
import Agile from '../contents/contentOld02.md'
import Vodafone from '../contents/contentOld01.md'

const emit = defineEmits(['close'])
const works = [
  ['Glaze Studio 官网设计', '2023', images.image12, Glaze],
  ['重新设计算费中心', '2022', images.image11, Billing],
  ['数据可视化平台', '2022', images.image9, DataView],
  ['四格互联设计系统', '2022', images.image6, Segi],
  ['模板市场', '2022', images.image7, Templates],
  ['客用运载监测系统', '2021', images.image10, Transit],
  ['CMS 系统', '2021', images.image8, CMS],
  ['iSlace 移动端体验升级', '2019', images.image5, ISlace],
  ['UI Lego', '2018', images.image4, Lego],
  ['HKT 数字化改革', '2017', images.image3, Hkt],
  ['Agile UI 设计系统', '2017', images.image2, Agile],
  ['沃达丰移动端概念设计', '2016', images.image1, Vodafone],
].map(([title, year, cover, story]) => ({ title, year, cover, story }))

const index = ref(0)
const current = computed(() => works[index.value])
const reading = ref(false)
const menu = ref(null)
const article = ref(null)
const monitor = ref(null)
onMounted(() => monitor.value.focus({ preventScroll: true }))

// Set media hints before inserting the existing Markdown article into the page.
const vStoryMedia = {
  beforeMount(el) {
    el.querySelectorAll('img').forEach((image, i) => {
      image.decoding = 'async'
      if (i > 0) image.loading = 'lazy'
    })
    el.querySelectorAll('video:not([autoplay])').forEach((video) => {
      video.preload = 'none'
    })
  },
}

async function openStory(i) {
  index.value = i
  reading.value = true
  await nextTick()
  article.value?.focus({ preventScroll: true })
}

async function back() {
  if (!reading.value) return emit('close')
  reading.value = false
  await nextTick()
  menu.value?.children[index.value]?.focus({ preventScroll: true })
}
</script>

<template>
  <section ref="monitor" class="monitor" aria-label="作品集" tabindex="-1" @keydown.esc.stop.prevent="back">
    <div class="bar">
      <button v-if="reading" @click="back">
        <svg viewBox="0 0 24 24"><path d="M20 12H4m7-7-7 7 7 7" /></svg>
        作品目录
      </button>
      <h2 v-else>
        <svg viewBox="0 0 24 24" aria-hidden="true">
          <path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z" />
        </svg>
        作品集 <small>{{ works.length }}</small>
      </h2>
      <button @click="emit('close')">
        返回全景
        <svg viewBox="0 0 24 24"><path d="M4 9h5V4m6 0v5h5M4 15h5v5m6 0v-5h5" /></svg>
      </button>
    </div>
    <div v-show="!reading" class="directory">
      <div ref="menu" class="menu" aria-label="作品目录">
        <button
          v-for="(work, i) in works"
          :key="work.title"
          :class="{ selected: index === i }"
          @mouseenter="index = i"
          @focus="index = i"
          @click="openStory(i)"
        >
          <small>{{ work.year }}</small>
          {{ work.title }}
          <svg viewBox="0 0 24 24"><path d="m9 5 7 7-7 7" /></svg>
        </button>
      </div>
      <button class="preview" :aria-label="'阅读故事 · ' + current.title" @click="openStory(index)">
        <img :src="current.cover" alt="" />
        <span>阅读故事 <svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg></span>
      </button>
    </div>
    <article v-if="reading" v-story-media ref="article" tabindex="0" :aria-label="current.title">
      <component :is="current.story" />
      <button class="end" @click="back">返回作品目录</button>
    </article>
  </section>
</template>

<style scoped>
.monitor {
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: #131319;
  color: #fafafd;
  overflow: hidden;
  display: flex;
  flex-direction: column;
  container-type: inline-size;
  outline: none;
  animation: reveal 0.28s ease-out;
}
@keyframes reveal {
  from { opacity: 0; }
}
.bar, h2, button, .preview span {
  display: flex;
  align-items: center;
  gap: 0.6em;
}
.bar {
  justify-content: space-between;
  padding: 0 3.4%;
  height: 15%;
  min-height: 38px;
  flex: none;
  border-bottom: 1px solid #ffffff20;
}
h2 {
  font-size: clamp(15px, 2.5cqw, 26px);
  font-weight: 600;
}
h2 svg, .selected svg {
  color: var(--accent);
}
svg {
  width: 1.2em;
  height: 1.2em;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.7;
  stroke-linecap: round;
  stroke-linejoin: round;
}
button {
  font-size: clamp(13px, 1.8cqw, 19px);
  cursor: pointer;
}
.bar button {
  height: 100%;
  color: #d2d2db;
}
.bar button:hover { color: var(--accent); }
button:focus-visible { outline: 2px solid var(--accent); outline-offset: -3px; }
small {
  font: 0.8em ui-monospace, Consolas, monospace;
  color: #9898aa;
}
.directory {
  display: grid;
  grid-template-columns: 45% 55%;
  flex: 1;
  min-height: 0;
  grid-template-rows: 100%;
}
.menu, article {
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #86869a70 transparent;
}
.menu {
  padding: 3% 4%;
}
.menu button {
  text-align: left;
  width: 100%;
  padding: 0 5%;
  height: clamp(42px, 6.4cqw, 72px);
  border-radius: 6px;
  gap: 1em;
  color: #dfdfe8;
}
.menu svg { margin-left: auto; opacity: 0.3; }
.menu .selected {
  background: #ffffff0e;
  color: var(--accent);
}
.selected small { color: inherit; }
.selected svg { opacity: 1; }
.preview {
  position: relative;
  background: #202026;
  overflow: hidden;
}
.preview img {
  height: 100%;
  width: 100%;
  object-fit: cover;
}
.preview span {
  position: absolute;
  right: 6%;
  bottom: 7%;
  padding: 0.6em 1em;
  background: #fffffff2;
  color: #15151d;
  border-radius: 2em;
  font-size: 0.95em;
}
.preview:hover span { background: var(--accent); }
article {
  background: #fff;
  color: #21212a;
  outline: none;
  user-select: text;
  overflow-wrap: anywhere;
}
article :deep(.markdown-body) {
  display: block;
  width: 100%;
  margin: auto;
  padding: 5% 6% 0;
  font-size: clamp(14px, 2cqw, 18px);
  line-height: 1.75;
}
article :deep(.markdown-body h1) { font-size: 1.8em; line-height: 1.3; }
article :deep(.markdown-body h5) { font-size: 1.2em; }
article :deep(.markdown-body h6) { font-size: 1.1em; }
article :deep(.markdown-body p) { font-size: 1em; line-height: 1.85; }
article :deep(video), article :deep(iframe) { max-width: 100%; max-height: 40cqw; }
.end {
  margin: 5% auto;
  padding: 0.8em 1.5em;
  border-radius: 2em;
  background: #17171e;
  color: #fff;
}
@container (max-width: 540px) {
  .directory { grid-template-columns: 100%; }
  .preview { display: none; }
  .menu { padding: 1% 2%; }
  .menu button { height: 40px; }
  article :deep(.grid-cols-2) { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .monitor { animation: none; }
}
</style>
