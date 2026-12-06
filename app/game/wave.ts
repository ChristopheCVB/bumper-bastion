export const gateZ = 6.9
export const marchSpeed = 0.6
export const swarmerRadius = 0.31
export const webCastRange = 1.2
type EnemyRole = 'Swarmer' | 'Web-Sapper' | 'Shieldbearer'
type CannonLane = 'West' | 'East'
export type Arrival = { x: number, z: number, arrives?: number, role?: EnemyRole, target?: CannonLane }
export type Enemy = { id: number, x: number, z: number, hp: number, vx: number, vz: number, role: EnemyRole, armored: boolean, target?: CannonLane, webCastAt?: number }

const openingRoutes = [
  { x: 0, z: -3.3 }, { x: 0, z: -4.1 }, { x: 0, z: -4.9 },
  { x: -1.25, z: -5.7 }, { x: 1.25, z: -6.1 }, { x: -2.05, z: -6.8 },
]
const formation: Arrival[] = Array.from({ length: 24 }, (_, i) => {
  const point = openingRoutes[i % 6]!
  const mirror = Math.floor(i / 6) % 2 === 1
  return { x: mirror ? -point.x : point.x, z: point.z, arrives: Math.floor(i / 3) * 20 / 7 }
})

export function createWave(arrivals: Arrival[] = formation, onDefeat?: (enemy: Enemy) => void) {
  const active: Enemy[] = []
  let pending: (Enemy & { arrives: number })[] = []
  let nextId = 0
  let total = 0
  let time = 0
  let defeated = 0

  function newEnemy({ x, z, role = 'Swarmer', target }: Arrival): Enemy {
    return { id: nextId++, x, z, role, target, armored: role === 'Shieldbearer', hp: 1, vx: 0, vz: 0 }
  }

  function reinforce(group: Arrival[]) {
    for (const arrival of group) active.push(newEnemy(arrival))
    total += group.length
  }

  function start(roster: Arrival[]) {
    active.length = 0
    total = roster.length
    time = 0
    defeated = 0
    pending = roster.map(arrival => ({
      ...newEnemy(arrival), arrives: arrival.arrives ?? 0,
    })).sort((a, b) => a.arrives - b.arrives)
  }
  start(arrivals)

  function advance(seconds: number) {
    time += seconds
    while (pending[0] && pending[0].arrives <= time + 1e-9) active.push(pending.shift()!)
    if (seconds === 0) return
    for (const enemy of active) {
      enemy.x = Math.max(-3.2, Math.min(3.2, enemy.x + enemy.vx * seconds))
      enemy.z += (marchSpeed + enemy.vz) * seconds
      enemy.vx *= 0.98
      enemy.vz *= 0.98
    }
  }

  function mayIntercept(ball: { x: number, z: number }, radius: number, seconds: number, stepSeconds: number) {
    const reach = radius + swarmerRadius
    // Knockback decays every tick, so its current speed bounds its remaining travel.
    if (active.some(enemy => Math.hypot(ball.x - enemy.x, ball.z - enemy.z - marchSpeed * seconds)
      <= reach + Math.hypot(enemy.vx, enemy.vz) * seconds)) return true
    for (const enemy of pending) {
      const age = time + seconds - enemy.arrives
      if (age < -1e-9) break
      // An arrival marches on its first active tick, including a partial-tick scheduling offset.
      if (Math.hypot(ball.x - enemy.x, ball.z - enemy.z - marchSpeed * age)
        <= reach + marchSpeed * stepSeconds) return true
    }
    return false
  }

  function damage(enemy: Enemy, amount: number) {
    enemy.hp -= amount
    if (enemy.hp > 0) return false
    active.splice(active.indexOf(enemy), 1)
    defeated++
    onDefeat?.(enemy)
    return true
  }

  function reachGate() {
    let escaped = 0
    for (let i = active.length - 1; i >= 0; i--) {
      if (active[i]!.z < gateZ) continue
      active.splice(i, 1)
      escaped++
    }
    return escaped
  }

  return {
    active, advance, damage, reachGate, start, reinforce, mayIntercept,
    get elapsedSeconds() { return time },
    get total() { return total },
    get defeated() { return defeated },
    get resolved() { return total - active.length - pending.length },
  }
}
