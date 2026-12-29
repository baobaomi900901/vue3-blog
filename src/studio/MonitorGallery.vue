<script setup>
import { computed, nextTick, onMounted, ref } from 'vue'
import { projects } from '../data/portfolio'
import { useCoverPreview } from './useCoverPreview'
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
const stories = {
  'vodafone-conceptual-design': Vodafone,
  'agile-ui': Agile,
  'HKT-motion-design': Hkt,
  'UI-Lego': Lego,
  'islace-mobile': ISlace,
  'segi-design-system': Segi,
  'segi-template-market': Templates,
  'document-system': CMS,
  'visualized-data-platform': DataView,
  IoT: Transit,
  'billing-center': Billing,
  glaze: Glaze,
}
const roles = ['UI', 'UE', '动效', '前端', '全栈']
const selectedRoles = ref([])
const filterOpen = ref(false)
const roleFilter = ref(null)
const filterTrigger = ref(null)
const newestFirst = ref(true)
// For ranges such as "2020 ~ 2022", compare the end year before the start year.
const recent = [...projects].sort((a, b) =>
  b.time.slice(-4) - a.time.slice(-4) || b.time.slice(0, 4) - a.time.slice(0, 4)
)
const works = computed(() => {
  const filtered = recent.filter(({ work }) =>
    !selectedRoles.value.length || selectedRoles.value.some(role => work.includes(role))
  )
  return newestFirst.value ? filtered : filtered.reverse()
})
const currentIndex = ref(-1)
const current = computed(() => works.value[currentIndex.value])
const neighbors = computed(() => {
  const i = currentIndex.value
  return [
    { index: i - 1, label: '上一篇', work: works.value[i - 1] },
    { index: i + 1, label: '下一篇', work: works.value[i + 1] },
  ].filter(item => item.work)
})
const returnFocus = ref(null)
const menu = ref(null)
const article = ref(null)
const monitor = ref(null)
const { canvas, hovered, preview, leave, clear } = useCoverPreview(menu)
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

function closeFilterOutside(event) {
  if (filterOpen.value && !roleFilter.value.contains(event.target)) filterOpen.value = false
}

function resetList() {
  clear()
  menu.value.scrollTop = 0
}

function reverseOrder() {
  newestFirst.value = !newestFirst.value
  resetList()
}

async function openStory(index, event) {
  if (event) {
    filterOpen.value = false
    clear()
    // Keep the original list focus when moving between stories.
    returnFocus.value = event.detail === 0 ? event.currentTarget : monitor.value
  }
  currentIndex.value = index
  await nextTick()
  article.value?.focus({ preventScroll: true })
}

async function back() {
  if (filterOpen.value) {
    filterOpen.value = false
    filterTrigger.value.focus({ preventScroll: true })
    return
  }
  if (!current.value) return emit('close')
  currentIndex.value = -1
  await nextTick()
  returnFocus.value?.focus({ preventScroll: true })
}
</script>

<template>
  <section
    ref="monitor"
    class="monitor"
    aria-label="作品集"
    tabindex="-1"
    @pointerdown="closeFilterOutside"
    @focusin="$event.target.tabIndex >= 0 && closeFilterOutside($event)"
    @keydown.esc.stop.prevent="back"
  >
    <canvas ref="canvas" class="cover" aria-hidden="true" hidden />
    <div
      v-show="!current"
      ref="menu"
      class="directory"
      :class="{ entering: !returnFocus, previewing: hovered }"
      aria-label="作品目录"
      @scroll="clear"
    >
      <div class="row headings">
        <span>Project name<br />项目名称</span>
        <span class="highlights">Highlights<br />亮点</span>
        <div ref="roleFilter" class="role-filter">
          <button
            ref="filterTrigger"
            class="role-trigger"
            :class="{ active: selectedRoles.length }"
            aria-label="筛选职责"
            :aria-expanded="filterOpen"
            @click="filterOpen = !filterOpen; clear()"
          >
            Work<br />
            <span>
              职责
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M3 5h18l-7 8v5l-4 2v-7Z" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
              </svg>
              <span v-if="selectedRoles.length">{{ selectedRoles.length }}</span>
            </span>
          </button>
          <div v-if="filterOpen" class="role-options" role="group" aria-label="职责" @change="resetList">
            <label>
              <input
                type="checkbox"
                :checked="!selectedRoles.length"
                @click="!selectedRoles.length && $event.preventDefault()"
                @change="selectedRoles = []"
              />
              全部
            </label>
            <label v-for="role in roles" :key="role">
              <input v-model="selectedRoles" type="checkbox" :value="role" />
              {{ role }}
            </label>
          </div>
        </div>
        <span class="company">Company<br />公司/甲方</span>
        <button class="time" @click="reverseOrder">
          Time<br />时间 ( {{ newestFirst ? '↓' : '↑' }} )
        </button>
      </div>
      <button
        v-for="(work, i) in works"
        :key="work.url"
        class="row project"
        :style="{ '--i': i }"
        @pointermove="!filterOpen && preview(work.cover, $event)"
        @pointerleave="leave"
        @click="openStory(i, $event)"
      >
        <span>{{ work.projectName }}</span>
        <span class="highlights">{{ work.hightLights }}</span>
        <span class="work">{{ work.work }}</span>
        <span class="company">{{ work.company }}</span>
        <span>{{ work.time }}</span>
      </button>
    </div>
    <button
      v-if="current"
      type="button"
      class="story-back"
      aria-label="返回作品列表"
      title="返回作品列表 (Esc)"
      @click="back"
    >
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path d="M20 12H4m7-7-7 7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
      </svg>
    </button>
    <article v-if="current" :key="current.url" v-story-media ref="article" tabindex="0" :aria-label="current.projectName">
      <component :is="stories[current.url]" />
      <nav v-if="neighbors.length" class="story-nav" aria-label="相邻作品">
        <button
          v-for="item in neighbors"
          :key="item.work.url"
          type="button"
          :class="{ next: item.index > currentIndex }"
          @click="openStory(item.index)"
        >
          <span class="direction">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" aria-hidden="true">
              <path d="M20 12H4m7-7-7 7 7 7" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" />
            </svg>
            {{ item.label }}
          </span>
          <strong>{{ item.work.projectName }}</strong>
          <span class="summary">{{ item.work.hightLights }}</span>
        </button>
      </nav>
    </article>
  </section>
