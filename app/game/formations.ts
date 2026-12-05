import type { Arrival } from './wave'

export function mixedFormation(wave: number, random = Math.random): Arrival[] {
  const windowSeconds = [20, 18, 17, 16][wave - 2]!
  const arrivals: Arrival[] = []
  for (let group = 1; group <= 8; group++) {
    const side = group <= 4 ? -1 : 1
    const arrives = (group - 1) * windowSeconds / 7
    const sapper = group === 2 || group === 6 || (wave >= 4 && group === 4)
    const shield = group === 3 || group === 7 || (wave >= 5 && group === 5)
    if (sapper) {
      const west = random() < 0.5
      arrivals.push({ x: west ? -2.35 : 2.35, z: -5.05, arrives, role: 'Web-Sapper', target: west ? 'West' : 'East' })
    } else {
      arrivals.push({ x: side * 1.55, z: -5.05, arrives })
    }
    arrivals.push(
      { x: side * 0.4, z: -4.6, arrives },
      { x: -side * 1.32, z: -3.4, arrives, role: shield ? 'Shieldbearer' : 'Swarmer' },
    )
    if (sapper || shield) arrivals.push({ x: side * 0.6, z: -6.55, arrives })
  }
  return arrivals
}
