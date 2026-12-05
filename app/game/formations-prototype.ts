// Three openings on Aligned. Keep the eight trios and mirror the second pass.
import type { Arrival } from './wave'

export const openings = {
  sapper: 'Web-Sapper first',
  shield: 'Shieldbearer first',
  together: 'Both together',
} as const
export type Opening = keyof typeof openings

export function mixedTrios(opening: Opening): Arrival[] {
  const arrivals: Arrival[] = []
  for (let group = 0; group < 8; group++) {
    const beat = group % 4
    const side = group < 4 ? -1 : 1
    const arrives = group * 20 / 7
    const sapper = beat === (opening === 'shield' ? 1 : 0)
    const shield = beat === (opening === 'sapper' ? 1 : 0)
    arrivals.push(
      sapper ? { x: side * 2.35, z: -5.05, arrives, role: 'Web-Sapper', target: side < 0 ? 'West' : 'East' }
        : { x: side * 1.55, z: -5.05, arrives },
      { x: side * 0.4, z: -4.6, arrives },
      { x: -side * 1.32, z: -3.4, arrives, role: shield ? 'Shieldbearer' : 'Swarmer' },
    )
  }
  return arrivals
}
