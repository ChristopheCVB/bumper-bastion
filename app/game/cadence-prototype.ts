// Wave 1 from the Frequent trios playtest. Only the meter capacity varies.
export function frequentTrios() {
  const pack = [
    { x: 0, z: -3.3 }, { x: 0, z: -4.1 }, { x: 0, z: -4.9 },
    { x: -1.25, z: -5.7 }, { x: 1.25, z: -6.1 }, { x: -2.05, z: -6.8 },
  ]
  return Array.from({ length: 24 }, (_, i) => {
    const group = Math.floor(i / 6)
    const point = pack[i % 6]!
    const arrives = Math.floor(i / 3) * 20 / 7
    return { x: group % 2 ? -point.x : point.x, z: point.z, arrives }
  })
}
