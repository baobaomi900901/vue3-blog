import { ShapeGeometry, SphereGeometry } from 'three'
import { keyNames } from './quest/controller.mjs'

const ink = '#101327'
const paper = '#fff6da'
const trim = '#80ebe2'

// Work in print coordinates, 500 units per metre, with the controls on the left.
const printX = (x) => 520 + x * 500
const printY = (y) => 1540 - y * 500

function paintPanel(ctx, outline, side) {
  ctx.lineJoin = 'round'
  function fill(d, color, stroke, width) {
    const path = new Path2D(d)
    ctx.fillStyle = color
    ctx.fill(path, 'evenodd')
    if (stroke) {
      ctx.strokeStyle = stroke
      ctx.lineWidth = width
      ctx.stroke(path)
    }
  }
  function group(x, y, angle, draw, direction = 1) {
    ctx.save()
    ctx.translate(x, y)
    ctx.rotate(angle)
    ctx.scale(direction, 1)
    draw()
    ctx.restore()
  }
  function star(x, y, r) {
    group(x, y, 0, () => {
      ctx.scale(r / 10, r / 10)
      fill('M0 -12L3 -3 10 0 3 3 0 12 -3 3 -10 0 -3 -3Z', paper)
    })
  }
  function title(text, x, baseline, width, size, color) {
    ctx.font = '900 ' + size + 'px "Arial Black", "Microsoft YaHei", sans-serif'
    ctx.textAlign = 'center'
    ctx.fillStyle = ctx.strokeStyle = color
    ctx.lineWidth = size * 0.036
    ctx.save()
    ctx.translate(x, baseline)
    ctx.scale((width / ctx.measureText(text).width) * side, 1)
    ctx.strokeText(text, 0, 0)
    ctx.fillText(text, 0, 0)
    ctx.restore()
  }

  // KOF — angular lettering over a rising flame.
  fill('M0 0H840V1518H0Z', '#b41539')
  fill('M200 350L515 0 445 165 724 -35 601 122 850 7 540 307Z', '#fa4930')
  fill('M294 348L499 153 445 250 707 30 566 239 843 103 631 329Z', '#ffb120')
  group(582, 160, -0.14, () => {
    ctx.scale(0.88, 0.9)
    ctx.transform(1, 0, -0.24, 1, 0, 0)
    const letters = 'M-190 -78H-144V-16L-95 -78H-39L-103 -3 -48 73H-109L-144 14V73H-190Z ' +
      'M-37 -78H42L62 -58V51L40 73H-39L-59 53V-56Z M-14 -41V35H16V-41Z ' +
      'M73 -78H198L184 -38H121V-17H177L165 20H121V73H73Z'
    fill(letters, ink, ink, 20)
    fill(letters, paper)
  }, side)

  // Thunder fighter — swept wings, twin jets and a lightning trail.
  fill('M0 436L840 232V900H0Z', '#17236a')
  fill('M230 607L516 351 468 450 719 295 467 562 515 472 298 685Z', '#315fe0')
  fill('M241 630L501 409 442 506 575 455 309 686Z', '#18cbfc')
  star(413, 393, 22)
  star(666, 343, 15)
  star(765, 566, 24)
  group(502, 455, 0.69, () => {
    ctx.scale(0.84, 0.84)
    for (const dir of [-1, 1]) group(0, 0, 0, () => {
      fill('M24 68H72L49 192Z', '#ff5423')
      fill('M34 70H61L48 153Z', '#ffeb64')
      fill('M12 -70L143 48V90L74 57V88H26L7 55Z', paper, ink, 9)
      fill('M78 -6L139 50V78L81 45Z', '#ff3741')
      fill('M35 -51L64 -14V70H37Z', '#488bea', ink, 7)
      fill('M37 29H62V50H37Z', paper)
    }, dir)
    fill('M0 -178L27 -80V54L0 91 -27 54V-80Z', paper, ink, 9)
    fill('M0 -163L15 -103H-15Z', '#ff3741')
    fill('M0 -81Q25 -58 12 -12H-12Q-25 -58 0 -81', '#08caed', ink, 8)
    fill('M0 6L12 52 0 72 -12 52Z', '#ff3741')
  })
  group(685, 631, 0.245, () => title('雷霆战机', 0, 16, 207, 49, paper))

  // Metal Slug — tracked armour on a hazard-yellow field.
  fill('M0 543L840 760V1130H0Z', '#ffc129')
  fill('M0 875L437 708 169 897 605 766 193 1026H0Z', '#f7871b')
  group(275, 883, -0.21, () => {
    ctx.scale(0.86, 0.84)
    fill('M-120 -10H93L141 21 90 87H-93L-144 28Z', ink, ink, 12)
    for (const x of [-87, -29, 29, 87]) {
      group(x, 44, 0, () => fill('M-22 0a22 22 0 1 0 44 0a22 22 0 1 0 -44 0M-9 0a9 9 0 1 0 18 0a9 9 0 1 0 -18 0', '#9baf83'))
    }
    fill('M-67 -32L-42 -104H55L98 -38Z', '#aac16c', ink, 12)
    fill('M-24 -83H32V-63H-24Z', ink)
    fill('M-54 -72H-166V-86H-212V-31H-166V-45H-54Z', paper, ink, 11)
    fill('M-156 12L-112 -40H109L146 12Z', '#627f48', ink, 12)
    fill('M-108 -26H85L98 -14H-120Z', '#cfe888')
  })
  group(605, 839, -0.12, () => {
    title('METAL', 0, -7, 307, 89, ink)
    title('SLUG', 0, 73, 291, 98, ink)
  })

  // Peter Pan — a feathered cap and a trail of stardust.
  fill('M0 1090L840 915V1450H0Z', '#064548')
  fill('M220 1200Q354 1257 830 994Q577 1210 220 1224Z', '#14a892')
  fill('M405 1213Q691 1157 821 1026Q700 1174 405 1213Z', '#ffd84e')
  star(323, 1126, 25)
  star(387, 1101, 13)
  star(730, 1033, 32)
  star(743, 1182, 18)
  group(530, 1121, -0.16, () => {
    fill('M-157 53Q-91 36 -55 -51Q-20 -106 132 47L26 30Z', '#9ddb34', ink, 9)
    fill('M-38 14Q-42 -51 111 -107L77 -66 99 -70Q62 -14 -38 14Z', '#ff4141', ink, 7)
    fill('M-38 14L65 -75 -15 13Z', '#ffac3e')
    fill('M-136 26L-44 1 117 -9 92 47 -122 61Z', '#42bf55', ink, 10)
    fill('M-116 28L68 3 -63 36Z', '#d5fa51')
  })

  // Nintendo
  fill('M0 1190L840 1315V1518H0Z', '#e11937')
  group(523, 1377, 0.074, () => {
    fill('M-160 -60H160A60 60 0 0 1 160 60H-160A60 60 0 0 1 -160 -60Z', '#e11937', paper, 13)
    title('Nintendo', 0, 28, 361, 79, paper)
  })

  const dividers = new Path2D('M0 436L840 232M0 543L840 760M0 1090L840 915M0 1190L840 1315')
  const edge = new Path2D()
  for (const p of outline.getPoints()) edge.lineTo(printX(p.x), printY(p.y))
  edge.closePath()
  for (const [color, width] of [[ink, 34], [trim, 22]]) {
    ctx.strokeStyle = color
    ctx.lineWidth = width
    ctx.stroke(dividers)
    ctx.lineWidth = width * 2
    ctx.stroke(edge)
  }
}

