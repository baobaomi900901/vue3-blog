<template>
  <section class="controls" aria-label="MOBY QUEST 街机操作" :style="{ '--pitch': layout.pitch + 'px' }"
    @contextmenu.prevent @pointerup="release" @pointercancel="release" @lostpointercapture="release">
    <span class="sr-only" role="status">{{ announcement }}</span>
    <div class="stick" role="group" aria-label="拖动摇杆或按住箭头"
      :style="position(layout.stick)" @pointerdown.prevent="grab" @pointermove="drag">
      <button v-for="(label, action) in directions" :key="action" type="button" :disabled="!!state.cinematic"
        :class="action" :aria-label="label" :data-action="action" @click="activate($event, action)">
        <svg viewBox="0 0 24 24" aria-hidden="true"><path d="m9 5 7 7-7 7" /></svg>
      </button>
    </div>
    <button v-for="(point, action) in layout.caps" :key="action" type="button" :disabled="!!state.cinematic"
      class="cap" :style="position(point)"
      :aria-label="keyNames[action] + ' ' + labels[action]" :title="labels[action]"
      @pointerdown.prevent="press($event, action)" @click="activate($event, action)" />
  </section>
</template>

<script setup>
import { computed } from 'vue'
import { keyNames } from './controller.mjs'
import { agentCost, roles } from './skills.mjs'

const props = defineProps({
  layout: { type: Object, required: true },
  state: { type: Object, required: true },
  send: { type: Function, required: true },
})
const directions = { left: '向左', right: '向右', down: '下蹲' }
const labels = computed(() => ({
  attack: props.state.review ? '采纳' : props.state.mode === 'playing' ? '攻击' : '确定',
  skill: props.state.review ? '驳回' : '技能',
  jump: '跳跃',
  pause: props.state.mode === 'playing' ? '暂停' : props.state.mode === 'paused' ? '继续' : '取消',
}))
const announcement = computed(() => {
  const { mode, role, choice, score, review } = props.state
  if (mode === 'select') return '左右切换身份，J 开始，Esc 返回全景。已选' + roles.find(r => r.id === role).name
  if (props.state.cinematic) return props.state.cinematic
  if (mode === 'helper') return `左右选择助手，J 确定，Esc 取消。助战结束扣 ${agentCost} 分。已选` + ['agent代理', '爬虫'][choice]
  if (review) return '需求评审。' + review + '  J 采纳，K 驳回'
  if (mode === 'playing') return '方向键或 WASD 移动，双击左右前冲，向下蹲，J 连发，K 技能，L 或 W 跳跃，空中再跳一次可二段跳，按住下再按 L 跳下平台，Esc 暂停'
  if (mode === 'paused') return '已暂停。' + ['继续', '重新选角'][choice]
  const menu = mode === 'won' ? ['查看作品集', '再玩一次', '重新选角'] : ['重试', '重新选角']
  return (mode === 'won' ? '上线成功' : '挑战结束') + '，得分 ' + score + '。' + menu[choice]
})
const position = ({ x, y }) => ({ left: x + 'px', top: y + 'px' })

function press(e, action) {
  if (e.button !== 0) return
  e.currentTarget.setPointerCapture(e.pointerId)
  props.send(e.pointerId, [action])
}
function release(e) {
  props.send(e.pointerId, [])
}
function activate(e, action) {
  // Keyboard and assistive clicks have no corresponding pointerdown.
  if (e.detail !== 0) return
  props.send('click', [action])
  props.send('click', [])
}
function grab(e) {
  const action = e.target.closest('button')?.dataset.action
  if (action) return press(e, action)
  if (e.button !== 0) return
  e.currentTarget.setPointerCapture(e.pointerId)
  drag(e)
}
function drag(e) {
  if (!e.currentTarget.hasPointerCapture(e.pointerId)) return
  const { stick, pitch } = props.layout
  const dx = e.clientX - stick.x
  const dy = e.clientY - stick.y
  const actions = []
  if (Math.abs(dx) > pitch * 0.19 && Math.abs(dx) > Math.abs(dy) * 0.52) {
    actions.push(dx < 0 ? 'left' : 'right')
  }
  if (Math.abs(dy) > pitch * 0.28 && Math.abs(dy) > Math.abs(dx) * 0.65) {
    actions.push(dy < 0 ? 'up' : 'down')
  }
  props.send(e.pointerId, actions)
}
</script>

<style scoped>
.controls {
  position: absolute;
  inset: 0;
  pointer-events: none;
  --size: clamp(36px, calc(var(--pitch) * 0.68), 90px);
  --reach: max(40px, calc(var(--pitch) * 0.8));
}
.stick, button {
  position: absolute;
  translate: -50% -50%;
  touch-action: none;
  pointer-events: auto;
  -webkit-tap-highlight-color: transparent;
}
button {
  border-radius: 50%;
  cursor: pointer;
  width: var(--size);
  height: var(--size);
  display: grid;
  place-items: center;
  color: white;
}
.cap {
  background: transparent;
  border: 0;
}
button:focus-visible { outline: 2px solid #84ffff; }
button:active { color: #fff5aa; }
.stick { width: calc(var(--reach) * 2.5); height: var(--reach); cursor: grab; }
.stick:active { cursor: grabbing; }
.stick button {
  top: 50%;
  left: 50%;
  width: max(40px, var(--size));
  height: max(40px, var(--size));
}
.stick svg {
  fill: none;
  stroke: currentColor;
  stroke-width: 3;
  stroke-linecap: round;
  stroke-linejoin: round;
  width: 44%;
  filter: drop-shadow(0 1px 3px #000);
  pointer-events: none;
}
.stick .left { margin-left: calc(-1 * var(--reach)); rotate: 180deg; }
.stick .right { margin-left: var(--reach); }
.stick .down { margin-top: var(--reach); rotate: 90deg; }
</style>
