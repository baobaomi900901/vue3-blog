import portrait from '../assets/mobytang-portrait.jpg'
import icon from '../assets/uiautoma.png'
import { githubPath, pages, signaturePath } from './tabletContent'
import { watchDarkScheme } from './monitorTheme'

// Match the screen colours in TabletProfile during camera transitions.
const light = { surface: '#fff', ink: '#080a0e', blue: '#214fe4', rule: '#dfe3ea' }
const dark = { surface: '#121419', ink: '#f1f3f8', blue: '#8dafff', rule: '#343a46' }
const sans = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'

// Use a 1000-unit screen so 10 units here match 1cqw in TabletProfile.
function drawAbout(ctx, width, height, { surface, ink, blue, rule }) {
  const about = pages[0]
  ctx.fillStyle = surface
  ctx.fillRect(0, 0, width, height)
  ctx.scale(width / 1000, width / 1000)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = rule
  ctx.fillRect(60, 81, 880, 1.5)
  ctx.fillRect(60, 648, 880, 1.5)
  ctx.fillStyle = blue
  pages.forEach((page, i) => {
    ctx.globalAlpha = page === about ? 1 : .2
    ctx.fillRect(60 + 28 * i, 39, 23, 4)
  })
  ctx.globalAlpha = 1
  ctx.font = '600 16px monospace'
  ctx.fillText(about.id.toUpperCase(), 60 + 28 * pages.length + 6, 41)
  ctx.fillStyle = ink
  ctx.font = '700 50px ' + sans
  ctx.fillText(about.title, 60, 160, 485)
  ctx.font = '20.8px ' + sans
  let y = 236
  for (const paragraph of about.paragraphs) {
    let line = ''
    for (const word of paragraph.match(/[a-zA-Z]+(?: [a-zA-Z]+)*|./gu)) {
      if (ctx.measureText(line + word).width > 537 && !/^[，。]/.test(word)) {
        ctx.fillText(line, 60, y)
        y += 37
        line = ''
      }
      line += word
    }
    ctx.fillText(line, 60, y)
    y += 56
  }
  ctx.font = '500 18.7px system-ui, sans-serif'
  ctx.fillText('GitHub', 95, 696)
  ctx.fillText('uiautoma.com', 234, 696)
  ctx.save()
  ctx.translate(60, 683)
  ctx.scale(.1, .1)
  ctx.fill(new Path2D(githubPath))
  ctx.restore()
  ctx.save()
  ctx.translate(790, 672)
  ctx.scale(1.25, 1.25)
  ctx.lineWidth = 2.2
  ctx.strokeStyle = ink
  ctx.stroke(new Path2D(signaturePath))
  ctx.restore()
}

export function createTabletPreview(s, requestFrame) {
  let map, prefersDark
  const logo = new Image()
  const photo = new Image()
  function draw(ctx, width, height) {
    ctx.save()
    drawAbout(ctx, width, height, prefersDark ? dark : light)
    if (logo.naturalWidth) ctx.drawImage(logo, 199, 683, 26, 26)
    if (photo.naturalHeight) {
      const diameter = 293
      const size = photo.naturalHeight / 1.25
      ctx.beginPath()
      ctx.arc(940 - diameter / 2, 365, diameter / 2, 0, Math.PI * 2)
      ctx.clip()
      ctx.drawImage(photo, (photo.naturalWidth - size) / 2, (photo.naturalHeight - size) * .09,
        size, size, 940 - diameter, 365 - diameter / 2, diameter, diameter)
    }
    ctx.restore()
  }
  function refresh() {
    const canvas = map.image
    draw(canvas.getContext('2d'), canvas.width, canvas.height)
    map.needsUpdate = true
    requestFrame()
  }
  const stopTheme = watchDarkScheme(value => {
    prefersDark = value
    if (map) refresh()
  })
  map = s.texture(1320, 984, draw)
  logo.onload = photo.onload = refresh
  logo.src = icon
  photo.src = portrait
  map.addEventListener('dispose', () => {
    stopTheme()
    logo.onload = photo.onload = null
  })
  return map
}
