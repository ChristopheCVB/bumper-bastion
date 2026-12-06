import { expect, it } from 'vitest'
import type { Arrival } from '~/game/wave'
import { createMatch, type Match } from '~/game/match'

function advance(match: Match, ticks: number) {
  for (let i = 0; i < ticks; i++) match.advance()
}

function chargeMeter(arrivals: Arrival[] = [], pickups = 16) {
  const match = createMatch({
    balls: [{ x: 0, z: 4.5, vx: 0, vz: -28 }],
    arrivals: [
      ...Array.from({ length: pickups }, () => ({ x: 0, z: 4 })),
      ...arrivals,
      { x: 1.5, z: -6, arrives: 30 },
    ],
  })
  advance(match, 54)
  return match
}

function rebound(match: Match) {
  Object.assign(match.balls[0]!, { x: 0, z: -5.03, vx: 0, vz: -12 })
  match.advance()
}

it('15 Scrap Shards leave a single Live ball charging and 16 arm its next Bumper impact', () => {
  const match = chargeMeter([{ x: 1.8, z: 2, arrives: 0.23 }], 15)
  expect(match.meter).toBe(15)
  expect(match.armed).toBe(false)
  Object.assign(match.balls[0]!, { x: 1.8, z: 2.5, vx: 0, vz: -28 })
  advance(match, 54)
  expect(match.meter).toBe(16)
  expect(match.armed).toBe(true)
  expect(match.balls).toHaveLength(1)
  rebound(match)
  expect(match.meter).toBe(0)
  expect(match.armed).toBe(false)
  expect(match.balls).toHaveLength(3)
  expect(match.multiballSeconds).toBe(10)
})

it.each([true, false])('banked scrap rearms on the later of timer expiry and the return to one ball (drain early: %s)', (drainEarly) => {
  const match = chargeMeter(Array.from({ length: 16 }, () => ({ x: 1.8, z: 2, arrives: 0.23 })))
  rebound(match)
  Object.assign(match.balls[2]!, { x: 1.8, z: 2.5, vx: 0, vz: -28 })
  advance(match, 54)
  expect(match.meter).toBe(16)
  expect(match.armed).toBe(false)

  // Catch two balls on the flippers, then let the third fall through the Drain.
  match.flip(-1, true)
  match.flip(1, true)
  for (const [i, side] of [-1, 1].entries()) {
    Object.assign(match.balls[i]!, { x: side * 1.87, z: -0.15, vx: 0, vz: 5.4 })
  }
  Object.assign(match.balls[2]!, { x: 0, z: 8, vx: 0, vz: 12 })
  advance(match, 240)
  expect(match.balls.map(ball => ball.cradle)).toEqual([-1, 1])
  function drainRight() {
    match.flip(1, false)
    Object.assign(match.balls[1]!, { x: 0, z: 8, vx: 0, vz: 12 })
    match.advance()
  }
  if (drainEarly) drainRight()
  expect(match.armed).toBe(false)
  const elapsedTicks = 54 + 240 + Number(drainEarly)
  advance(match, 2400 - elapsedTicks - 1)
  expect(match.multiballSeconds).toBeGreaterThan(0)
  match.advance()
  expect(match.multiballSeconds).toBe(0)
  if (!drainEarly) {
    expect(match.balls).toHaveLength(2)
    expect(match.armed).toBe(false)
    drainRight()
  }
  expect(match.gateHp).toBe(6)
  expect(match.armed).toBe(true)
  match.flip(-1, false)
  rebound(match)
  expect(match.balls).toHaveLength(3)
  expect(match.multiballSeconds).toBe(10)
})

it('draining all Live balls together ends Multiball and applies one drain penalty before Relaunch', () => {
  const match = chargeMeter()
  rebound(match)
  for (const ball of match.balls) Object.assign(ball, { x: 0, z: 8, vx: 0, vz: 12 })
  match.advance()
  expect(match.phase).toBe('relaunch')
  expect(match.multiballSeconds).toBe(0)
  expect(match.balls).toHaveLength(0)
  expect(match.gateHp).toBe(5)
  advance(match, 480)
  expect(match.phase).toBe('live')
  expect(match.balls).toHaveLength(1)
})

function playOpeningShots(cradleTicks: number) {
  const match = createMatch()
  match.flip(-1, true)
  match.flip(1, true)
  let armedBeforeImpact = false
  for (let tick = 0; tick < 14400 && match.wave.resolved < 24 && match.multiballSeconds === 0; tick++) {
    const ball = match.balls[0]
    if (ball?.cradle && ball.cradleTime >= cradleTicks / 240) {
      const side = ball.cradle
      match.flip(side, false)
      match.flip(side, true)
    }
    armedBeforeImpact = match.armed
    match.advance()
  }
  return { match, armedBeforeImpact }
}

it('activates Multiball in the opening wave using flipper shots', () => {
  const { match, armedBeforeImpact } = playOpeningShots(1)
  expect(armedBeforeImpact).toBe(true)
  expect(match.balls).toHaveLength(3)
  expect(match.multiballSeconds).toBe(10)
  expect(match.meter).toBe(0)
})

it('can clear the opening wave with the Gate intact before activating Multiball', () => {
  const { match } = playOpeningShots(24)
  expect(match.wave.resolved).toBe(24)
  expect(match.gateHp).toBeGreaterThan(0)
  expect(match.multiballSeconds).toBe(0)
})
