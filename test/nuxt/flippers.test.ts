import { expect, it } from 'vitest'
import { ballRadius, batLength, batRadius, createMatch, table, type Side } from '~/game/match'
import { createReturnGuideFeed } from '../fixtures/flipper-feed'

const sides: Side[] = [-1, 1]

it('fits two released flippers across the playfield with a two-ball Flipper tip gap', () => {
  const match = createMatch()
  const tips = match.flippers.map((flipper) => {
    expect(flipper.angle * 180 / Math.PI).toBeCloseTo(-28, 8)
    expect(Math.abs(flipper.x)).toBeCloseTo(2.313, 3)
    return flipper.x - flipper.side * (batLength * Math.cos(flipper.angle) + batRadius)
  })
  expect(tips[1]! - tips[0]!).toBeCloseTo(0.92, 8)
  const span = match.flippers.reduce((width, flipper) => width + batLength * Math.cos(flipper.angle), 0)
  expect(span / (2 * table.halfWidth) * 100).toBeCloseTo(46.9, 1)
})

it.each(sides)('raises the flipper on side %i through 52 degrees in exactly twelve steps', (side) => {
  const match = createMatch()
  const bat = match.flippers[side === -1 ? 0 : 1]!
  match.flip(side, true)
  for (let tick = 1; tick <= 12; tick++) {
    match.advance()
    expect(bat.angle * 180 / Math.PI).toBeCloseTo(-28 + tick * 52 / 12, 8)
  }
  const lifted = bat.angle
  match.advance()
  expect(bat.angle).toBe(lifted)
})

it.each(sides)('a slow feed on side %i rolls from the Return guide across the released bat', (side) => {
  const match = createReturnGuideFeed(side)
  const ball = match.balls[0]!
  let ticks = 0
  while (side * ball.x > 0.6 && ticks < 360) {
    ticks++
    const previousX = ball.x
    const previousSpeed = Math.hypot(ball.vx, ball.vz)
    match.advance()
    // The center of a rolling ball descends along one 28-degree line, through the heel.
    expect(ball.z).toBeCloseTo(5.165865 + (3.15 - side * ball.x) * Math.tan(28 * Math.PI / 180), 4)
    expect(side * ball.x).toBeLessThan(side * previousX)
    expect(Math.abs(Math.hypot(ball.vx, ball.vz) - previousSpeed)).toBeLessThan(0.02)
    expect(Math.abs(ball.vz - Math.abs(ball.vx) * Math.tan(28 * Math.PI / 180))).toBeLessThan(0.001)
  }
  expect(side * ball.x).toBeLessThanOrEqual(0.6)
  expect(ticks / 240).toBeCloseTo(1.1, 1)
})

it.each(sides)('aims a rolling feed across, up the center or up the same side by delaying the press on side %i', (side) => {
  function upperLane(pressTick: number) {
    const match = createReturnGuideFeed(side)
    const ball = match.balls[0]!
    for (let tick = 0; tick < pressTick; tick++) match.advance()
    match.flip(side, true)
    for (let tick = 0; tick < 240 && ball.z > -2; tick++) {
      if (tick === 12) match.flip(side, false)
      expect(Math.abs(ball.x)).toBeLessThan(3.40)
      match.advance()
    }
    expect(ball.z).toBeLessThanOrEqual(-2)
    return side * ball.x
  }
  expect(upperLane(218)).toBeLessThan(-1.3)
  expect(Math.abs(upperLane(241))).toBeLessThan(0.65)
  expect(upperLane(267)).toBeGreaterThan(1.3)
})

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
  const bat = match.flippers[side === -1 ? 0 : 1]!
  const inward = -(ball.x - bat.x) * side
  const forward = bat.z - ball.z
  const along = inward * Math.cos(bat.angle) + forward * Math.sin(bat.angle)
  expect(along).toBeGreaterThan(0)
  expect(along).toBeLessThan(batLength)
  expect(forward * Math.cos(bat.angle) - inward * Math.sin(bat.angle)).toBeCloseTo(ballRadius + batRadius, 8)
  const guide = match.aimDots()
  expect(guide.some((dot, i) => i > 0 && (dot[0] - guide[i - 1]![0]) * side > 0)).toBe(true)
  match.flip(side === -1 ? 1 : -1, false)
  expect(ball.cradle).toBe(side)
  for (let i = 0; i < 20; i++) match.advance()
  const releaseGuide = match.aimDots()
  expect(releaseGuide[0]).not.toEqual(guide[0])
  match.flip(side, false)
  expect(ball.cradle).toBeNull()
  expect(ball.vz).toBeLessThan(-10)
  expect(ball.vx * side).toBeLessThan(0)
  expect(match.aimDots()).toHaveLength(0)
  for (const [x, , z] of releaseGuide) {
    for (let tick = 0; tick < 4; tick++) match.advance()
    expect(ball.x).toBeCloseTo(x, 8)
    expect(ball.z).toBeCloseTo(z, 8)
  }
})

it.each([
  { interception: 'a marching Swarmer', releaseTick: 260 },
  { interception: 'an arriving Swarmer trio', releaseTick: 1362 },
])('ends the bank guide before $interception can intercept the released ball', ({ releaseTick }) => {
  const match = createMatch()
  match.flip(-1, true)
  for (let tick = 0; tick < releaseTick; tick++) match.advance()
  const guide = match.aimDots()
  expect(guide.length).toBeGreaterThan(20)
  match.flip(-1, false)
  for (const [x, , z] of guide) {
    for (let tick = 0; tick < 4; tick++) match.advance()
    expect(match.balls[0]!.x).toBeCloseTo(x, 8)
    expect(match.balls[0]!.z).toBeCloseTo(z, 8)
  }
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

it('keeps a Live ball outside the rising flipper when its tip overtakes a moving ball', () => {
  const match = createMatch({ balls: [{
    x: 0.39372108400786154, z: 6.633611994180822, vx: -10.559684142004986, vz: -15.480361034380994,
  }] })
  const ball = match.balls[0]!
  const bat = match.flippers[1]!
  match.flip(1, true)
  for (let tick = 1; tick <= 12; tick++) {
    match.advance()
    const dx = -Math.cos(bat.angle)
    const dz = -Math.sin(bat.angle)
    const along = Math.max(0, Math.min(batLength, (ball.x - bat.x) * dx + (ball.z - bat.z) * dz))
    const distance = Math.hypot(ball.x - bat.x - along * dx, ball.z - bat.z - along * dz)
    expect(distance, `stroke tick ${tick}`).toBeGreaterThanOrEqual(ballRadius + batRadius - 1e-8)
  }
})

it.each(sides)('a fast ball meets the thin rising flipper on side %i and its heel sends it farther across than its tip', (side) => {
  function shotAt(x: number) {
    const match = createMatch({ balls: [{ x: side * x, z: 5.84, vx: 0, vz: 29 }] })
    match.flip(side, true)
    for (let i = 0; i < 10; i++) match.advance()
    expect(match.status).toBe('Tap shot')
    expect(match.balls[0]!.vz).toBeLessThan(0)
    return Math.abs(match.balls[0]!.vx)
  }
  expect(shotAt(2.2)).toBeGreaterThan(shotAt(1.0))
})
