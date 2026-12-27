<script setup>
import { nextTick, ref, watch } from 'vue'

const props = defineProps({
  focused: Boolean,
  projects: { type: Array, required: true },
})
const emit = defineEmits(['close'])
const list = ref(null)
const selected = ref(0)

// Keep keyboard focus on a real link so Enter uses the browser's native navigation.
function select(index) {
  const link = list.value?.children[index]
  if (!link || !props.focused) return
  selected.value = index
  link.focus({ preventScroll: true })
  link.scrollIntoView({ block: 'nearest' })
}

watch(() => props.focused, async ready => {
  if (!ready) return
  // Wait until the screen wrapper is no longer inert.
  await nextTick()
  select(selected.value)
}, { immediate: true })

function move(step) {
  const count = props.projects.length
  select((selected.value + step + count) % count)
}

function key(event) {
  if (event.altKey || event.ctrlKey || event.metaKey || event.isComposing) return
  if (event.key === 'ArrowUp' || event.key === 'ArrowDown') {
    event.preventDefault()
    move(event.key === 'ArrowUp' ? -1 : 1)
  } else if (event.key === 'Escape') {
    event.preventDefault()
    emit('close')
  } else if (event.key === 'Enter' && event.repeat) {
    event.preventDefault()
  }
}
</script>

<template>
  <section class="terminal" aria-label="PowerShell 项目选择器" @keydown.stop="key">
    <div class="title">
      <svg viewBox="0 0 24 20" aria-hidden="true">
        <path fill="#458fff" d="M4 1h19l-3 18H1z" />
        <path fill="none" stroke="#fff" stroke-width="1.8" d="m8 5 5 5-7 5m6 0h5" />
      </svg>
      PowerShell
    </div>
    <div class="output" @click="select(selected)">
      <div class="prompt"><b>PS</b> C:\Users\moby\Desktop&gt; <code>cd_</code></div>
      <div id="project-question"><b>?</b> 请选择你要打开的项目:</div>
      <div id="project-hint">（按 ↑/↓ 选择，回车在新标签页打开）</div>
      <nav ref="list" aria-labelledby="project-question" aria-describedby="project-hint">
        <a v-for="([name, href, note], index) in projects" :key="href"
          :href="href" target="_blank" rel="noopener noreferrer"
          :tabindex="selected === index ? 0 : -1" :aria-current="selected === index ? 'true' : null"
          @focus="selected = index" @pointermove="index !== selected && select(index)" @click.stop="selected = index">
          <span aria-hidden="true">{{ selected === index ? '»' : '' }}</span>
          <strong>{{ name }}</strong>
          <span v-if="note" class="note"><span aria-hidden="true">#</span> {{ note }}</span>
        </a>
      </nav>
    </div>
  </section>
</template>

<style scoped>
.terminal {
  --mint: #63f0cc;
  --dim: #a1b2cd;
  background: #0b101b;
  color: #e1eaf7;
  container-type: inline-size;
  width: 100%;
  height: 100%;
  display: grid;
  grid-template-rows: auto minmax(0, 1fr);
  font-family: "Cascadia Mono", Consolas, "SFMono-Regular", "Microsoft YaHei", "PingFang SC", monospace;
}
.title, .output {
  font-size: clamp(12px, 3.5cqw, 18px);
}
.title {
  display: flex;
  align-items: center;
  gap: .6em;
  padding: 0 4cqw;
  min-height: max(34px, 10cqw);
  background: #151d2c;
  border-bottom: 1px solid #283349;
  font-weight: 600;
}
.title svg { width: 1.45em; }
.output {
  padding: 4.5cqw;
  overflow: auto;
  overscroll-behavior: contain;
  scrollbar-width: thin;
  scrollbar-color: #39455d transparent;
  line-height: 1.42;
  letter-spacing: -.015em;
  overflow-wrap: anywhere;
}
b { color: var(--mint); }
.prompt { margin-bottom: .55em; }
code { font: inherit; color: #ffcf77; white-space: nowrap; }
#project-question { font-weight: 600; }
#project-hint { margin-left: .65em; color: var(--dim); }
nav { margin: .4em -2cqw 0; }
nav a {
  display: grid;
  grid-template-columns: 1.15em 38% minmax(0, 1fr);
  align-items: first baseline;
  padding: .2em 1.75cqw;
  min-height: 26px;
  color: inherit;
  text-decoration: none;
}
nav a[aria-current] { background: #133139; color: var(--mint); outline: none; }
strong { font-weight: 500; padding-right: .5em; }
[aria-current] strong { font-weight: 700; }
.note {
  display: grid;
  grid-template-columns: 1.15em minmax(0, 1fr);
  align-items: first baseline;
  color: #89bba8;
}
@media (pointer: coarse) {
  nav a { min-height: 36px; }
}
</style>
