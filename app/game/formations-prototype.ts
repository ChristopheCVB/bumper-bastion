// Eight arrival groups on Aligned. Each Web-Sapper chooses a fresh lane.
import type { Arrival } from './wave'

export const openings = {
  sapper: 'Wave 2 · Swarmers, then Web-Sapper',
  shield: 'Shieldbearer first',
  together: 'Both together',
  harder: 'Wave 3 · Staggered specialists',
} as const
export type Opening = keyof typeof openings

// Zero-based trio within each four-trio pass.
const specialistTrios = {
  sapper: { sapper: 1, shield: 2 },
  shield: { sapper: 1, shield: 0 },
  together: { sapper: 0, shield: 0 },
} as const

function webSapper(arrives: number): Arrival {
  const west = Math.random() < 0.5
  return { x: west ? -2.35 : 2.35, z: -5.05, arrives, role: 'Web-Sapper', target: west ? 'West' : 'East' }
}

export function mixedTrios(opening: Opening): Arrival[] {
  const arrivals: Arrival[] = []
  const schedule = specialistTrios[opening === 'harder' ? 'sapper' : opening]
  for (let group = 0; group < 8; group++) {
    const beat = group % 4
    const side = group < 4 ? -1 : 1
    const arrives = group * 20 / 7
    const sapper = beat === schedule.sapper
    const shield = beat === schedule.shield
    arrivals.push(
      sapper ? webSapper(arrives)
        : { x: side * 1.55, z: -5.05, arrives },
      { x: side * 0.4, z: -4.6, arrives },
      { x: -side * 1.32, z: -3.4, arrives, role: shield ? 'Shieldbearer' : 'Swarmer' },
    )
    // On Wave 3 each specialist joins a full trio of Swarmers.
    if (opening === 'harder' && (sapper || shield)) {
      arrivals.push({ x: side * 0.6, z: -6.55, arrives })
    }
  }
  return arrivals
}
