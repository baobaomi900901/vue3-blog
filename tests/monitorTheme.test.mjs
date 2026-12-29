import assert from 'node:assert/strict'
import test from 'node:test'
import { monitorIsDark, watchDarkScheme } from '../src/studio/monitorTheme.js'

test('the monitor follows the browser unless an explicit theme is requested', () => {
  assert.equal(monitorIsDark(undefined, true), true)
  assert.equal(monitorIsDark(undefined, false), false)
  assert.equal(monitorIsDark('auto', true), true)
  assert.equal(monitorIsDark('dark', false), true)
  assert.equal(monitorIsDark('light', true), false)
})

for (const legacy of [false, true]) {
  test(`theme changes, resume and cleanup with ${legacy ? 'addListener' : 'change events'}`, () => {
    const win = new EventTarget()
    win.document = new EventTarget()
    const events = new EventTarget()
    const media = legacy ? {
      addListener: fn => events.addEventListener('change', fn),
      removeListener: fn => events.removeEventListener('change', fn),
    } : events
    media.matches = true
    win.matchMedia = () => media
    const values = []
    const stop = watchDarkScheme(dark => values.push(dark), win)
    media.matches = false
    events.dispatchEvent(new Event('change'))
    media.matches = true
    win.dispatchEvent(new Event('pageshow'))
    media.matches = false
    win.document.dispatchEvent(new Event('visibilitychange'))
    media.matches = true
    win.dispatchEvent(new Event('focus'))
    stop()
    media.matches = false
    events.dispatchEvent(new Event('change'))
    win.dispatchEvent(new Event('focus'))
    assert.deepEqual(values, [true, false, true, false, true])
  })
}
