<template>
  <main class="studio" lang="zh-CN" :class="{ warm, viewing: section === 'work' }" aria-label="MobyTang 的 3D 工作室"
    @pointerdown="closeWeather">
    <canvas
      ref="canvas"
      :class="{ 'ipad-view': section === 'ipad', 'arcade-view': section === 'arcade' }"
      aria-label="拖动环绕工作室，滚轮或双指缩放，点击桌上的杯子切换饮品，点击主屏浏览作品集，点击竖屏、iPad 或游戏机查看对应屏幕，点击旋钮或灯条开关屏幕挂灯。"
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

    <header v-if="!error && (section === 'play' || section === 'arcade')" class="display-tools">
      <button class="mode" @click="choose('reset')">
        <svg viewBox="0 0 24 24"><path d="m10 6-6 6 6 6m-6-6h16" /></svg>
        返回全景
      </button>
      <button v-if="section === 'play'" class="mode" :aria-expanded="showCode" @click="showCode = !showCode">
        <svg viewBox="0 0 24 24"><path :d="areas.play.icon" /></svg>
        创意代码
      </button>
      <span v-else-if="section === 'arcade'" class="stick-hint">
        <template v-if="quest?.review">判断需求是否合理　<b class="attack">J</b> 采纳　<b class="skill">K</b> 驳回　<b class="pause">Esc</b> 暂停</template>
        <template v-else-if="quest?.cinematic">{{ quest.cinematic }}</template>
        <template v-else-if="quest?.mode === 'helper'">← → 选择助手　<b class="attack">J</b> 确定　<b class="pause">Esc</b> 取消</template>
        <template v-else-if="quest?.mode === 'playing' || quest?.mode === 'select'">
          方向键 / WASD　双击左右前冲　↓ 蹲下　<b class="attack">J</b> 攻击 / 确定　<b class="skill">K</b> 技能　<b class="jump">L</b> 跳跃 / 二段跳　<b class="pause">Esc</b> 暂停 / 取消
        </template>
        <template v-else>↑ ↓ 选择　<b class="attack">J</b> 确定　<b class="pause">Esc</b> {{ quest?.mode === 'paused' ? '继续' : '取消' }}</template>
      </span>
    </header>
    <header v-else-if="showCornerControls && !error && section !== 'ipad'">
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
      <details ref="weatherPanel" class="weather">
        <summary title="查看天气和定位设置">
          <time>北京时间 {{ clock.time }}</time>
          <span>·</span>
          {{ weather.place }} {{ weather.label }}
          <span v-if="weather.label">{{ weather.temperature }}°C</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
        </summary>
        <div class="forecast">
          <p v-if="weather.status" role="status">{{ weather.status }}</p>
          <template v-if="canLocate && weather.place === '深圳'">
            <p>允许定位后，将用大致经纬度向 Open-Meteo 查询当地天气。</p>
            <button :disabled="weather.locating" @click="weatherService.locate()">使用我的位置</button>
          </template>
          <a href="https://open-meteo.com/" target="_blank" rel="noopener">天气数据来自 Open-Meteo ↗</a>
        </div>
      </details>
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
      @click="choose('bar')"
    >
      <span></span>点击旋钮开关挂灯
    </button>
    <span v-show="hovered && !error" class="tag" ref="label">{{ names[hovered] }}</span>

    <div ref="floorMenu" class="sr-only" lang="en" hidden>
      <strong>Moby Tang</strong>
      <p>Product Manager/UE/UI/Developer</p>
      <button
        v-for="(text, id) in floorLinks" :key="id" :data-target="id"
        @focus="studio.highlightFloorLink(id)" @blur="studio.highlightFloorLink()" @click="choose(id)"
      >{{ text }}</button>
    </div>

    <ArcadeControls v-if="section === 'arcade' && deck" :layout="deck" :state="quest" :send="studio.arcadeInput" />
    <MonitorGallery
      v-if="section === 'work' && screenSize"
      :class="{ 'monitor-dark': darkMonitor }"
      :style="screenSize"
      @close="choose('reset')"
    />
    <div ref="terminal" class="projection terminal-screen" :inert="terminalReady ? null : ''">
      <CodeTerminal :focused="terminalReady" :projects="areas.play.links" @close="choose('reset')" />
    </div>
    <div ref="projection" v-show="projected === 'ipad'" class="projection" :inert="interactive ? null : ''">
      <TabletProfile v-if="projected === 'ipad'" :focused="interactive" />
    </div>
    <transition name="panel">
      <aside v-if="section === 'blog' || section === 'cat' || showCode" :key="section"
        :class="{ 'cat-panel': section === 'cat' }" :aria-label="info.title">
        <button class="back" @click="showCode ? showCode = false : choose('reset')">
          <svg viewBox="0 0 24 24"><path d="m10 6-6 6 6 6m-6-6h16" /></svg>
          {{ showCode ? '返回代码屏' : '返回全景' }}
        </button>
        <h1>{{ info.title }}</h1>
        <template v-if="section === 'cat'">
          <p><time datetime="2015-03-20">2015年3月20日</time>出生，<span>今年{{ age }}</span></p>
          <div class="cat-photos">
            <img src="../assets/img/xie-laoban.jpg" alt="蟹老板从毛毯里探出头" />
            <img src="../assets/img/xie-laoban-yawn.jpg" alt="蟹老板在毛毯里打哈欠" />
          </div>
        </template>
        <div v-else class="links">
          <a v-for="item in info.links" :key="item[0]" :href="item[1]" target="_blank" rel="noopener">
            {{ item[0] }}
            <svg viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13" /></svg>
          </a>
        </div>
        <router-link v-if="info.route" class="more" :to="info.route" target="_blank" rel="noopener">
          {{ info.more }} <svg viewBox="0 0 24 24"><path d="M4 12h16m-7-7 7 7-7 7" /></svg>
        </router-link>
      </aside>
    </transition>

    <footer v-if="!error && !section">
      <div v-if="showCornerControls" class="instructions">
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
          :disabled="item.disabled"
          :aria-pressed="section === id"
          @click="choose(section === id ? 'reset' : id)"
        >
          <svg viewBox="0 0 24 24"><path :d="item.icon" /></svg>
          {{ item.label }}
        </button>
        <button :aria-label="'换一杯，当前饮品为' + drink" @click="choose('drink')">
          <svg viewBox="0 0 24 24"><path d="M4 6h13v9a4 4 0 0 1-4 4H8a4 4 0 0 1-4-4ZM17 8h2a3 3 0 0 1 0 6h-2M3 22h15" /></svg>
          换一杯
        </button>
      </nav>
      <router-link v-if="showCornerControls" class="classic" to="/home" target="_blank" rel="noopener">
        浏览原首页
        <svg viewBox="0 0 24 24"><path d="M5 19 19 5M6 5h13v13" /></svg>
      </router-link>
    </footer>
  </main>
