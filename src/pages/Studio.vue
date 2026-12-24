<template>
  <main class="studio" lang="zh-CN" :class="{ warm }" aria-label="MobyTang 的 3D 工作室">
    <canvas
      ref="canvas"
      aria-label="拖动环绕工作室，滚轮或双指缩放，点击台灯切换灯光。也可以使用下方导航。"
      @pointerdown="hint = false"
      @wheel.passive="hint = false"
    />
    <div v-if="!loaded || error" class="status" role="status">
      <template v-if="error">
        <p>当前设备未能显示 3D 场景</p>
        <router-link to="/home">直接浏览作品集 ↗</router-link>
      </template>
      <span v-else>正在点亮工作室…</span>
    </div>

    <header v-if="!error">
      <button class="signature" aria-label="返回工作室全景" @click="choose('reset')">
        <svg
          width="37"
          height="36"
          viewBox="0 0 40 38"
          fill="none"
          stroke="currentColor"
          stroke-width="2.4"
          stroke-linecap="round"
          stroke-linejoin="round"
        >
          <path d="M4 23 8 7q.5-2 2.3-.5L16 12h8l5.7-5.5Q31.5 5 32 7l4 16c2.5 14-34.5 14-32 0Z" />
          <path d="m11 21 4-1m10 0 4 1m-11 4 2 1.3 2-1.3" />
        </svg>
        <span>Night Studio</span>
      </button>
      <div class="tools">
        <button class="mode" :aria-pressed="warm" :aria-label="names.lamp" @click="choose('lamp')">
          <i></i>{{ warm ? '暖光' : '霓虹' }}
        </button>
        <button class="icon" aria-label="重置视角" title="重置视角 (R)" @click="choose('reset')">
          <svg viewBox="0 0 24 24"><path d="M4 10a8 8 0 1 1 1.4 7M4 4v6h6" /></svg>
        </button>
        <button
          v-if="canFullscreen"
          class="icon"
          :aria-label="fullscreen ? '退出全屏' : '全屏'"
          :title="fullscreen ? '退出全屏' : '全屏'"
          @click="expand"
        >
          <svg viewBox="0 0 24 24">
            <path
              :d="fullscreen ? 'M3 8h5V3m8 0v5h5M3 16h5v5m8 0v-5h5' : 'M3 9V4h5m8 0h5v5M3 15v5h5m8 0h5v-5'"
            />
          </svg>
        </button>
      </div>
    </header>

    <button
      v-show="loaded && !section && hint && !error && !hovered"
      ref="tip"
      class="lamp-tip"
      @click="choose('lamp')"
    >
      <span></span>点击台灯切换光线
    </button>
    <span v-show="hovered && !error" class="tag" ref="label">{{ names[hovered] }}</span>

    <transition name="panel">
      <aside v-if="section" :key="section" :aria-label="info.title">
        <button class="back" @click="choose('reset')">
          <svg viewBox="0 0 24 24"><path d="m10 6-6 6 6 6m-6-6h16" /></svg>
          返回全景
        </button>
        <h1>{{ info.title }}</h1>
        <p v-if="info.intro">{{ info.intro }}</p>
        <div v-else class="links">
          <a v-for="item in info.links" :key="item[0]" :href="item[1]" target="_blank" rel="noopener">
            <img v-if="item[2]" :src="item[2]" alt="" />
            {{ item[0] }}
            <svg viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13" /></svg>
          </a>
        </div>
        <router-link class="more" :to="info.route" target="_blank" rel="noopener">
          {{ info.more }} <svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
        </router-link>
      </aside>
    </transition>

    <footer v-if="!error">
      <div class="instructions" v-show="!section">
        <svg viewBox="0 0 24 24">
          <rect x="5" y="2" width="14" height="20" rx="7" />
          <path d="M12 6v4" />
        </svg>
        <span class="mouse">拖动环绕 · 滚轮缩放</span>
        <span class="touch">单指环绕 · 双指缩放</span>
      </div>
      <nav aria-label="探索工作室">
        <button
          v-for="(item, id) in areas"
          :key="id"
          :aria-pressed="section === id"
          @click="choose(section === id ? 'reset' : id)"
        >
          <svg viewBox="0 0 24 24"><path :d="item.icon" /></svg>
          {{ item.label }}
        </button>
      </nav>
      <router-link v-show="!section" class="classic" to="/home" target="_blank" rel="noopener">
        浏览原首页
        <svg viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13" /></svg>
      </router-link>
    </footer>
  </main>
