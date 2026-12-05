// Eight arrival groups on Aligned. Each Web-Sapper chooses a fresh lane.
import { frequentTrios } from './cadence-prototype'
import type { Arrival } from './wave'

export const curves = {
  full: 'Faster arrivals in Waves 3–5',
  steady: 'Steady arrivals',
} as const
export type Curve = keyof typeof curves
export const finalWave = 6
const laterArrivalWindows: Record<number, number> = { 3: 18, 4: 17, 5: 16 }

// Both runs on the same page draw the same random lane for each specialist slot.
export function pairedSapperLanes() {
  const lanes = new Map<number, boolean>()
  return (wave: number, group: number) => {
    const slot = wave * 8 + group
    const west = lanes.get(slot) ?? (Math.random() < 0.5)
    lanes.set(slot, west)
    return west
  }
}

function webSapper(arrives: number, west: boolean): Arrival {
  return { x: west ? -2.35 : 2.35, z: -5.05, arrives, role: 'Web-Sapper', target: west ? 'West' : 'East' }
}

export function runRoster(wave: number, curve: Curve, pickWest = pairedSapperLanes()): Arrival[] {
  if (wave === 1) return frequentTrios()
  if (wave === finalWave) return []
  const windowSeconds = curve === 'full' ? (laterArrivalWindows[wave] ?? 20) : 20
  const arrivals: Arrival[] = []
  for (let group = 0; group < 8; group++) {
    const side = group < 4 ? -1 : 1
    const arrives = group * windowSeconds / 7
    const sapper = group === 1 || group === 5 || (wave >= 4 && group === 3)
    const shield = group === 2 || group === 6 || (wave >= 5 && group === 4)
    arrivals.push(
      sapper ? webSapper(arrives, pickWest(wave, group))
        : { x: side * 1.55, z: -5.05, arrives },
      { x: side * 0.4, z: -4.6, arrives },
      { x: -side * 1.32, z: -3.4, arrives, role: shield ? 'Shieldbearer' : 'Swarmer' },
    )
    // Each specialist joins a full trio of Swarmers.
    if (sapper || shield) {
      arrivals.push({ x: side * 0.6, z: -6.55, arrives })
    }
  }
  return arrivals
}