</template>

<script setup>
import { computed, ref, watch, onMounted, onBeforeUnmount } from 'vue'
import { useRoute } from 'vue-router'
import { monitorIsDark, watchDarkScheme } from '../studio/monitorTheme'
import { createStudio } from '../studio/scene'
import { catAge } from '../studio/catAge'
import { github, uiautoma } from '../studio/tabletContent.js'
import { beijingTime, watchWeather } from '../studio/weather'
import MonitorGallery from '../studio/MonitorGallery.vue'
import TabletProfile from '../studio/TabletProfile.vue'
import CodeTerminal from '../studio/CodeTerminal.vue'
import ArcadeControls from '../studio/quest/ArcadeControls.vue'

const showCornerControls = false
const floorLinks = { work: 'Portfolio', play: 'Projects', ipad: 'About me' }
const floorMenu = ref(null)
const deck = ref(null)
const quest = ref(null)
const areas = {
  work: {
    label: '作品集',
    icon: 'M5 4h14q2 0 2 2v10q0 2-2 2H5q-2 0-2-2V6q0-2 2-2ZM12 18v3m-4 0h8',
  },
  blog: {
    label: 'blog(开发中)',
    disabled: true,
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
      ['uiautoma.com', uiautoma, '通用 Agent 的 Computer Use（最近主要精力）'],
      ['UiPilot_tools', `${github}/UiPilot_tools`, '快速启动器（Win / Mac）'],
      ['xpath', `${github}/xpath`, 'Web / 桌面元素识别靶场集'],
      ['AnimeDemo', `${github}/AnimeDemo`, 'Web 动画'],
      ['Loading Kit', '#/loadingKit', '加载动画'],
      ['Text Anime Kit', '#/textKit', '文字动效'],
      ['自定义鼠标指针', '/WebDemo/鼠标指针准星/index.html', '准星'],
    ],
  },
  ipad: {
    label: 'iPad Pro',
    icon: 'M4 4h16q2 0 2 2v12q0 2-2 2H4q-2 0-2-2V6q0-2 2-2ZM9 17h6',
  },
  arcade: {
    label: '游戏机',
    icon: 'M5 3h14v12H5zM5 15l-2 5h18l-2-5M8 7h8v4H8z',
  },
  cat: {
    label: '关于我',
    title: '蟹老板',
    icon: 'M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0ZM4 21a8 6 0 0 1 16 0',
  },
}
const canvas = ref(null),
  tip = ref(null),
  label = ref(null)
