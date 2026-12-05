import { expect, it } from 'vitest'
import type { Arrival } from '~/game/wave'
import { createMatch, type Match } from '~/game/match'

function advance(match: Match, ticks: number) {
  for (let i = 0; i < ticks; i++) match.advance()
}

function chargeMeter(arrivals: Arrival[] = []) {
  const match = createMatch({
    balls: [{ x: 0, z: 4.5, vx: 0, vz: -28 }],
    swarmers: [
      ...Array.from({ length: 5 }, () => ({ x: 0, z: 4 })),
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

it('five Scrap Shards arm Multiball until the next Bumper impact spends the meter on two extra Live balls', () => {
  const match = createMatch()
  match.flip(-1, true)
  advance(match, 488)
  match.flip(-1, false)
  match.flip(-1, true)
  match.flip(1, true)
  advance(match, 599)
  match.flip(1, false)
  for (let i = 0; i < 720 && !match.armed; i++) match.advance()
  expect(match.meter).toBe(5)
  expect(match.armed).toBe(true)
  expect(match.balls).toHaveLength(1)
  for (let i = 0; i < 240 && match.armed; i++) match.advance()
  expect(match.meter).toBe(0)
  expect(match.armed).toBe(false)
  expect(match.balls).toHaveLength(3)
  expect(match.multiballSeconds).toBe(10)
})

it.each([true, false])('banked scrap rearms on the later of timer expiry and the return to one ball (drain early: %s)', (drainEarly) => {
  const match = chargeMeter(Array.from({ length: 5 }, () => ({ x: 1.8, z: 2, arrives: 0.23 })))
  rebound(match)
  Object.assign(match.balls[2]!, { x: 1.8, z: 2.5, vx: 0, vz: -28 })
  advance(match, 54)
  expect(match.meter).toBe(5)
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

it('draining every Multiball together ends the timer and applies one last-ball drain penalty before Relaunch', () => {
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
