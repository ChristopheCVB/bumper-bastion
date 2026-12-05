import { expect, it } from 'vitest'
import { createMatch } from '~/game/match'

it('a defeated Swarmer leaves one Scrap Shard on the playfield', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.53, vx: 0, vz: -20 }],
    swarmers: [{ x: 0, z: 0 }, { x: 2, z: -6 }],
  })
  match.advance()
  expect(match.wave.defeated).toBe(1)
  expect(match.shards).toHaveLength(1)
  expect(match.shards[0]!.x).toBeCloseTo(0)
  expect(match.shards[0]!.z).toBeCloseTo(0, 1)
})

it('a nearby Live ball draws in a Scrap Shard and earns one apron light even with two balls in reach', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.53, vx: 0, vz: -20 }, { x: 0.6, z: 0, vx: 0, vz: 0 }],
    swarmers: [{ x: 0, z: 0 }, { x: 2, z: -6 }],
  })
  for (let i = 0; i < 20; i++) match.advance()
  expect(match.shards).toHaveLength(1)
  expect(match.shards[0]!.z).toBeLessThan(-0.02)
  for (let i = 0; i < 120; i++) match.advance()
  expect(match.shards).toHaveLength(0)
  expect(match.meter).toBe(1)
})

it('16 Scrap Shards fill the Multiball meter and the seventeenth stays available', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 2, vx: 0, vz: -28 }],
    swarmers: [
      ...Array.from({ length: 17 }, () => ({ x: 0, z: 1.5 })),
      { x: 2, z: -6 },
    ],
  })
  for (let i = 0; i < 160 && match.meter < 16; i++) match.advance()
  expect(match.wave.defeated).toBe(17)
  expect(match.meter).toBe(16)
  expect(match.shards).toHaveLength(1)
})
