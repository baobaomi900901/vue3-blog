const calendar = new Intl.DateTimeFormat('zh-CN', { timeZone: 'Asia/Shanghai' })

// Count completed six-month periods from 2015-03-20 on the studio clock.
export function catAge(now = new Date()) {
  const parts = Object.fromEntries(calendar.formatToParts(now).map(({ type, value }) => [type, value]))
  const months = (parts.year - 2015) * 12 + (parts.month - 3) - (parts.day < 20 ? 1 : 0)
  const halfYears = Math.max(0, Math.floor(months / 6))
  if (halfYears === 1) return '半岁'
  return Math.floor(halfYears / 2) + (halfYears % 2 ? '岁半' : '岁')
}
