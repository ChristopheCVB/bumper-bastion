import { expect, it } from 'vitest'
import { createMatch, type Match } from '~/game/match'

function advance(match: Match, ticks: number) {
  for (let tick = 0; tick < ticks; tick++) match.advance()
}

it('waits for the last scheduled Swarmer and a fresh flipper press to start the next wave', () => {
  const match = createMatch({
    waves: [
      [{ x: 2, z: 6.9 }, { x: 2, z: 6.9, arrives: 0.1 }],
      [{ x: 1, z: -5 }, { x: 0, z: 6.9, arrives: 0.1 }],
    ],
  })
  match.flip(-1, true)
  advance(match, 20)
  expect(match.phase).toBe('live')
  expect(match.wave.resolved).toBe(1)
  advance(match, 8)
  expect(match.phase).toBe('intermission')
  expect(match.waveNumber).toBe(1)
  expect(match.gateHp).toBe(4)
  const position = match.balls[0]!.z
  const angle = match.flippers[0]!.angle
  match.flip(-1, true)
  advance(match, 2400)
  expect(match.phase).toBe('intermission')
  expect(match.flippers[0]!.angle).toBe(angle)
  expect(match.balls[0]!.z).toBe(position)
  match.flip(1, true)
  expect(match.waveNumber).toBe(2)
  expect(match.phase).toBe('live')
  expect(match.wave.resolved).toBe(0)
  expect(match.wave.active.map(enemy => enemy.z)).toEqual([-5])
  advance(match, 8)
  expect(match.wave.active[0]!.z).toBeGreaterThan(-5)
})

it.each([1, 5])('resolves %i escaped Swarmers and the last-ball Drain before clearing a non-final wave', (escaped) => {
  const match = createMatch({
    balls: [{ x: 0, z: 7.45, vx: 0, vz: 12 }],
    waves: [
      Array.from({ length: escaped }, () => ({ x: 2, z: 6.9 })),
      [{ x: 1, z: -5 }],
    ],
  })
  match.advance()
  expect(match.balls).toHaveLength(0)
  expect(match.wave.resolved).toBe(escaped)
  if (escaped === 5) {
    expect(match.gateHp).toBe(0)
    match.flip(-1, true)
    advance(match, 500)
    expect(match.phase).toBe('lost')
    expect(match.waveNumber).toBe(1)
    expect(match.balls).toHaveLength(0)
    return
  }
  expect(match.gateHp).toBe(4)
  expect(match.phase).toBe('intermission')
  match.flip(-1, true)
  expect(match.phase).toBe('relaunch')
  expect(match.relaunchSeconds).toBe(2)
  expect(match.relaunchSide).toBe(-1)
  match.flip(1, true)
  advance(match, 479)
  expect(match.wave.active).toHaveLength(0)
  expect(match.balls).toHaveLength(0)
  match.advance()
  expect(match.phase).toBe('live')
  expect(match.balls[0]!.x).toBeGreaterThan(0)
  expect(match.wave.active.map(enemy => enemy.z)).toEqual([-5])
})

it.each([[4, 5], [12, 16]])('clears loose and in-flight Scrap Shards and resets Multiball meter charge from %i / %i on resume', (banked, capacity) => {
  const match = createMatch({
    capacity,
    balls: [{ x: 0, z: 4.5, vx: 0, vz: -28 }],
    waves: [[
      { x: 2, z: 6.9 },
      ...Array.from({ length: capacity }, () => ({ x: 0, z: 4 })),
      { x: 3, z: -6.9, arrives: 0.225 },
      ...Array.from({ length: banked }, () => ({ x: 1.8, z: 2, arrives: 0.235 })),
      { x: 2, z: 0, arrives: 1.2 },
    ], [{ x: 1, z: -5 }]],
  })

  advance(match, 54)
  expect(match.armed).toBe(true)
  // Defeat one Swarmer while the full meter leaves its Scrap Shard loose.
  Object.assign(match.balls[0]!, { x: 3, z: -6.4, vx: 0, vz: -28 })
  match.advance()
  Object.assign(match.balls[0]!, { x: 0, z: -5.03, vx: 0, vz: -12 })
  match.advance()
  expect(match.balls).toHaveLength(3)
  expect(match.multiballSeconds).toBe(10)

  // Cradle the first ball and use an extra ball to bank charge for the next Multiball.
  match.flip(-1, true)
  Object.assign(match.balls[0]!, { x: -1.87, z: -0.15, vx: 0, vz: 5.4 })
  Object.assign(match.balls[1]!, { x: 1.8, z: 2.5, vx: 0, vz: -28 })
  advance(match, 231)
  expect(match.balls[0]!.cradle).toBe(-1)
  Object.assign(match.balls[2]!, { x: 2, z: 0.5, vx: 0, vz: -28 })
  advance(match, 4)
  expect(match.phase).toBe('intermission')
  expect(match.meter).toBe(banked)
  expect(match.shards).toHaveLength(2)
  expect(match.shards.filter(shard => shard.ball)).toHaveLength(1)
  const waveTime = match.wave.elapsedSeconds
  expect(waveTime).toBeGreaterThan(1)
  const remaining = match.multiballSeconds
  expect(remaining).toBeGreaterThan(8)
  expect(remaining).toBeLessThan(10)
  const crown = match.bumpers.find(bumper => bumper.name === 'Crown')!
  const balls = () => match.balls.map(({ id, x, z, vx, vz, cradle, cradleTime }) => ({ id, x, z, vx, vz, cradle, cradleTime }))
  const atClear = balls()
  expect(atClear).toHaveLength(3)
  expect(crown.impacts).toBe(1)

  advance(match, 4800)
  expect(match.wave.elapsedSeconds).toBe(waveTime)
  expect(match.multiballSeconds).toBe(remaining)
  expect(match.meter).toBe(banked)
  expect(match.shards).toHaveLength(2)
  match.flip(1, true)
  expect(match.meter).toBe(0)
  expect(match.shards).toHaveLength(0)
  expect(match.gateHp).toBe(5)
  expect(crown.impacts).toBe(1)
  expect(balls()).toEqual(atClear)
  expect(match.multiballSeconds).toBe(remaining)
})

it('freezes a cradled ball when its flipper is released during intermission and shoots on resume', () => {
  const match = createMatch({
    waves: [[{ x: 2, z: 6.9, arrives: 1.2 }], [{ x: 1, z: -5 }]],
  })
  match.flip(-1, true)
  advance(match, 300)
  expect(match.phase).toBe('intermission')
  match.flip(-1, false)
  advance(match, 600)
  const [ball] = match.balls
  expect(ball!.cradle).toBe(-1)
  expect(ball!.vz).toBe(0)
  match.flip(1, true)
  expect(ball!.cradle).toBeNull()
  expect(ball!.vz).toBeLessThan(0)
})
