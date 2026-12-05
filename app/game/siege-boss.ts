import type { Ball } from './match'
import { gateZ, type Arrival } from './wave'

export const escortTrio: Arrival[] = [
  { x: -1.35, z: -5.7 },
  { x: 0.1, z: -4.7 },
  { x: 1.35, z: -5.7 },
]

export const bossMaxHp = 32

export const bossRadius = 0.84
const startZ = -2.95
const marchSeconds = 46
const vz = (gateZ - bossRadius - startZ) / marchSeconds

export function createSiegeBoss() {
  const contacts = new WeakSet<Ball>()
  let time = 0
  let hp = bossMaxHp
  let lastHit = -Infinity
  return {
    get hp() { return hp },
    get flash() { return Math.max(0, 1 - (time - lastHit) * 3) },
    get x() { return 0.85 * Math.sin(time * 0.8) },
    get z() { return startZ + vz * time },
    get approach() { return time / marchSeconds },
    advance(activeSeconds: number) {
      time = activeSeconds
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
      lastHit = time
      return damage
    },
  }
}
