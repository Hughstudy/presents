// D major pentatonic. Each bar starts with a bass note, followed by eight
// melody slots in eighth notes. A zero gives the preceding string time to ring.
const score = [
  [147, 440,   0, 494, 587,   0, 440, 370,   0],
  [123, 330, 370, 440,   0,   0,   0, 330,   0],
  [165, 370,   0, 330, 294,   0, 330, 370, 440],
  [110, 330,   0,   0,   0,   0,   0, 370,   0],
  [147, 440,   0, 494, 587,   0, 659, 587,   0],
  [123, 494, 440, 370,   0,   0, 330, 370,   0],
  [110, 330,   0, 440,   0, 370, 330,   0,   0],
  [147, 294,   0,   0,   0,   0,   0, 440, 494],
  [147, 587,   0, 659,   0, 740,   0, 659, 587],
  [123, 494,   0,   0, 440,   0, 494, 587,   0],
  [165, 659,   0, 587, 494,   0, 440, 370,   0],
  [110, 440,   0,   0,   0,   0,   0, 370, 330],
  [147, 294,   0, 370, 440,   0, 494, 587,   0],
  [123, 494,   0, 440,   0, 370,   0, 330, 370],
  [110, 440,   0,   0, 330,   0, 370, 330,   0],
  [147, 294,   0,   0,   0,   0,   0,   0,   0],
]

type Player = {
  ctx: AudioContext
  strings: PeriodicWave
  timer?: number
  step: number
  next: number
}

let player: Player | undefined

function pluck(p: Player, at: number, hz: number, volume: number, length = 1.5) {
  const tone = p.ctx.createOscillator()
  const amp = p.ctx.createGain()
  tone.setPeriodicWave(p.strings)
  tone.frequency.setValueAtTime(hz * 1.008, at)
  tone.frequency.exponentialRampToValueAtTime(hz, at + 0.07)
  amp.gain.setValueAtTime(0, at)
  amp.gain.linearRampToValueAtTime(volume, at + 0.008)
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length)
  tone.connect(amp).connect(p.ctx.destination)
  tone.start(at)
  tone.stop(at + length)
}

function schedule(p: Player) {
  const now = p.ctx.currentTime
  // Don't play a backlog if the browser throttled the scheduling timer.
  if (p.next < now) p.next = now + 0.03
  while (p.next < now + 0.45) {
    const bar = score[Math.floor(p.step / 8)]!
    const beat = p.step % 8
    if (beat === 0) pluck(p, p.next, bar[0]!, 0.075, 2.6)
    const hz = bar[beat + 1]
    if (hz) pluck(p, p.next + 0.018, hz, beat % 2 ? 0.073 : 0.095)
    p.step = (p.step + 1) % (score.length * 8)
    p.next += 0.34
  }
}

async function syncPlayback(): Promise<boolean> {
  const p = player
  if (!p) return false
  window.clearInterval(p.timer)
  p.timer = undefined
  try {
    if (document.hidden) {
      await p.ctx.suspend()
    } else {
      await p.ctx.resume()
      if (player === p && !document.hidden && p.timer === undefined) {
        schedule(p)
        p.timer = window.setInterval(() => schedule(p), 150)
      }
    }
    return player === p
  } catch {
    if (player === p) stopMusic()
    return false
  }
}

export async function startMusic(): Promise<boolean> {
  if (player) return syncPlayback()
  let ctx: AudioContext | undefined
  try {
    const Audio = window.AudioContext ||
      (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext
    if (!Audio) return false
    ctx = new Audio()
    const harmonics = new Float32Array([0, 1, 0.35, 0.16, 0.06, 0.04])
    const strings = ctx.createPeriodicWave(new Float32Array(harmonics.length), harmonics)
    player = { ctx, strings, step: 0, next: ctx.currentTime + 0.03 }
    document.addEventListener('visibilitychange', syncPlayback)
    return syncPlayback()
  } catch {
    void ctx?.close().catch(() => {})
    return false
  }
}

export function stopMusic(): void {
  if (!player) return
  document.removeEventListener('visibilitychange', syncPlayback)
  window.clearInterval(player.timer)
  void player.ctx.close().catch(() => {})
  player = undefined
}

export function playOpen(): void {
  if (!player || document.hidden || player.ctx.state !== 'running') return
  const { ctx } = player
  const now = ctx.currentTime
  const paper = ctx.createBufferSource()
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.25), ctx.sampleRate)
  const noise = buffer.getChannelData(0)
  for (let i = 0; i < noise.length; i++) {
    const t = i / noise.length
    noise[i] = (Math.random() - 0.5) * 0.06 * Math.sin(Math.PI * t) ** 2
  }
  paper.buffer = buffer
  const filter = ctx.createBiquadFilter()
  filter.type = 'bandpass'
  filter.frequency.setValueAtTime(850, now)
  filter.frequency.linearRampToValueAtTime(3200, now + 0.24)
  paper.connect(filter).connect(ctx.destination)
  paper.start()
  pluck(player, now + 0.14, 880, 0.052, 1.1)
  pluck(player, now + 0.27, 1175, 0.042, 1.8)
}
