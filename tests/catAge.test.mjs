import assert from 'node:assert/strict'
import test from 'node:test'
import { catAge } from '../src/studio/catAge.js'

test('蟹老板的年龄按北京时间每满半年更新', () => {
  for (const [instant, expected] of [
    ['2015-09-20T00:00:00+08:00', '半岁'],
    ['2026-03-19T15:59:59Z', '10岁半'],
    ['2026-03-19T16:00:00Z', '11岁'],
    ['2026-09-19T15:59:59Z', '11岁'],
    ['2026-09-19T16:00:00Z', '11岁半'],
    ['2027-01-01T00:00:00Z', '11岁半'],
    ['2027-03-19T16:00:00Z', '12岁'],
  ]) {
    assert.equal(catAge(new Date(instant)), expected, instant)
  }
})
