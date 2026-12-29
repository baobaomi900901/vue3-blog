import assert from 'node:assert/strict'
import test from 'node:test'
import { Mesh, Raycaster, Vector3 } from 'three'
import { catBody } from '../src/studio/catBody.js'

const poses = ['sit', 'sleep', 'stretch'].map(catBody)
const indices = poses[0].index.array
const count = poses[0].attributes.position.count

test('the torso and both hind paws form one closed surface in every pose', () => {
  for (const pose of poses) {
    assert.deepEqual(pose.index.array, indices)
    assert.equal(pose.attributes.position.count, count)
  }
  const neighbors = Array.from({ length: count }, () => new Set())
  for (let i = 0; i < indices.length; i += 3) {
    const [a, b, c] = indices.subarray(i, i + 3)
    for (const [from, to] of [[a, b], [b, c], [c, a]]) {
      assert.ok(!neighbors[from].has(to), 'duplicate directed edge')
      neighbors[from].add(to)
    }
  }
  const connected = new Set([0])
  for (const from of connected) {
    for (const to of neighbors[from]) {
      assert.ok(neighbors[to].has(from), 'open edge')
      connected.add(to)
    }
  }
  assert.equal(connected.size, count)
})

test('the seated haunches rest on the cushion on both sides of the spine', () => {
  const body = new Mesh(poses[0])
  const ray = new Raycaster(new Vector3(), new Vector3(0, 1, 0))
  // The cushion is 5–6 mm above the local origin under the rump.
  for (const z of [-0.25, -0.2, -0.16]) {
    for (const x of [-0.14, -0.08, 0.08, 0.14]) {
      ray.ray.origin.set(x, -0.1, z)
      const [hit] = ray.intersectObject(body)
      assert.ok(hit && hit.point.y >= 0 && hit.point.y <= 0.006, `Seat contact at x=${x}, z=${z}`)
    }
  }
})

test('both exposed hind paws have three rounded toes when seated and stretching', () => {
  const ray = new Raycaster(new Vector3(), new Vector3(0, 0, -1))
  for (const [geometry, center] of [[poses[0], 0.222], [poses[2], 0.165]]) {
    const body = new Mesh(geometry)
    for (const side of [-1, 1]) {
      const front = (offset, height) => {
        ray.ray.origin.set(side * (center + offset), height, 0.4)
        return ray.intersectObject(body)[0].point.z
      }
      const middle = front(0, 0.05)
      for (const direction of [-1, 1]) {
        const gap = front(direction * 0.022, 0.05)
        const outer = front(direction * 0.04, 0.05)
        assert.ok(Math.min(outer, middle) - gap > 0.008)
      }
      // The tip curves back over the paw rather than flattening at the toes.
      const top = front(0, 0.085)
      assert.ok(top < middle && middle - top < 0.03)
    }
  }
})

test('the stretch widens smoothly from the rounded belly into the haunches', () => {
  const body = new Mesh(poses[2])
  const ray = new Raycaster(new Vector3(), new Vector3(-1, 0, 0))
  function halfWidth(y, z) {
    ray.ray.origin.set(1, y, z)
    return ray.intersectObject(body)[0].point.x
  }
  const hip = halfWidth(0.375, -0.24)
  const back = halfWidth(0.55, -0.24)
  const belly = halfWidth(0.3, 0)
  assert.ok(hip > back * 1.1 && hip > belly)
  assert.ok(belly > 0.23 && belly > halfWidth(0.15, 0) && belly > halfWidth(0.45, 0))
  let previous = belly
  for (let i = 1; i <= 6; i++) {
    const width = halfWidth(0.3 + i * 0.0125, -0.04 * i)
    assert.ok(width >= previous - 0.002 && width < previous + 0.025)
    previous = width
  }
})

test('triangles retain area and face outward during settling and waking', () => {
  const vectors = (key) => poses.map(({ attributes }) =>
    Array.from({ length: count }, (_, i) => new Vector3().fromBufferAttribute(attributes[key], i))
  )
  const positions = vectors('position')
  const normals = vectors('normal')
  const edge = new Vector3()
  const face = new Vector3()
  const normal = new Vector3()
  // Include partial stretches and returns to sleep before the cat is fully up.
  const steps = 20
  for (let s = 0; s <= steps; s++) {
    for (let t = 0; t <= steps - s; t++) {
      const blend = ([sit, sleep, stretch]) => sit.map((p, i) =>
        p.clone().multiplyScalar(1 - (s + t) / steps)
          .addScaledVector(sleep[i], s / steps)
          .addScaledVector(stretch[i], t / steps)
      )
      const p = blend(positions)
      const n = blend(normals)
      for (let i = 0; i < indices.length; i += 3) {
        const a = indices[i], b = indices[i + 1], c = indices[i + 2]
        face.subVectors(p[b], p[a]).cross(edge.subVectors(p[c], p[a]))
        normal.copy(n[a]).add(n[b]).add(n[c])
        if (!(face.dot(normal) > 0)) {
          assert.fail(`Collapsed or inverted face ${i / 3} at sleep=${s / steps}, stretch=${t / steps}`)
        }
      }
    }
  }
})