function paintButtonSticker(ctx, label) {
  const wide = label === 'Esc'
  ctx.font = `900 ${wide ? 80 : 108}px Arial, sans-serif`
  const m = ctx.measureText(label)
  const x = 128 + (m.actualBoundingBoxLeft - m.actualBoundingBoxRight) / 2
  const y = 128 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2
  const margin = wide ? 12 : 16
  ctx.lineJoin = 'round'
  const outline = (radius, offset, color) => {
    ctx.lineWidth = radius * 2
    ctx.strokeStyle = color
    ctx.strokeText(label, x, y + offset)
  }

  // A narrow shaded lip sits just below the clear, die-cut film.
  outline(margin, 4, 'rgba(23, 17, 42, 0.36)')
  const rim = ctx.createLinearGradient(110, 128 - margin - m.actualBoundingBoxAscent / 2,
    146, y + margin)
  rim.addColorStop(0, 'rgba(255, 255, 255, 0.86)')
  rim.addColorStop(0.55, 'rgba(255, 255, 255, 0.42)')
  rim.addColorStop(1, 'rgba(255, 255, 255, 0.24)')
  outline(margin, 0, rim)
  // Cut out the middle so the cap colour shows through between the rim and ink.
  ctx.globalCompositeOperation = 'destination-out'
  outline(margin - 4, 0, '#000')
  ctx.globalCompositeOperation = 'source-over'
  outline(margin - 4, 0, 'rgba(255, 255, 255, 0.12)')
  ctx.fillStyle = '#fff'
  ctx.fillText(label, x, y)
}

export function addButtonDecals(s, buttons) {
  // Match the upper half of the domed cap. Project the lettering from above
  // so the sphere's UV seam doesn't cut through the middle of a key.
  const dome = new SphereGeometry(1, 28, 9, 0, Math.PI * 2, 0, Math.PI / 2)
  const { position, uv } = dome.attributes
  for (let i = 0; i < position.count; i++) {
    uv.setXY(i, (1 + position.getX(i)) / 2, (1 - position.getZ(i)) / 2)
  }
  for (const { cap, action } of buttons) {
    const map = s.texture(256, 256, ctx => paintButtonSticker(ctx, keyNames[action]))
    const film = s.basic(0xffffff, 0xffffff, {
      map, transparent: true, opacity: 0.72, depthWrite: false,
    })
    const decal = s.mesh(cap, dome, film, 0, 0.0883, 0)
    decal.scale.set(0.08, 0.014, 0.08)
    decal.raycast = () => {}
  }
}

export function addArcadeArt(s, cabinet, outline) {
  // Both faces follow the moulded outline. Reverse only the type on the far side.
  const size = 1024
  const offsetX = (side) => (side === 1 ? 92 : 1116)
  const offsetY = 265
  const map = s.texture(size, size, (ctx) => {
    ctx.scale(size / 2048, size / 2048)
    for (const side of [1, -1]) {
      ctx.save()
      ctx.translate(offsetX(side), offsetY)
      ctx.beginPath()
      ctx.rect(0, 0, 840, 1518)
      ctx.clip()
      paintPanel(ctx, outline, side)
      ctx.restore()
    }
  })
  const vinyl = s.mat(0xb8c4da, 0xe2ded9, {
    map, emissiveMap: map, emissive: 0xffffff, emissiveIntensity: 0.24, roughness: 0.58,
  })
  for (const side of [1, -1]) {
    const face = new ShapeGeometry(outline)
    const { position, uv } = face.attributes
    for (let i = 0; i < position.count; i++) {
      const u = offsetX(side) + printX(position.getX(i))
      const v = offsetY + printY(position.getY(i))
      uv.setXY(i, u / 2048, 1 - v / 2048)
    }
    if (side === -1) {
      face.index.array.reverse()
      face.computeVertexNormals()
    }
    s.mesh(cabinet, face.rotateY(Math.PI / 2), vinyl, side * 0.659)
  }
}
