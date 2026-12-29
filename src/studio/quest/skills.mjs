export const roles = [
  { id: 'designer', name: '设计师', tint: '#ff829b', skill: '改稿', title: '甲方需求', effect: '六种甲方需求，随机抽一条' },
  { id: 'dev', name: '程序员', tint: '#56ddff', skill: '清屏', title: '终端清屏', effect: '输入 cls 清除小怪和敌弹' },
  { id: 'pm', name: '产品经理', tint: '#ffcf62', skill: '评审', title: '需求评审', effect: '抓取怪物，采纳或驳回' },
  { id: 'ai', name: 'AI 探索者', tint: '#64ffbf', skill: '集群', title: 'Agent 集群', effect: '派出三台机器人协同攻击' },
]
export const designs = ['logo', 'breath', 'luxury', 'rainbow', 'focus', 'v1']
const briefs = ['能不能加个 AI？', '今天就能上线吗？', '参考一下微信', '先做出来看看', '加个一键撤销', '多弹几个提示窗', '不用登录就能试用']

export const introEnd = 0.44
export const castEnd = 1.44
export const reviewAt = 0.96

// Draw without replacement so players see all six requests before a repeat.
function nextDesign(run) {
  if (!run.requests.length) run.requests = [...designs]
  const i = Math.floor(Math.random() * run.requests.length)
  return run.requests.splice(i, 1)[0]
}

export function beginCast(run, targets) {
  const cast = { age: 0, targets, waiting: false, decision: null }
  run.cast = cast
  run.skillCooldown = run.skillDuration
  if (run.role === 'designer') {
    cast.variant = nextDesign(run)
    if (cast.variant === 'focus') cast.targets = targets.slice(0, 1)
    if (cast.variant === 'logo') {
      cast.targets = targets.filter(e => Math.hypot(e.x - targets[0].x, e.y - targets[0].y) <= 128)
    }
  } else if (run.role === 'pm') {
    cast.brief = briefs[Math.floor(Math.random() * briefs.length)]
    cast.targets = targets.slice(0, 2)
  } else if (run.role === 'ai') {
    run.agent = 6
    run.agents = [0, 1, 2].map(id => ({ id, reload: 0, done: 0, fire: 0, target: null }))
    arrangeAgents(run, targets, 0)
  }
}

export function advanceCast(run, decision, dt) {
  const cast = run.cast
  if (cast.waiting) {
    if (decision !== 'accept' && decision !== 'reject') return
    cast.decision = decision
    cast.waiting = false
  }
  cast.age += dt
  if (run.role === 'pm' && !cast.decision && cast.age >= reviewAt) {
    cast.age = reviewAt
    cast.waiting = true
  }
  // Only the scenery and poses advance in slow motion. Collision targets stay locked.
  run.time += dt * 0.14
}

export function feedback(run, text) {
  run.feedback = { text, ttl: 1.08 }
}

// Prefer a separate live target for each drone. All three can focus on Deadline.
export function arrangeAgents(run, targets, dt) {
  const p = run.player
  const x = Math.max(run.cameraX + 70, Math.min(run.cameraX + 314, p.x + p.w / 2))
  const assigned = new Set()
  for (const bot of run.agents) {
    bot.x = x + (bot.id - 1) * 46
    bot.y = Math.max(166, p.y - 52) - (bot.id === 1 ? 24 : 0)
    for (const key of ['fire', 'done', 'reload']) bot[key] = Math.max(0, bot[key] - dt)
    if (bot.target?.hp === 0) bot.done = 0.55
    if (!targets.includes(bot.target)) bot.target = null
    if (bot.target) assigned.add(bot.target)
  }
  for (const bot of run.agents) {
    if (bot.done || bot.target) continue
    bot.target = run.boss || targets.find(t => !assigned.has(t)) || null
    if (bot.target) assigned.add(bot.target)
  }
}
