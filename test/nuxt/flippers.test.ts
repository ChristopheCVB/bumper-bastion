import { expect, it } from 'vitest'
import { createMatch, type Side } from '~/game/match'

const sides: Side[] = [-1, 1]

it.each(sides)('a timed tap sends the incoming ball up the table from side %i', (side) => {
  const match = createMatch()
  match.flip(side, true)
  match.flip(side, false)
  for (let i = 0; i < 160; i++) match.advance()
  match.flip(side, true)
  for (let i = 0; i < 12; i++) match.advance()
  match.flip(side, false)
  const [ball] = match.balls
  expect(match.status).toBe('Tap shot')
  expect(ball!.vz).toBeLessThan(-18)
  expect(ball!.vx * side).toBeLessThan(0)
})

it.each(sides)('holding side %i cradles the ball until that flipper releases its bank shot', (side) => {
  const match = createMatch()
  match.flip(side, true)
  for (let i = 0; i < 260; i++) match.advance()
  const ball = match.balls[0]!
  expect(ball.cradle).toBe(side)
  const guide = match.aimDots()
  expect(guide.some((dot, i) => i > 0 && (dot[0] - guide[i - 1]![0]) * side > 0)).toBe(true)
  match.flip(side === -1 ? 1 : -1, false)
  expect(ball.cradle).toBe(side)
  for (let i = 0; i < 20; i++) match.advance()
  expect(match.aimDots()[0]).not.toEqual(guide[0])
  match.flip(side, false)
  expect(ball.cradle).toBeNull()
  expect(ball.vz).toBeLessThan(-10)
  expect(ball.vx * side).toBeLessThan(0)
  expect(match.aimDots()).toHaveLength(0)
})

it('rebounds a center shot from the Crown on the five-Bumper Aligned table', () => {
  const match = createMatch({ balls: [{ x: 0, z: -4.7, vx: 0, vz: -26 }] })
  for (let i = 0; i < 10; i++) match.advance()
  expect(match.bumpers).toHaveLength(5)
  expect(match.bumpers.every(bumper => bumper.tier === 0)).toBe(true)
  expect(match.balls[0]!.vz).toBeGreaterThan(0)
})

it('a center Drain removes a Live ball while a side bank turns a ball back in', () => {
  const match = createMatch({ balls: [
    { x: 0, z: 7.3, vx: 0, vz: 12 },
    { x: 3.2, z: 4.7, vx: 0, vz: 14 },
  ] })
  for (let i = 0; i < 16; i++) match.advance()
  expect(match.balls).toHaveLength(1)
  expect(match.balls[0]!.vx).toBeLessThan(0)
})

it.each(sides)('a fast ball meets the thin rising flipper on side %i and its tip shoots wider than its heel', (side) => {
  function shotAt(x: number) {
    const match = createMatch({ balls: [{ x: side * x, z: 5.84, vx: 0, vz: 29 }] })
    match.flip(side, true)
    for (let i = 0; i < 10; i++) match.advance()
    expect(match.status).toBe('Tap shot')
    expect(match.balls[0]!.vz).toBeLessThan(0)
    return Math.abs(match.balls[0]!.vx)
  }
  expect(shotAt(1.0)).toBeGreaterThan(shotAt(2.2))
})