</template>

<style scoped>
.monitor {
  --blue: #214fe4;
  --surface: #fff;
  --text: #080a0e;
  --rule: #dfe3ea;
  --link: var(--blue);
  --back-inset: clamp(10px, 1.8cqw, 24px);
  color-scheme: light;
  position: absolute;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: var(--surface);
  color: var(--text);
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
button { cursor: pointer; }
.time:hover, .role-trigger:hover, .role-trigger.active, .role-trigger[aria-expanded="true"] {
  color: var(--link);
}
button:focus-visible { outline: 2px solid var(--link); outline-offset: -3px; }
.directory, article {
  flex: 1;
  min-height: 0;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #86869a70 transparent;
}
.directory {
  position: relative;
  font-size: clamp(12px, 1.28cqw, 18px);
}
.cover {
  position: absolute;
  z-index: 1;
  top: 0;
  left: 0;
  pointer-events: none;
  image-rendering: pixelated;
}
.row {
  width: 100%;
  display: grid;
  grid-template-columns: 1.8fr 1.6fr 1.25fr 1.15fr 1fr;
  gap: 1.25cqw;
  align-items: center;
  text-align: left;
  padding: 0.79em 3.4cqw;
  font: inherit;
  overflow-wrap: anywhere;
  border-bottom: 1px solid var(--rule);
}
.headings {
  position: sticky;
  top: 0;
  z-index: 3;
  background: var(--surface);
  padding-block: 1em;
  border-color: currentColor;
  text-transform: uppercase;
  font-weight: 600;
  line-height: 1.35;
}
.time, .role-trigger {
  text-align: left;
  text-transform: inherit;
  font: inherit;
}
.role-filter { position: relative; }
.role-trigger > span {
  display: flex;
  align-items: center;
  gap: 0.3em;
}
.role-options {
  position: absolute;
  top: calc(100% + 0.6em);
  left: -0.8em;
  display: grid;
  width: 10em;
  padding: 0.35em;
  border: 1px solid var(--rule);
  border-radius: 10px;
  background: var(--surface);
  box-shadow: 0 8px 28px #0002;
  font-size: clamp(13px, 1.4cqw, 16px);
  font-weight: 500;
}
.role-options label {
  display: flex;
  align-items: center;
  gap: 0.7em;
  min-height: 2.65em;
  padding-inline: 0.7em;
  border-radius: 6px;
  cursor: pointer;
}
.role-options label:first-child { border-bottom: 1px solid var(--rule); }
.role-options label:hover, .role-options label:focus-within { background: var(--rule); }
.role-options input {
  width: 1.1em;
  height: 1.1em;
  accent-color: var(--blue);
  cursor: pointer;
}
.project {
  min-height: 40px;
  transition: background-color 0.15s, color 0.15s, opacity 0.15s;
}
.previewing .project:not(:hover) { opacity: 0.14; }
.project:focus-visible {
  background: var(--blue);
  color: #fff;
  outline-color: #fff;
}
@media (hover: hover) {
  .previewing .project:hover {
    position: relative;
    z-index: 2;
    background: var(--blue);
    color: #fff;
  }
}
@media (prefers-reduced-motion: no-preference) {
  .cover { transition: transform 0.28s ease-out; }
  .directory.entering .project {
    animation: enter 0.36s ease-out calc(var(--i) * 24ms) backwards;
  }
}
@keyframes enter {
  from { opacity: 0; transform: translateY(10px); }
}
.story-back {
  position: absolute;
  top: var(--back-inset);
  left: var(--back-inset);
  z-index: 1;
  display: grid;
  place-items: center;
  width: 52px;
  height: 36px;
  border-radius: 999px;
  background: var(--text);
  color: var(--surface);
  box-shadow: 0 2px 10px #0002;
}
.story-back::before {
  content: '';
  position: absolute;
  inset: -4px 0;
}
.story-back:focus-visible { outline-color: var(--surface); }
@media (hover: hover) {
  .story-back:hover { background: var(--blue); color: #fff; }
}
article {
  isolation: isolate;
  padding: 5cqw max(6cqw, calc(var(--back-inset) + 64px)) 0;
  background: var(--surface);
  color: #21212a;
  outline: none;
  user-select: text;
  overflow-wrap: anywhere;
}
article :deep(.markdown-body) {
  display: block;
  width: 100%;
  margin: auto;
  padding: 0;
  font-size: clamp(14px, 2cqw, 18px);
  line-height: 1.75;
}
article :deep(.markdown-body h1) { font-size: 1.8em; line-height: 1.3; }
article :deep(.markdown-body h5) { font-size: 1.2em; }
article :deep(.markdown-body h6) { font-size: 1.1em; }
article :deep(.markdown-body p) { font-size: 1em; line-height: 1.85; }
article :deep(video), article :deep(iframe) { max-width: 100%; max-height: 40cqw; }
.story-nav {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 3cqw;
  max-width: 72rem;
  margin: 5cqw auto 0;
  border-top: 1px solid var(--rule);
}
.story-nav button {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 0.3em;
  padding: clamp(16px, 3cqw, 40px) 0;
  text-align: left;
  font-size: clamp(13px, 1.5cqw, 16px);
  color: var(--text);
}
.story-nav .next {
  grid-column: 2;
  align-items: flex-end;
  text-align: right;
}
.direction {
  display: flex;
  align-items: center;
  gap: 0.5em;
  color: var(--link);
  font-weight: 600;
}
.next .direction { flex-direction: row-reverse; }
.next svg { transform: rotate(180deg); }
.story-nav strong { font-size: 1.3em; }
.story-nav .summary { opacity: 0.7; }
.story-nav button:hover strong, .story-nav button:focus-visible strong { color: var(--link); }
.monitor-dark {
  color-scheme: dark;
  --surface: #0a0a0a;
  --text: #fafafd;
  --rule: #444;
  --link: #92b4ff;
}
.monitor-dark article { color: #e4e5eb; }
.monitor-dark article :deep(.markdown-body p) { color: inherit; }
.monitor-dark article :deep(.markdown-body a),
.monitor-dark article :deep(.markdown-body li::marker) { color: var(--link); }
.monitor-dark article :deep(.markdown-body a:hover) { color: #ffbc78; }
.monitor-dark article :deep(.markdown-body blockquote) { border-color: var(--rule); }
.monitor-dark article :deep(.markdown-body :is(.text-gray-400, .text-gray-500, .text-gray-600)) { color: #b4bac8; }
.monitor-dark article :deep(.markdown-body :is(pre, .bg-gray-100, .bg-gray-200)) { background: #20232b; }
.monitor-dark article :deep(.markdown-body .bg-yellow-50) { background: #39311d; }
.monitor-dark article :deep(.markdown-body .bg-blue-100) { background: #172b4a; }
@container (max-width: 860px) {
  .row { grid-template-columns: 1.8fr 1.25fr 1.15fr 1fr; }
  .highlights { display: none; }
}
@container (max-width: 600px) {
  .row { grid-template-columns: 1.6fr 1fr 6em; }
  .company { display: none; }
  .role-filter { position: static; }
  .role-options {
    inset: 100% 3.4cqw auto;
    width: auto;
    grid-template-columns: repeat(3, 1fr);
  }
  .role-options label:first-child { border: 0; }
  .role-options label { min-height: 40px; }
  .row > :last-child { text-align: right; }
  .directory { font-size: 13px; }
  .story-back { width: 44px; }
  article { padding: var(--back-inset) 4cqw 0 calc(var(--back-inset) + 54px); }
  .story-nav { grid-template-columns: 1fr; gap: 0; }
  .story-nav .next { grid-column: 1; }
  .story-nav button + button { border-top: 1px solid var(--rule); }
  article :deep(.grid-cols-2) { grid-template-columns: 1fr; }
}
@media (prefers-reduced-motion: reduce) {
  .monitor { animation: none; }
}
</style>