</template>

<script setup>
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { createStudio } from '../studio/scene'
import glaze from '../assets/img/glaze.jpg'
import data from '../assets/img/dataview.jpg'
import system from '../assets/img/Design-system.png'

const areas = {
  work: {
    label: '作品集',
    title: '精选作品',
    route: '/home',
    more: '浏览全部作品',
    icon: 'M5 4h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM12 18v3m-4 0h8',
    links: [
      ['Glaze Studio', '#/glaze', glaze],
      ['数据可视化平台', '#/visualized-data-platform', data],
      ['四格互联设计系统', '#/segi-design-system', system],
    ],
  },
  blog: {
    label: '博客',
    title: '设计笔记',
    route: '/blog',
    more: '查看全部文章',
    icon: 'M12 6C9 4 5 4 2 5v14c3-1 7-1 10 1 3-2 7-2 10-1V5c-3-1-7-1-10 1v14',
    links: [
      [
        'Design + Code 提升用户体验实践',
        'https://iodized-samba-a1b.notion.site/Design-Code-5d84a410128b425e8c561f6c292588ce',
      ],
      ['从需求到方案验证', 'https://iodized-samba-a1b.notion.site/1b2353a95d6a4790b28a69762645fc0d'],
      ['什么是设计资产数字化？', 'https://iodized-samba-a1b.notion.site/246c3e8a9ae240e092bab74c3a2e7678'],
    ],
  },
  play: {
    label: '创意代码',
    title: 'Code & Play',
    route: '/play',
    more: '更多创意代码',
    icon: 'M7 7l-5 5 5 5m10-10 5 5-5 5M14 4l-4 16',
    links: [
      ['Loading Kit', '#/loadingKit'],
      ['Text Anime Kit', '#/textKit'],
      ['自定义鼠标指针', '/WebDemo/鼠标指针准星/index.html'],
    ],
  },
  cat: {
    label: '关于我',
    title: 'Hi, I’m MobyTang.',
    route: '/About',
    more: '更多关于我',
    icon: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 6 0 0 1 16 0',
    intro: '朋友们叫我猫叔叔。我做交互设计、动效和前端开发，喜欢把设计稿里的想法变成可以亲手操作的体验。',
  },
}
const canvas = ref(null),
  tip = ref(null),
  label = ref(null)
const loaded = ref(false),
  warm = ref(true),
  hint = ref(true),
  error = ref(false)
const hovered = ref(null),
  section = ref(null),
  fullscreen = ref(false)
const canFullscreen = document.fullscreenEnabled
const info = computed(() => areas[section.value])
const names = computed(() => ({
  ...Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, v.label])),
  lamp: warm.value ? '切换到霓虹' : '切换到暖光',
  reset: '返回全景',
}))
let studio
function choose(id) {
  hint.value = false
  if (id === 'lamp') {
    warm.value = !warm.value
    studio?.setWarm(warm.value)
    return
  }
  section.value = areas[id] ? id : null
  studio?.focus(section.value)
}
function point(type, x, y) {
  const el = type === 'lamp' ? tip.value : label.value
  if (!el || (type === 'lamp' && (!hint.value || section.value))) return
  if (type === 'cursor') {
    x = Math.min(x + 14, innerWidth - 140)
    y = Math.min(y + 16, innerHeight - 56)
  }
  el.style.transform = 'translate3d(' + x + 'px,' + y + 'px,0)'
}
function key(e) {
  if (error.value || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'Escape' || e.key.toLowerCase() === 'r') choose('reset')
  if (e.key.toLowerCase() === 'l') choose('lamp')
}
async function expand() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await canvas.value.parentElement.requestFullscreen()
}
function syncFullscreen() {
  fullscreen.value = !!document.fullscreenElement
}
function fail() {
  error.value = true
  section.value = null
  studio?.dispose()
}
onMounted(() => {
  window.addEventListener('keydown', key)
  document.addEventListener('fullscreenchange', syncFullscreen)
  try {
    studio = createStudio(canvas.value, {
      initialWarm: warm.value,
      select: choose,
      point,
      hover: (id) => {
        hovered.value = id
      },
      failed: fail,
    })
    loaded.value = true
  } catch (e) {
    console.error('Studio preview', e)
    fail()
  }
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', key)
  document.removeEventListener('fullscreenchange', syncFullscreen)
  studio?.dispose()
})
</script>

