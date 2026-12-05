import type { Arrival } from './wave'
import type { Ball } from './match'

export const encounters = {
  light: { label: 'Escort trio every 8 seconds', interval: 8 },
  heavy: { label: 'Escort trio every 4 seconds', interval: 4 },
} as const
export type Encounter = keyof typeof encounters

export const escortTrio: Arrival[] = [
  { x: -1.35, z: -5.7 },
  { x: 0.1, z: -4.7 },
  { x: 1.35, z: -5.7 },
]

export const bossMaxHp = 32
export const bossRadius = 0.84
const startZ = -2.95
const finishZ = 6.9 - bossRadius
const marchSeconds = 46

export function createSiegeBoss() {
  let time = 0
  let hp = bossMaxHp
  let flash = 0
  let hits = 0
  const contacts = new WeakSet<Ball>()
  const vz = (finishZ - startZ) / marchSeconds
  return {
    get x() { return 0.85 * Math.sin(time * 0.8) },
    get z() { return startZ + vz * time },
    get approach() { return time / marchSeconds },
    get hp() { return hp },
    get flash() { return flash },
    get hits() { return hits },
    advance(seconds: number) {
      time = Math.min(marchSeconds, time + seconds)
      flash = Math.max(0, flash - seconds * 3)
    },
    rebound(ball: Ball, radius: number) {
      const dx = ball.x - this.x
      const dz = ball.z - this.z
      const distance = Math.hypot(dx, dz)
      const reach = bossRadius + radius
      if (distance > reach + 1e-8) contacts.delete(ball)
      if (!hp || distance >= reach || distance === 0) return 0
      const nx = dx / distance
      const nz = dz / distance
      const vx = 0.68 * Math.cos(time * 0.8)
      const closing = (vx - ball.vx) * nx + (vz - ball.vz) * nz
      ball.x = this.x + nx * reach
      ball.z = this.z + nz * reach
      if (closing <= 0) return 0
      ball.vx += 1.96 * closing * nx
      ball.vz += 1.96 * closing * nz
      if (contacts.has(ball)) return 0
      contacts.add(ball)
      const damage = Math.min(hp, 1 + Number(closing >= 8) + Number(closing >= 16))
      hp -= damage
      hits++
      flash = 1
      return damage
    },
  }
}
