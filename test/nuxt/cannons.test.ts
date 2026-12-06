import { expect, it } from 'vitest'
import { createMatch } from '~/game/match'

it('charges the Crown once on a glancing rebound and again only after separation', () => {
  const approach = { x: 0.1, z: -6.84, vx: 4, vz: 2 }
  const match = createMatch({ balls: [approach], arrivals: [{ x: 2, z: 2 }] })
  const crown = match.bumpers.find(bumper => bumper.name === 'Crown')!
  match.advance()
  expect(crown.impacts).toBe(1)
  // Continued pressure against the same face without an intervening separation.
  Object.assign(match.balls[0]!, approach)
  match.advance()
  expect(crown.impacts).toBe(1)
  Object.assign(match.balls[0]!, { x: 0, z: -7.3, vx: 0, vz: 0 })
  match.advance()
  Object.assign(match.balls[0]!, approach)
  match.advance()
  expect(crown.impacts).toBe(2)
})

function crownApproach() {
  return { x: 0, z: -6.86, vx: 0, vz: 8 }
}

it.each([
  [8, 0, 0], [9, 1, 1], [17, 1, 9], [18, 2, 10], [35, 2, 27], [36, 3, 30], [37, 3, 33],
])('%i impacts leave the Crown at Tier %i and emit %i slugs', (impacts, tier, slugs) => {
  const match = createMatch({
    balls: Array.from({ length: impacts }, crownApproach),
    arrivals: [{ x: 0, z: -1 }, { x: 2, z: 2 }],
  })
  match.advance()
  expect(match.bumpers.find(bumper => bumper.name === 'Crown')!.tier).toBe(tier)
  expect(match.bumpers.filter(bumper => bumper.name !== 'Crown').every(bumper => bumper.tier === 0)).toBe(true)
  expect(match.slugs).toHaveLength(slugs)
  if (tier === 3) {
    const spread = match.slugs.slice(-3)
    expect(spread.map(slug => Math.sign(slug.vx))).toEqual([-1, 0, 1])
    expect(spread.every(slug => slug.vz > 0)).toBe(true)
  }
})

it('a Tier 3 spread damages the nearby Swarmer and knocks it back', () => {
  const match = createMatch({
    balls: Array.from({ length: 35 }, crownApproach),
    arrivals: [{ x: 2.8, z: 3, arrives: 0.05 }, { x: 0, z: -4, arrives: 0.05 }],
  })
  match.advance()
  for (const ball of match.balls) Object.assign(ball, { x: -1, z: 2, vx: 0, vz: 0 })
  for (let i = 0; i < 30; i++) match.advance()
  Object.assign(match.balls[0]!, crownApproach())
  for (let i = 0; i < 50; i++) match.advance()
  const [far, near] = match.wave.active
  expect(far!.hp).toBe(1)
  expect(near!.hp).toBeLessThan(0.5)
  expect(near!.z).toBeGreaterThan(-3.55)
})

it('a tier-up freezes the ball and enemy for exactly 25 ms', () => {
  const match = createMatch({ balls: Array.from({ length: 9 }, crownApproach), arrivals: [{ x: 2, z: 2 }] })
  match.advance()
  const ball = match.balls[0]!
  const enemy = match.wave.active[0]!
  const positions = [ball.z, enemy.z]
  for (let i = 0; i < 6; i++) match.advance()
  expect([ball.z, enemy.z]).toEqual(positions)
  match.advance()
  expect(ball.z).toBeLessThan(positions[0]!)
  expect(enemy.z).toBeGreaterThan(positions[1]!)
})

it('a coincident impact fires just once and postpones the next automatic volley for 2.4 seconds', () => {
  const match = createMatch({
    balls: Array.from({ length: 9 }, crownApproach),
    arrivals: [{ x: 2, z: 2 }, { x: -1, z: -6, arrives: 3 }],
  })
  const advance = (ticks: number) => {
    for (let i = 0; i < ticks; i++) match.advance()
  }
  match.advance()
  // Keep one ball cradled while the spare balls leave play.
  match.flip(-1, true)
  Object.assign(match.balls[0]!, { x: -1.87, z: -0.15, vx: 0, vz: 5.4 })
  for (const ball of match.balls.slice(1)) ball.z = 8
  advance(6 + 575)
  expect(match.balls[0]!.cradle).toBe(-1)
  expect(match.slugs).toHaveLength(0)
  match.flip(-1, false)
  Object.assign(match.balls[0]!, crownApproach())
  match.advance()
  expect(match.slugs).toHaveLength(1)
  const crown = match.bumpers.find(bumper => bumper.name === 'Crown')!
  expect(crown.volleys).toBe(2)
  match.flip(-1, true)
  Object.assign(match.balls[0]!, { x: -1.87, z: -0.15, vx: 0, vz: 5.4 })
  advance(575)
  expect(match.slugs).toHaveLength(0)
  expect(crown.volleys).toBe(2)
  match.advance()
  expect(match.slugs).toHaveLength(1)
  expect(crown.volleys).toBe(3)
})

it('consecutive Crown rebounds on the same shot ring at a rising pitch', () => {
  const tones: number[] = []
  const match = createMatch({
    balls: [crownApproach()], arrivals: [{ x: 2, z: 2 }], onBounce: pitch => tones.push(pitch),
  })
  for (let i = 0; i < 80; i++) match.advance()
  expect(tones.length).toBeGreaterThanOrEqual(2)
  expect(tones[1]!).toBeGreaterThan(tones[0]!)
})
