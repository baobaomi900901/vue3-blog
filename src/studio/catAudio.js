import purrUrl from '../assets/cat-purr.wav'
import yawnUrl from '../assets/cat-yawn.wav'

const petVolume = 0.32
const sleepVolume = 0.08
const yawnVolume = 0.04

export function createCatAudio() {
  const AudioEngine = window.AudioContext || window.webkitAudioContext
  let context, purrBuffer, yawnBuffer, purr, yawn, stopTimer
  let purrLevel = 0
  let lastYawnTime = -1
  let disposed = false

  function start(buffer, loop, offset = 0) {
    const source = context.createBufferSource()
    source.buffer = buffer
    source.loop = loop
    const volume = context.createGain()
    volume.gain.value = 0
    source.connect(volume).connect(context.destination)
    source.onended = () => {
      source.disconnect()
      volume.disconnect()
    }
    source.start(0, offset)
    return { source, gain: volume.gain }
  }

  function playPurr() {
    if (!purrLevel || !purrBuffer || context.state !== 'running') return
    clearTimeout(stopTimer)
    if (!purr) purr = start(purrBuffer, true)
    purr.gain.setTargetAtTime(purrLevel, context.currentTime, purrLevel === sleepVolume ? 0.35 : 0.055)
  }

  // Hover alone may not grant audio playback. Resume inside a real user gesture.
  function unlock() {
    if (context?.state === 'suspended') context.resume().catch(() => {})
  }

  async function load(url) {
    try {
      const response = await fetch(url)
      if (!response.ok || disposed) return
      return await context.decodeAudioData(await response.arrayBuffer())
    } catch (error) {
      if (!disposed) console.warn('Cat audio unavailable', error)
    }
  }

  function stopPurr() {
    clearTimeout(stopTimer)
    purr?.source.stop()
    purr = null
  }

  function setPurr(contact, sleeping) {
    const level = contact ? petVolume : sleeping ? sleepVolume : 0
    if (!AudioEngine || disposed || purrLevel === level) return
    purrLevel = level
    if (!context) {
      try {
        context = new AudioEngine()
      } catch {
        return
      }
      context.onstatechange = playPurr
      load(purrUrl).then(buffer => {
        purrBuffer = buffer
        playPurr()
      })
      load(yawnUrl).then(buffer => { yawnBuffer = buffer })
    } else if (level) playPurr()
    else if (purr) {
      // Keep the same loop if the pointer returns during the fade.
      purr.gain.setTargetAtTime(0, context.currentTime, 0.2)
      stopTimer = setTimeout(stopPurr, 1100)
    }
  }

  function stopYawn() {
    if (!yawn) return
    const now = context.currentTime
    yawn.gain.setTargetAtTime(0, now, 0.012)
    yawn.source.stop(now + 0.06)
    yawn = null
  }

  function syncYawn(elapsed, mouth) {
    const previous = lastYawnTime
    lastYawnTime = elapsed
    // The wake animation can reverse if the pointer leaves mid-stretch.
    if (elapsed < 0 || elapsed < previous || !mouth) return stopYawn()
    if (!yawn && elapsed < 0.35 && yawnBuffer && context.state === 'running') {
      yawn = start(yawnBuffer, false, elapsed)
    }
    if (yawn) yawn.gain.setTargetAtTime(yawnVolume * mouth, context.currentTime, 0.025)
  }

  function visibility() {
    if (document.hidden) {
      purrLevel = 0
      stopPurr()
      stopYawn()
    }
  }
  window.addEventListener('pointerdown', unlock, true)
  window.addEventListener('keydown', unlock, true)
  document.addEventListener('visibilitychange', visibility)
  return {
    setPurr,
    syncYawn,
    dispose() {
      disposed = true
      purrLevel = 0
      window.removeEventListener('pointerdown', unlock, true)
      window.removeEventListener('keydown', unlock, true)
      document.removeEventListener('visibilitychange', visibility)
      stopPurr()
      stopYawn()
      if (context) {
        context.onstatechange = null
        context.close().catch(() => {})
      }
    },
  }
}
