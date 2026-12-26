const shenzhen = { latitude: 22.54, longitude: 114.06 }
const clock = new Intl.DateTimeFormat('zh-CN', {
  timeZone: 'Asia/Shanghai', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
})

export function beijingTime(date = new Date()) {
  const time = clock.format(date)
  const [hour, minute] = time.split(':').map(Number)
  // A gradual dawn and dusk on the studio's clock, even for visitors overseas.
  const distance = Math.abs(hour + minute / 60 - 12.5)
  const daylight = Math.max(0, Math.min(1, 6.75 - distance))
  return { time, daylight, twilight: 4 * daylight * (1 - daylight) }
}

// Open-Meteo current conditions use WMO weather codes.
export function conditions({ weather_code: code, cloud_cover, temperature_2m }) {
  if (!Number.isInteger(code) || !Number.isFinite(temperature_2m) || !Number.isFinite(cloud_cover)) {
    throw new Error('Missing current weather')
  }
  const fog = code === 45 || code === 48
  const snow = (code >= 71 && code <= 77) || code === 85 || code === 86
  const storm = code >= 95
  const rain = !snow && code >= 51
  const label = fog ? '雾' : snow ? '雪' : storm ? '雷雨' : rain ? '雨' : ['晴', '少云', '多云', '阴'][code]
  const clouds = Math.max(cloud_cover / 100, storm || fog ? 1 : rain || snow ? 0.75 : 0)
  return { label, temperature: Math.round(temperature_2m), clouds, fog, snow, rain, storm }
}

async function forecast({ latitude, longitude }, signal) {
  const query = new URLSearchParams({
    latitude, longitude, current: 'weather_code,cloud_cover,temperature_2m',
  })
  const response = await fetch('https://api.open-meteo.com/v1/forecast?' + query, { signal })
  if (!response.ok) throw new Error('Weather unavailable')
  return conditions((await response.json()).current)
}

export function watchWeather(update) {
  let stopped = false
  let local = null
  let request
  let locating = false
  let status = ''
  let current = { place: '深圳' }
  const publish = () => update({ ...current, locating, status })

  async function refresh(location = local) {
    request?.abort()
    const controller = new AbortController()
    request = controller
    const timeout = setTimeout(() => controller.abort(), 10000)
    try {
      const weather = await forecast(location || shenzhen, controller.signal)
      if (stopped || request !== controller) return
      current = { ...weather, place: location ? '当地' : '深圳' }
      if (!locating) status = !location && local ? '当地天气暂时不可用，显示深圳天气' : ''
    } catch {
      if (stopped || request !== controller) return
      if (location) return refresh(null)
      status = '天气暂时不可用'
      current = { place: '深圳' }
    } finally {
      clearTimeout(timeout)
    }
    publish()
  }

  function locate() {
    if (stopped || locating || !navigator.geolocation) return
    locating = true
    status = '正在定位…'
    publish()
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        if (stopped) return
        locating = false
        // Only send approximate coordinates, and keep them in memory for this visit.
        local = { latitude: coords.latitude.toFixed(1), longitude: coords.longitude.toFixed(1) }
        status = '正在获取当地天气…'
        publish()
        refresh()
      },
      () => {
        if (stopped) return
        locating = false
        status = '未能定位，使用深圳天气'
        publish()
      },
      { maximumAge: 900000, timeout: 8000 }
    )
  }

  refresh()
  // Never open a permission prompt on page load.
  let permission
  navigator.permissions?.query({ name: 'geolocation' }).then((result) => {
    if (stopped) return
    permission = result
    permission.onchange = () => {
      if (permission.state !== 'granted' && local) {
        local = null
        current = { place: '深圳' }
        publish()
        refresh()
      }
    }
    if (permission.state === 'granted') locate()
  }).catch(() => {})
  const timer = setInterval(refresh, 15 * 60 * 1000)
  return {
    locate,
    dispose() {
      stopped = true
      if (permission) permission.onchange = null
      clearInterval(timer)
      request?.abort()
    },
  }
}
