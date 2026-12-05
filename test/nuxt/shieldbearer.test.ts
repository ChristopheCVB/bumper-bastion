import { expect, it } from 'vitest'
import { createMatch } from '~/game/match'

it('rebounds a frontal Kinetic hit from the intact Gate-facing plate', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.55, vx: 0, vz: -20 }],
    swarmers: [{ x: 0, z: 0, role: 'Shieldbearer' }],
  })
  match.advance()
  expect(match.balls[0]!.vz).toBeGreaterThan(18)
  expect(match.wave.active[0]).toMatchObject({ armored: true, hp: 1 })
})

it('a rear Kinetic hit breaks the plate and deals normal damage on the same contact', () => {
  const match = createMatch({
    balls: [{ x: 0, z: -0.55, vx: 0, vz: 6 }],
    swarmers: [{ x: 0, z: 0, role: 'Shieldbearer' }],
  })
  match.advance()
  const shieldbearer = match.wave.active[0]!
  expect(shieldbearer.armored).toBe(false)
  expect(shieldbearer.hp).toBeCloseTo(0.55, 2)
})

it.each([
  { face: 'front', z: -7.15, hp: 1 },
  { face: 'rear', z: -4.7, hp: 0.47 },
])('a Cannon projectile striking the $face of an armored Shieldbearer leaves $hp HP', ({ z, hp }) => {
  // Nine hits arm the Crown and fire its Tier 1 slug.
  const match = createMatch({
    balls: Array.from({ length: 9 }, () => ({ x: 0.9, z: -5.95, vx: -8, vz: 0 })),
    swarmers: [{ x: 0, z, role: 'Shieldbearer' }],
  })
  match.advance()
  expect(match.slugs).toHaveLength(1)
  for (let tick = 0; tick < 30 && match.slugs.length; tick++) match.advance()
  expect(match.slugs).toHaveLength(0)
  expect(match.wave.active[0]).toMatchObject({ armored: true, hp })
})
