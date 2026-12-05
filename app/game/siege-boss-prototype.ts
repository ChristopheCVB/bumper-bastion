import type { Arrival } from './wave'
import type { Ball } from './match'

export const encounters = {
  solo: 'Boss alone',
  light: 'Two escort trios',
  heavy: 'Four escort trios',
} as const
export type Encounter = keyof typeof encounters

export function escortRoster(variant: Encounter): Arrival[] {
  const beats = { solo: [], light: [4, 12], heavy: [4, 8, 12, 16] }[variant]
  return beats.flatMap(arrives => [
    { x: -1.35, z: -5.7, arrives },
    { x: 0.1, z: -4.7, arrives },
    { x: 1.35, z: -5.7, arrives },
  ])
}

export const bossMaxHp = 9
export const bossRadius = 0.84
const startZ = -2.95
const finishZ = 6.9 - bossRadius
const marchSeconds = 42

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