<style scoped>
.studio {
  --accent: #65faff;
  position: fixed;
  inset: 0;
  color: #fff;
  isolation: isolate;
  background: #030409;
  overflow: hidden;
  user-select: none;
  font: 14px/1.45 -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
}
.studio.warm {
  --accent: #ffbc78;
}
canvas,
.status {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  touch-action: none;
  cursor: grab;
}
canvas:active {
  cursor: grabbing !important;
}
.status {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 18px;
  flex-direction: column;
  cursor: auto;
  background: #060713;
}
.status a {
  color: var(--accent);
}
button,
a {
  transition: background 0.22s, color 0.22s;
  cursor: pointer;
  color: inherit;
  text-decoration: none;
}
button:focus-visible,
a:focus-visible {
  outline: 2px solid var(--accent);
  outline-offset: 3px;
}
header,
footer {
  position: absolute;
  inset-inline: 0;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 clamp(18px, 3vw, 52px);
  pointer-events: none;
}
header {
  top: max(24px, env(safe-area-inset-top));
}
footer {
  bottom: max(24px, env(safe-area-inset-bottom));
  min-height: 50px;
}
button,
a,
nav,
.tools {
  pointer-events: auto;
}
.signature,
.tools,
.icon,
.mode,
nav,
nav button,
.instructions,
.classic,
.links a,
.back,
.more {
  display: flex;
  align-items: center;
  gap: 9px;
}
.signature {
  font-family: Helvetica, Arial, sans-serif;
  font-weight: 600;
  letter-spacing: -0.055em;
  font-size: 22px;
  color: #f4f5fd;
}
.signature svg {
  width: 31px;
}
.tools {
  gap: 6px;
}
.icon,
.mode {
  border-radius: 30px;
  height: 40px;
  color: #eeedf6;
  border: 1px solid #ffffff25;
  background: #0c0d16a3;
  backdrop-filter: blur(12px);
}
.mode {
  padding: 0 16px;
  font-weight: 500;
  font-size: 13px;
}
.mode i {
  border-radius: 50%;
  background: var(--accent);
  width: 7px;
  height: 7px;
  box-shadow: 0 0 9px var(--accent);
}
.icon {
  width: 40px;
  justify-content: center;
}
.icon:hover,
.mode:hover,
nav button:hover,
nav button[aria-pressed='true'] {
  background: #ffffff19;
  color: var(--accent);
}
svg[viewBox='0 0 24 24'] {
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linecap: round;
  stroke-linejoin: round;
  width: 19px;
  height: 19px;
}
.instructions,
.classic {
  color: #b2b3c3;
  font-size: 13px;
  letter-spacing: 0.02em;
  text-shadow: 0 2px 10px black;
}
.classic:hover,
.back:hover,
.links a:hover,
.signature:hover {
  color: var(--accent);
}
.classic svg {
  width: 15px;
}
nav {
  position: absolute;
  left: 50%;
  transform: translateX(-50%);
  border: 1px solid #ffffff28;
  padding: 5px;
  border-radius: 32px;
  gap: 1px;
  white-space: nowrap;
  background: #0d0e19b8;
  backdrop-filter: blur(22px);
  box-shadow: 0 5px 26px #0004;
}
nav button {
  height: 42px;
  justify-content: center;
  padding: 0 21px;
  border-radius: 24px;
  color: #eeeeff;
  font-weight: 500;
}
.tag,
.lamp-tip {
  position: absolute;
  top: 0;
  left: 0;
  white-space: nowrap;
  color: #fff;
  font-size: 12px;
  border-radius: 5px;
  padding: 6px 10px;
  background: #0a0b14e6;
  box-shadow: 0 0 0 1px #ffffff37;
  pointer-events: none;
}
.lamp-tip {
  --stem: 27px;
  margin: calc(-41px - var(--stem)) 0 0 -80px;
  pointer-events: auto;
  letter-spacing: 0.04em;
}
.lamp-tip:after {
  content: '';
  position: absolute;
  height: var(--stem);
  width: 1px;
  top: 100%;
  left: 80px;
  background: linear-gradient(#fff6, #ffdfaa);
}
.lamp-tip span {
  position: absolute;
  top: calc(100% + var(--stem) - 1px);
  left: 77px;
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: #ffdfa8;
  box-shadow: 0 0 0 5px #ffdb8926, 0 0 12px orange;
}
aside {
  position: absolute;
  right: 3vw;
  top: 48%;
  transform: translateY(-50%);
  width: min(345px, 41vw);
  max-height: calc(100% - 180px);
  padding: 25px;
  overflow: auto;
  border: 1px solid #ffffff29;
  border-radius: 23px;
  background: #0c0d17dd;
  backdrop-filter: blur(36px);
  box-shadow: 0 24px 110px #0007;
}
.back {
  color: #b2b2c4;
  font-size: 13px;
}
.back svg {
  width: 16px;
}
h1 {
  font-size: 27px;
  letter-spacing: -0.035em;
  margin: 20px 0 15px;
  font-weight: 650;
}
aside p {
  font-size: 15px;
  color: #cccede;
  line-height: 1.9;
}
.links a {
  padding: 15px 0;
  border-top: 1px solid #ffffff21;
}
.links img {
  width: 61px;
  height: 39px;
  object-fit: cover;
  border-radius: 5px;
}
.links svg {
  margin-left: auto;
  width: 15px;
  flex-shrink: 0;
}
.more {
  background: var(--accent);
  color: #090b11;
  font-weight: 600;
  justify-content: center;
  padding: 12px 0;
  border-radius: 10px;
  margin-top: 16px;
}
.more:hover {
  background: white;
}
.panel-enter-active {
  transition: opacity 0.4s 0.44s, translate 0.4s 0.44s;
}
.panel-leave-active {
  transition: opacity 0.19s;
}
.panel-enter-from,
.panel-leave-to {
  opacity: 0;
  translate: 0 12px;
}
.touch {
  display: none;
}
@media (pointer: coarse) {
  .instructions svg,
  .mouse {
    display: none;
  }
  .touch {
    display: inline;
  }
}
@media (max-width: 870px) {
  .instructions,
  .classic {
    display: none;
  }
}
@media (max-width: 759px) and (max-aspect-ratio: 103/100) {
  .lamp-tip {
    --stem: 28vw;
  }
  header {
    top: max(14px, env(safe-area-inset-top));
  }
  .signature {
    font-size: 18px;
    gap: 6px;
  }
  .signature svg {
    width: 25px;
  }
  .mode {
    height: 35px;
    padding: 0 12px;
  }
  .icon {
    height: 35px;
    width: 35px;
  }
  footer {
    bottom: max(16px, env(safe-area-inset-bottom));
  }
  nav {
    width: min(92vw, 414px);
    justify-content: space-evenly;
    border-radius: 22px;
    padding: 6px;
  }
  nav button {
    font-size: 12px;
    padding: 4px;
    flex: 1;
    gap: 4px;
    flex-direction: column;
    height: 54px;
    border-radius: 16px;
  }
  aside {
    inset: auto 4vw calc(max(16px, env(safe-area-inset-bottom)) + 78px);
    width: auto;
    transform: none;
    max-height: 37%;
    padding: 17px 20px;
  }
  h1 {
    font-size: 21px;
    margin: 7px 0;
  }
  .links a {
    padding: 7px 0;
    font-size: 13px;
  }
  .links img {
    width: 42px;
    height: 26px;
  }
  .more {
    margin-top: 7px;
    padding: 8px 0;
  }
  .classic,
  .instructions {
    display: flex;
    position: fixed;
    bottom: calc(max(16px, env(safe-area-inset-bottom)) + 90px);
    font-size: 12px;
  }
  .classic {
    right: 6vw;
  }
  .instructions {
    left: 6vw;
  }
}
@media (max-height: 530px) {
  header {
    top: 9px;
  }
  footer {
    bottom: 8px;
  }
  .signature {
    font-size: 15px;
  }
  nav {
    padding: 3px;
  }
  nav button {
    height: 32px;
    padding: 0 14px;
  }
  aside {
    max-height: calc(100% - 126px);
    padding: 14px 20px;
  }
  h1 {
    font-size: 21px;
    margin: 9px 0;
  }
  .links a {
    padding: 7px 0;
  }
}
@media (prefers-reduced-motion: reduce) {
  * {
    transition: none !important;
  }
}
</style>