const loaded = ref(false),
  warm = ref(true),
  barOn = ref(true),
  hint = ref(true),
  error = ref(false)
const hovered = ref(null),
  section = ref(null),
  fullscreen = ref(false)
const canFullscreen = document.fullscreenEnabled
const info = computed(() => areas[section.value])
const drink = ref('咖啡')
const names = computed(() => ({
  ...Object.fromEntries(Object.entries(areas).map(([k, v]) => [k, v.label])),
  play: '开发仓库',
  ipad: floorLinks.ipad,
  lamp: warm.value ? '切换到霓虹' : '切换到暖光',
  bar: barOn.value ? '关闭屏幕挂灯' : '打开屏幕挂灯',
  mouse: '移动鼠标',
  drink: drink.value + ' · 换一杯',
  straw: '弯折吸管',
  reset: '返回全景',
}))
const weatherPanel = ref(null)
const screenSize = ref(null)
const route = useRoute()
const prefersDark = ref(false)
const darkMonitor = computed(() => monitorIsDark(route.query.theme, prefersDark.value))
let stopTheme
const terminal = ref(null)
const projection = ref(null)
const projected = ref(null)
const settled = ref(false)
const showCode = ref(false)
const interactive = computed(() => settled.value && !showCode.value)
const terminalReady = computed(() => projected.value === 'play' && interactive.value)
const weather = ref({ place: '深圳', status: '正在获取天气…' })
const clock = ref(beijingTime())
const age = ref(catAge())
const canLocate = !!navigator.geolocation
let studio, weatherService, minuteTimer
function closeWeather(event) {
  if (weatherPanel.value && !weatherPanel.value.contains(event.target)) weatherPanel.value.open = false
}
function syncOutside() {
  const now = new Date()
  clock.value = beijingTime(now)
  age.value = catAge(now)
  studio.setOutside({ ...clock.value, ...weather.value })
  clearTimeout(minuteTimer)
  minuteTimer = setTimeout(syncOutside, 60000 - Date.now() % 60000)
}
function stopWeather() {
  clearTimeout(minuteTimer)
  document.removeEventListener('visibilitychange', syncOutside)
  weatherService?.dispose()
}
function choose(id) {
  hint.value = false
  if (id === 'drink') {
    drink.value = studio.nextDrink()
    return
  }
  if (id === 'bar') {
    barOn.value = !barOn.value
    studio?.setScreenBar(barOn.value)
    return
  }
  if (id === 'lamp') {
    warm.value = !warm.value
    studio?.setWarm(warm.value)
    return
  }
  showCode.value = false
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
  if (error.value || e.defaultPrevented || e.altKey || e.ctrlKey || e.metaKey || e.repeat) return
  if (e.key === 'Escape' && weatherPanel.value?.open) {
    weatherPanel.value.open = false
    return
  }
  if (e.key === 'Escape' && showCode.value) {
    showCode.value = false
    return
  }
  if (section.value === 'arcade' && e.key === 'Escape') return
  if (e.key === 'Escape' || e.key.toLowerCase() === 'r') choose('reset')
  if (section.value !== 'arcade' && e.key.toLowerCase() === 'l') choose('lamp')
}
async function expand() {
  if (document.fullscreenElement) await document.exitFullscreen()
  else await canvas.value.parentElement.requestFullscreen()
}
function syncFullscreen() {
  fullscreen.value = !!document.fullscreenElement
}
function fail() {
  floorMenu.value.hidden = true
  stopTheme?.()
  stopWeather()
  error.value = true
  projected.value = null
  showCode.value = false
  section.value = null
  studio?.dispose()
}
onMounted(() => {
  window.addEventListener('keydown', key)
  document.addEventListener('fullscreenchange', syncFullscreen)
  try {
    studio = createStudio(canvas.value, {
      initialWarm: warm.value,
      isDisabled: (id) => areas[id]?.disabled,
      select: choose,
      point,
      terminal: terminal.value,
      floorMenu: floorMenu.value,
      showDeck: (layout) => { deck.value = layout },
      showQuest: (state) => { quest.value = state },
      projection: projection.value,
      showPanel: (name, ready) => {
        projected.value = name
        settled.value = ready
      },
      screen: (size) => {
        screenSize.value = size
      },
      hover: (id) => {
        hovered.value = id
      },
      failed: fail,
    })
    stopTheme = watchDarkScheme(dark => { prefersDark.value = dark })
    watch(darkMonitor, dark => studio.setMonitorDark(dark), { immediate: true })
    syncOutside()
    document.addEventListener('visibilitychange', syncOutside)
    weatherService = watchWeather((value) => {
      weather.value = value
      syncOutside()
    })
    loaded.value = true
  } catch (e) {
    console.error('Studio preview', e)
    fail()
  }
})
onBeforeUnmount(() => {
  stopTheme?.()
  stopWeather()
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
  background: #000;
  overflow: hidden;
  user-select: none;
  font: 14px/1.45 -apple-system, BlinkMacSystemFont, 'PingFang SC', 'Noto Sans SC', sans-serif;
}
.studio.warm {
  --accent: #ffbc78;
}
.projection {
  position: absolute;
  left: 50%;
  top: 50%;
  transform: translate(-50%, -50%);
}
.projection[inert] { pointer-events: none; }
.terminal-screen[inert] { z-index: -1; }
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
.viewing canvas, .studio:has(.display-tools) canvas, .ipad-view {
  cursor: zoom-out !important;
}
.studio:has(.display-tools) canvas.arcade-view { cursor: pointer !important; }
.display-tools {
  z-index: 1;
  top: max(10px, env(safe-area-inset-top));
  padding: 0 14px;
}
.stick-hint {
  font-size: 13px;
  padding: 7px 12px;
  border-radius: 8px;
  background: #0c0d16b8;
}
.stick-hint .attack { color: #ff838e; }
.stick-hint .skill { color: #79f8af; }
.stick-hint .jump { color: #83bdff; }
.stick-hint .pause { color: #ffdb66; }
@media (pointer: coarse), (max-width: 620px), (max-height: 530px) {
  .stick-hint { display: none; }
}
.viewing header {
  z-index: 1;
}
@media (max-height: 570px), (min-aspect-ratio: 5/4) {
  .viewing header {
    display: none;
  }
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
.weather {
  position: absolute;
  top: calc(100% + 5px);
  left: clamp(18px, 3vw, 52px);
  pointer-events: auto;
  color: #cdd2e5;
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  text-shadow: 0 1px 5px #020411;
}
.weather summary {
  display: flex;
  align-items: center;
  gap: 5px;
  width: fit-content;
  cursor: pointer;
}
.weather summary::-webkit-details-marker {
  display: none;
}
.weather summary svg {
  width: 14px;
  height: 14px;
}
.weather[open] svg {
  transform: rotate(180deg);
}
.forecast {
  width: min(246px, 88vw);
  margin-top: 8px;
  padding: 14px 16px;
  border-radius: 16px;
  border: 1px solid #ffffff24;
  background: #0d1022eb;
  backdrop-filter: blur(18px);
}
.forecast p {
  margin: 0 0 10px;
}
.forecast button {
  display: block;
  color: var(--accent);
  margin-bottom: 10px;
}
.forecast a:hover, .weather summary:hover {
  color: var(--accent);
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
nav button:enabled:hover,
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
/* Keep the canvas destinations reachable by keyboard without a visible dock. */
nav:not(:focus-within) {
  clip-path: inset(50%);
  pointer-events: none;
}
nav:not(:focus-within) button {
  pointer-events: none;
}
nav button:disabled {
  cursor: default;
  opacity: 0.55;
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
  margin: calc(8px + var(--stem)) 0 0 -28px;
  pointer-events: auto;
  letter-spacing: 0.04em;
}
.lamp-tip:after {
  content: '';
  position: absolute;
  height: var(--stem);
  width: 1px;
  bottom: 100%;
  left: 28px;
  background: linear-gradient(#ffdfaa, #fff6);
}
.lamp-tip span {
  position: absolute;
  bottom: calc(100% + var(--stem) - 1px);
  left: 25px;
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
.cat-panel {
  max-height: 92%;
}
.cat-panel h1 {
  margin-bottom: 4px;
}
.cat-panel p span {
  white-space: nowrap;
}
.cat-photos {
  display: grid;
  grid-template-columns: minmax(0, 1fr);
  gap: 12px;
  margin-top: 16px;
}
.cat-photos img {
  width: 100%;
  aspect-ratio: 3 / 2;
  object-fit: cover;
  object-position: center 25%;
  border-radius: 12px;
}
@media (max-height: 650px), (max-width: 759px) and (max-aspect-ratio: 103/100) {
  .cat-photos {
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 8px;
    margin-top: 10px;
  }
}
.links a {
  padding: 15px 0;
  border-top: 1px solid #ffffff21;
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
    --stem: 6vw;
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
  .cat-panel {
    bottom: max(16px, env(safe-area-inset-bottom));
    max-height: 40%;
  }
  h1 {
    font-size: 21px;
    margin: 7px 0;
  }
  .links a {
    padding: 7px 0;
    font-size: 13px;
  }
  .more {
    margin-top: 7px;
    padding: 8px 0;
  }
  .classic,
  .instructions {
    display: flex;
    position: fixed;
    bottom: max(20px, env(safe-area-inset-bottom));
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
