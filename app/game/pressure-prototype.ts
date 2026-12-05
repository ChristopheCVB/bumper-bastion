import type { Arrival } from './wave'

export const variants = ['control', 'stream', 'groups'] as const
export type Variant = typeof variants[number]

// The two 24-Swarmer variants use identical spawn points and a 20-second arrival window.
export function pressureFormation(variant: Variant): Arrival[] | undefined {
  if (variant === 'control') return undefined
  const pack = [
    { x: 0, z: -3.3 }, { x: 0, z: -4.1 }, { x: 0, z: -4.9 },
    { x: -1.25, z: -5.7 }, { x: 1.25, z: -6.1 }, { x: -2.05, z: -6.8 },
  ]
  return Array.from({ length: 24 }, (_, i) => {
    const group = Math.floor(i / 6)
    const point = pack[i % 6]!
    const arrives = variant === 'groups' ? group * 20 / 3 : Math.floor(i / 3) * 20 / 7
    return { x: group % 2 ? -point.x : point.x, z: point.z, arrives }
  })
}
