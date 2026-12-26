import portrait from '../assets/mobytang-portrait.jpg'
import icon from '../assets/uiautoma.png'
import { githubPath, pages, signaturePath } from './tabletContent'

const ink = '#080a0e'
const blue = '#214fe4'
const sans = '"PingFang SC", "Microsoft YaHei", "Noto Sans SC", system-ui, sans-serif'

// Use a 1000-unit screen so 10 units here match 1cqw in TabletProfile.
function drawAbout(ctx, width, height) {
  const about = pages[0]
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, width, height)
  ctx.scale(width / 1000, width / 1000)
  ctx.textBaseline = 'middle'
  ctx.fillStyle = '#dfe3ea'
  for (const y of [97, 648]) ctx.fillRect(60, y, 880, 1.5)
  ctx.fillStyle = '#414958'
  ctx.font = '19px ' + sans
  ctx.fillText('← 返回', 60, 49)
  let right = 940
  ctx.textAlign = 'right'
  for (const page of [...pages].reverse()) {
    ctx.font = (page === about ? '600 ' : '') + '20.5px ' + sans
    ctx.fillStyle = page === about ? ink : '#556074'
    ctx.fillText(page.label, right, 49)
    const size = ctx.measureText(page.label).width
    if (page === about) {
      ctx.fillStyle = blue
      ctx.fillRect(right - size, 94, size, 4)
    }
    right -= size + 46
  }
  ctx.textAlign = 'left'
  ctx.font = '600 16px monospace'
  ctx.fillText(about.id.toUpperCase(), 60, 160)
  pages.forEach((page, i) => {
    ctx.fillStyle = page === about ? blue : '#d3dcfa'
    ctx.fillRect(124 + 28 * i, 158, 23, 4)
  })
  ctx.fillStyle = ink
  ctx.font = '700 50px ' + sans
  ctx.fillText(about.title, 60, 228, 485)
  ctx.font = '20.8px ' + sans
  let y = 304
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
  ctx.fillText('GitHub ↗', 95, 696)
  ctx.fillText('uiautoma.com ↗', 260, 696)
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
  const map = s.texture(1320, 984, drawAbout)
  const ctx = map.image.getContext('2d')
  // Only refresh the texture as the two local assets arrive, even in reduced motion.
  function load(url, draw) {
    const img = new Image()
    img.onload = () => {
      ctx.save()
      draw(img)
      ctx.restore()
      map.needsUpdate = true
      requestFrame()
    }
    map.addEventListener('dispose', () => { img.onload = null })
    img.src = url
  }
  load(icon, img => ctx.drawImage(img, 225, 683, 26, 26))
  load(portrait, img => {
    const diameter = 293
    const size = img.naturalHeight / 1.25
    ctx.beginPath()
    ctx.arc(940 - diameter / 2, 373, diameter / 2, 0, Math.PI * 2)
    ctx.clip()
    ctx.drawImage(img, (img.naturalWidth - size) / 2, (img.naturalHeight - size) * .09,
      size, size, 940 - diameter, 373 - diameter / 2, diameter, diameter)
  })
  return map
}
