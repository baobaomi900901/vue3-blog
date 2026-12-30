export const agentCost = 1024

export const roles = [
  { id: 'designer', name: '设计师', tint: '#ff829b', skill: '改稿', effect: '多种技能改稿' },
  { id: 'dev', name: '程序员', tint: '#56ddff', skill: 'debug', effect: 'debug' },
  { id: 'pm', name: '产品经理', tint: '#ffcf62', skill: '评审', effect: '评审需求' },
  { id: 'ai', name: 'AI 探索者', tint: '#64ffbf', skill: 'ai助手', effect: 'ai助手' },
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

export function beginCast(run, targets, helper = 'agent') {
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
  } else if (run.role === 'ai') {
    run.helper = helper
    run.agent = 6
    run.agents = [0, 1, 2].map(id => ({ id, reload: 0, done: 0, fire: 0, target: null }))
    if (helper === 'crawler') {
      const p = run.player
      const x = p.x + p.w / 2
      // An airborne cast deploys on the nearest surface below the player.
      const surface = run.platforms.filter(s => s.y >= p.y + p.h && x >= s.x && x <= s.x + s.w)
        .sort((a, b) => a.y - b.y)[0]
      const left = Math.max(run.cameraX, surface.x)
      const right = Math.min(run.cameraX + 384, surface.x + surface.w)
      const dir = right - x >= 112 ? 1 : x - left >= 112 ? -1 : p.dir
      const nestX = Math.max(left + 45, Math.min(right - 45, x + dir * 66))
      cast.nest = { x: nestX, y: surface.y - 7, dir }
    } else arrangeAgents(run, targets, 0)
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
  if (cast.nest) {
    for (const bot of run.agents) {
      const age = Math.max(0, cast.age - introEnd - bot.id * 0.045)
      const crawl = Math.min(1, age / 0.5)
      const lift = Math.min(1, Math.max(0, age - 0.5) / 0.41)
      bot.phase = lift ? 'fly' : 'crawl'
      bot.x = cast.nest.x + (bot.id - 1) * (18 + 16 * crawl + 16 * lift) + cast.nest.dir * 25 * (crawl - 1)
      bot.y = cast.nest.y - lift ** 2 * (bot.id === 1 ? 76 : 51)
    }
  }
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

function steerCrawler(run, bot, dt) {
  const target = run.agent > 0.35 ? bot.target : null
  const side = bot.id - 1
  const p = run.player
  const x = target ? target.x + target.w / 2 + side * target.w / 2 : p.x + p.w / 2 + side * 32
  const y = target ? target.y + (side ? target.h * 0.38 : -3) : Math.max(98, p.y - (side ? 28 : 44))
  const dx = Math.max(run.cameraX + 9, Math.min(run.cameraX + 375, x)) - bot.x
  const dy = y - bot.y
  const distance = Math.hypot(dx, dy)
  const travel = bot.phase === 'cling' && target ? distance : 450 * dt
  const fraction = distance > travel ? travel / distance : 1
  bot.x += dx * fraction
  bot.y += dy * fraction
  bot.phase = target && fraction === 1 ? 'cling' : 'fly'
}

// Prefer a separate live target for each drone. All three can focus on Deadline.
export function arrangeAgents(run, targets, dt) {
  const crawler = run.helper === 'crawler'
  const p = run.player
  const x = Math.max(run.cameraX + 70, Math.min(run.cameraX + 314, p.x + p.w / 2))
  const assigned = new Set()
  for (const bot of run.agents) {
    if (!crawler) {
      bot.x = x + (bot.id - 1) * 46
      bot.y = Math.max(166, p.y - 52) - (bot.id === 1 ? 24 : 0)
    }
    for (const key of ['fire', 'done', 'reload']) bot[key] = Math.max(0, bot[key] - dt)
    if (!crawler && bot.target?.hp === 0) bot.done = 0.55
    if (!targets.includes(bot.target)) {
      bot.target = null
      if (crawler) bot.phase = 'fly'
    }
    if (bot.target) assigned.add(bot.target)
  }
  for (const bot of run.agents) {
    if (bot.done || bot.target) continue
    bot.target = run.boss || targets.find(t => !assigned.has(t)) || (crawler && targets[0]) || null
    if (bot.target) assigned.add(bot.target)
  }
  if (crawler) for (const bot of run.agents) steerCrawler(run, bot, dt)
}
