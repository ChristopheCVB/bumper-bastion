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

const escortInterval = 4
const sweepWidth = 0.85
const sweepRate = 0.8
const sweepX = (seconds: number) => sweepWidth * Math.sin(seconds * sweepRate)
const marchZ = (seconds: number) => startZ + vz * seconds

export function createSiegeBoss() {
  const contacts = new WeakSet<Ball>()
  let time = 0
  let nextEscortAt = escortInterval
  let hp = bossMaxHp
  let lastHit = -Infinity
  return {
    get hp() { return hp },
    get flash() { return Math.max(0, 1 - (time - lastHit) * 3) },
    get x() { return sweepX(time) },
    get z() { return marchZ(time) },
    get approach() { return time / marchSeconds },
    advance(activeSeconds: number) {
      time = activeSeconds
      if (time < nextEscortAt) return false
      nextEscortAt += escortInterval
      return true
    },
    mayIntercept(ball: { x: number, z: number }, radius: number, seconds: number) {
      const arrival = time + seconds
      return hp > 0 && (arrival >= nextEscortAt || arrival >= marchSeconds
        || Math.hypot(ball.x - sweepX(arrival), ball.z - marchZ(arrival)) <= radius + bossRadius)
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
      const vx = sweepWidth * sweepRate * Math.cos(time * sweepRate)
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
