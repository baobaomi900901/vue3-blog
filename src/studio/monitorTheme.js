export function monitorIsDark(theme, prefersDark) {
  if (theme === 'dark' || theme === 'light') return theme === 'dark'
  return prefersDark
}

export function watchDarkScheme(onChange, win = window) {
  const media = win.matchMedia('(prefers-color-scheme: dark)')
  let previous
  function sync() {
    if (media.matches === previous) return
    previous = media.matches
    onChange(previous)
  }
  sync()
  // Older WebKit exposes only addListener on MediaQueryList.
  if (media.addEventListener) media.addEventListener('change', sync)
  else media.addListener(sync)
  // A suspended page may miss the change event.
  win.addEventListener('pageshow', sync)
  win.addEventListener('focus', sync)
  win.document.addEventListener('visibilitychange', sync)
  return () => {
    if (media.removeEventListener) media.removeEventListener('change', sync)
    else media.removeListener(sync)
    win.removeEventListener('pageshow', sync)
    win.removeEventListener('focus', sync)
    win.document.removeEventListener('visibilitychange', sync)
  }
}
