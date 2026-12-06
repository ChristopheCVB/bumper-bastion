import { expect, it } from 'vitest'
import { mixedFormation } from '~/game/formations'
import { createMatch } from '~/game/match'

it('rebounds a frontal Kinetic hit from the intact Gate-facing plate', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.55, vx: 0, vz: -20 }],
    arrivals: [{ x: 0, z: 0, role: 'Shieldbearer' }],
  })
  match.advance()
  expect(match.balls[0]!.vz).toBeGreaterThan(18)
  expect(match.wave.active[0]).toMatchObject({ armored: true, hp: 1 })
})

it('a rear Kinetic hit breaks the plate and deals normal damage on the same contact', () => {
  const match = createMatch({
    balls: [{ x: 0, z: -0.55, vx: 0, vz: 6 }],
    arrivals: [{ x: 0, z: 0, role: 'Shieldbearer' }],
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
    arrivals: [{ x: 0, z, role: 'Shieldbearer' }],
  })
  match.advance()
  expect(match.slugs).toHaveLength(1)
  for (let tick = 0; tick < 30 && match.slugs.length; tick++) match.advance()
  expect(match.slugs).toHaveLength(0)
  expect(match.wave.active[0]).toMatchObject({ armored: true, hp })
})

it.each([
  { group: 3, side: -1, releaseTick: 1026, result: 'Shieldbearer crushed' },
  { group: 7, side: 1, releaseTick: 4185, result: 'Rear hit broke armor' },
] as const)('can bank a cradled ball into the rear of the Wave 2 group $group Shieldbearer', ({ side, releaseTick, result }) => {
  const match = createMatch({ waves: [[{ x: 2, z: 6.9 }], mixedFormation(2, () => 0.25)] })
  match.flip(side, true)
  match.advance()
  match.flip(side === -1 ? 1 : -1, true)
  for (let tick = 0; tick < releaseTick; tick++) match.advance()
  expect(match.balls[0]!.cradle).toBe(side)

  match.flip(side, false)
  for (let tick = 0; tick < 600 && match.status !== result; tick++) match.advance()
  expect(match.status).toBe(result)
  expect(match.balls).toHaveLength(1)
})

it('reports one armor break on the rear contact tick even when the Shieldbearer is crushed', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.55, vx: 0, vz: -20 }],
    arrivals: [{ x: 0, z: 0, role: 'Shieldbearer' }],
  })
  let tick = 1
  const breaks: number[] = []
  match.onArmorBreak(() => breaks.push(tick))
  match.advance()
  expect(breaks).toEqual([])

  const ball = match.balls[0]!
  Object.assign(ball, { x: 0, z: -0.75, vx: 0, vz: 20 })
  for (tick = 2; tick <= 15; tick++) match.advance()
  expect(match.wave.defeated).toBe(1)
  expect(breaks).toEqual([4])
})
