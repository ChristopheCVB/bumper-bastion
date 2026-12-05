import { expect, it } from 'vitest'
import { createMatch } from '~/game/match'

it('a square Kinetic hit defeats a Swarmer and keeps its heading with 5% speed loss', () => {
  const match = createMatch({
    balls: [{ x: -0.3, z: 0.4, vx: 12, vz: -16 }],
    arrivals: [{ x: 0, z: 0 }, { x: 2, z: -6 }],
  })
  match.advance()
  expect(match.wave.defeated).toBe(1)
  expect(match.wave.active).toHaveLength(1)
  expect(match.balls[0]!.vx).toBeCloseTo(11.4, 3)
  expect(match.balls[0]!.vz).toBeCloseTo(-15.166, 2)
})

it('a fast skim knocks the surviving Swarmer aside and slightly deflects the ball', () => {
  const match = createMatch({
    balls: [{ x: 0.50, z: 0.24, vx: 0, vz: -20 }],
    arrivals: [{ x: 0, z: 0 }],
  })
  for (let i = 0; i < 10; i++) match.advance()
  expect(match.wave.active).toHaveLength(1)
  expect(match.wave.active[0]!.hp).toBeGreaterThan(0)
  expect(match.wave.active[0]!.hp).toBeLessThan(1)
  expect(match.wave.active[0]!.x).toBeLessThan(0)
  expect(match.balls[0]!.vx).toBeGreaterThan(0)
  expect(match.balls[0]!.vz).toBeLessThan(-17)
})

it.each([-1, 1] as const)('a center shot from side %i crushes marching Swarmers and reaches the Crown', (side) => {
  const match = createMatch()
  match.flip(side, true)
  for (let i = 0; i < 480; i++) match.advance()
  match.flip(side, false)
  for (let i = 0; i < 180 && match.status !== 'Crown rebound'; i++) match.advance()
  expect(match.status).toBe('Crown rebound')
  expect(match.wave.defeated).toBe(3)
})

it.each(['arrivals', 'swarmers'] as const)('clears a custom %s roster when every Swarmer is defeated or escapes and the Gate survives', (roster) => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.5, vx: 0, vz: -20 }],
    [roster]: [{ x: 0, z: 0 }, { x: 1.2, z: 6.91, arrives: 0.1 }],
  })
  match.advance()
  expect(match.phase).toBe('live')
  expect(match.gateHp).toBe(6)
  for (let i = 0; i < 30; i++) match.advance()
  expect(match.wave.resolved).toBe(2)
  expect(match.wave.defeated).toBe(1)
  expect(match.gateHp).toBe(5)
  expect(match.phase).toBe('clear')
})

it('a sixth Swarmer reaching the Gate breaches it immediately and stops the wave', () => {
  const match = createMatch()
  match.flip(-1, true)
  for (let i = 0; i < 12000 && match.gateHp !== 0; i++) match.advance()
  expect(match.gateHp).toBe(0)
  expect(match.phase).toBe('lost')
  expect(match.wave.resolved).toBe(6)
  match.flip(-1, false)
  const survivors = match.wave.active.map(enemy => enemy.z)
  for (let i = 0; i < 240; i++) match.advance()
  expect(match.wave.active.map(enemy => enemy.z)).toEqual(survivors)
  expect(match.status).toBe('Bastion Gate breached')
})

it('a slower square hit leaves the Swarmer alive while the ball passes through contact', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 0.55, vx: 0, vz: -6 }],
    arrivals: [{ x: 0, z: 0 }],
  })
  for (let i = 0; i < 20; i++) match.advance()
  expect(match.wave.active).toHaveLength(1)
  expect(match.wave.active[0]!.hp).toBeGreaterThan(0.4)
  expect(match.wave.active[0]!.z).toBeLessThan(0)
})

it('sends eight opening trios through the center and alternating banks over 20 active seconds', () => {
  const match = createMatch()
  match.flip(-1, true)
  const center = [[0, -3.3], [0, -4.1], [0, -4.9]] as const
  const west = [[-1.25, -5.7], [1.25, -6.1], [-2.05, -6.8]] as const
  const east = [[1.25, -5.7], [-1.25, -6.1], [2.05, -6.8]] as const
  const beats = [center, west, center, east, center, west, center, east]
  let tick = 0
  for (const [group, trio] of beats.entries()) {
    const arrivalTick = Math.ceil(group * 4800 / 7)
    if (group > 0) {
      for (; tick < arrivalTick - 1; tick++) match.advance()
      expect(match.wave.active.length + match.wave.resolved).toBe(group * 3)
      match.advance()
      tick++
    }
    expect(match.wave.active.length + match.wave.resolved).toBe((group + 1) * 3)
    const arrivals = match.wave.active.slice(-3)
    for (const [lane, [x, z]] of trio.entries()) {
      expect(arrivals[lane]!.x).toBeCloseTo(x, 4)
      expect(arrivals[lane]!.z).toBeCloseTo(z, 2)
    }
  }
  expect(match.wave.total).toBe(24)
})
