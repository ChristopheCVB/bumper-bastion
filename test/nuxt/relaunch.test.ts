import { expect, it } from 'vitest'
import { createMatch, type Match } from '~/game/match'

const draining = { x: 0, z: 7.45, vx: 0, vz: 12 }

function advance(match: Match, ticks: number) {
  for (let i = 0; i < ticks; i++) match.advance()
}

it('losing the final Live ball costs one Gate HP and starts a two-second Relaunch', () => {
  const match = createMatch({ balls: [draining] })
  match.advance()
  expect(match.gateHp).toBe(5)
  expect(match.balls).toHaveLength(0)
  expect(match.phase).toBe('relaunch')
  expect(match.relaunchSeconds).toBe(2)
})

it.each([-1, 1] as const)('with no new press the Relaunch feeds the flipper opposite the opening side %i', (side) => {
  const match = createMatch()
  match.flip(side, true)
  advance(match, 176)
  match.flip(side, false)
  for (let i = 0; i < 720 && match.phase === 'live'; i++) match.advance()
  expect(match.phase).toBe('relaunch')
  const positions = match.wave.active.map(enemy => enemy.z)
  advance(match, 479)
  expect(match.balls).toHaveLength(0)
  expect(match.wave.active.map(enemy => enemy.z)).toEqual(positions)
  match.advance()
  expect(match.phase).toBe('live')
  expect(match.balls).toHaveLength(1)
  expect(match.balls[0]!.x * side).toBeLessThan(0)
  expect(match.wave.active.map(enemy => enemy.z)).toEqual(positions)
  match.advance()
  expect(match.wave.active[0]!.z).toBeGreaterThan(positions[0]!)
})

it.each([-1, 1] as const)('the last countdown press selects side %i even after release', (side) => {
  const match = createMatch({ balls: [draining] })
  match.advance()
  match.flip(side === 1 ? -1 : 1, true)
  advance(match, 240)
  expect(match.relaunchSeconds).toBe(1)
  match.flip(side, true)
  match.flip(side, false)
  expect(match.relaunchSide).toBe(side)
  advance(match, 240)
  expect(match.balls).toHaveLength(1)
  expect(match.balls[0]!.x * side).toBeGreaterThan(0)
})

it('a Swarmer reaching the Gate as several balls drain deals damage alongside the single Drain penalty', () => {
  const match = createMatch({
    balls: [draining, draining],
    swarmers: [{ x: 2, z: 6.9 }, { x: 0, z: -6 }],
  })
  match.advance()
  expect(match.gateHp).toBe(4)
  expect(match.phase).toBe('relaunch')
  expect(match.wave.resolved).toBe(1)
})

it('the final Drain breaches the Gate after simultaneous Swarmer damage and cancels Relaunch', () => {
  const match = createMatch({
    balls: [draining],
    swarmers: Array.from({ length: 5 }, () => ({ x: 2, z: 6.9 })),
  })
  match.advance()
  expect(match.gateHp).toBe(0)
  expect(match.phase).toBe('lost')
  expect(match.relaunchSeconds).toBe(0)
  match.flip(1, true)
  advance(match, 481)
  expect(match.balls).toHaveLength(0)
  expect(match.phase).toBe('lost')
})
