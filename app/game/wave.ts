export const marchSpeed = 0.6
export const swarmerRadius = 0.31
export type Arrival = { x: number, z: number, arrives?: number }
export type Swarmer = { id: number, x: number, z: number, hp: number, vx: number, vz: number }

const formation: Arrival[] = [
  { x: 0, z: -3.3 }, { x: 0, z: -4.1 }, { x: 0, z: -4.9 },
  { x: -1.28, z: -6.72, arrives: 4.1 }, { x: -1.25, z: -5.5, arrives: 4.1 }, { x: 1.23, z: -6.1, arrives: 4.1 },
  { x: 1.28, z: -6.7, arrives: 8 }, { x: 1.25, z: -5.5, arrives: 8 }, { x: -1.23, z: -6.1, arrives: 8 },
  { x: 0, z: -6.9, arrives: 12 }, { x: -1.25, z: -6.6, arrives: 16 }, { x: 1.25, z: -6.6, arrives: 20 },
]

export function createWave(arrivals: Arrival[] = formation, onDefeat?: (enemy: Swarmer) => void) {
  const active: Swarmer[] = []
  const pending = arrivals.map(({ x, z, arrives = 0 }, id) => ({
    id, x, z, arrives, hp: 1, vx: 0, vz: 0,
  })).sort((a, b) => a.arrives - b.arrives)
  let total = arrivals.length
  function reinforce(group: Arrival[]) {
    for (const { x, z } of group) active.push({ id: total++, x, z, hp: 1, vx: 0, vz: 0 })
  }
  let time = 0
  let defeated = 0

  function advance(seconds: number) {
    time += seconds
    while (pending[0] && pending[0].arrives <= time) active.push(pending.shift()!)
    for (const enemy of active) {
      enemy.x = Math.max(-3.2, Math.min(3.2, enemy.x + enemy.vx * seconds))
      enemy.z += (marchSpeed + enemy.vz) * seconds
      enemy.vx *= 0.98
      enemy.vz *= 0.98
    }
  }

  function damage(enemy: Swarmer, amount: number) {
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
      if (active[i]!.z < 6.9) continue
      active.splice(i, 1)
      escaped++
    }
    return escaped
  }

  return {
    active, advance, damage, reachGate, reinforce,
    get total() { return total },
    get defeated() { return defeated },
    get resolved() { return total - active.length - pending.length },
  }
}
