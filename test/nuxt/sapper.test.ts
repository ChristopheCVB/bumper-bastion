import { expect, it } from 'vitest'
import { mixedFormation } from '~/game/formations'
import { createMatch, stepSeconds } from '~/game/match'

it.each([
  [0.49, 0.5, 'West', 'East'],
  [0.5, 0.95, 'East', 'East'],
] as const)('makes independent Web-Sapper lane selections on Wave 2 beats two and six (%s, %s)', (first, second, firstLane, secondLane) => {
  const draws = [first, second]
  const match = createMatch({ waves: [[{ x: 2, z: 6.9 }], mixedFormation(2, () => draws.shift()!)] })
  match.flip(-1, true)
  match.advance()
  match.flip(1, true)
  expect(match.waveNumber).toBe(2)
  expect(match.wave.active.map(enemy => enemy.role)).toEqual(['Swarmer', 'Swarmer', 'Swarmer'])
  for (let group = 2; group <= 6; group++) {
    const previousIds = new Set(match.wave.active.map(enemy => enemy.id))
    const tick = (beat: number) => Math.ceil((beat - 1) * 20 / 7 / stepSeconds)
    for (let i = tick(group - 1); i < tick(group); i++) match.advance()
    const arrivals = match.wave.active.filter(enemy => !previousIds.has(enemy.id))
    expect(arrivals.filter(enemy => enemy.role === 'Swarmer')).toHaveLength(3)
    const sappers = arrivals.filter(enemy => enemy.role === 'Web-Sapper')
    expect(sappers.map(enemy => enemy.target)).toEqual(group === 2 ? [firstLane] : group === 6 ? [secondLane] : [])
  }
})

it('a web silences only its target Cannon until a fresh Bumper impact restores and upgrades it', () => {
  const approach = (x: number) => ({ x, z: -2.22, vx: 0, vz: -12 })
  const match = createMatch({
    balls: [...Array.from({ length: 17 }, () => approach(-2.35)), ...Array.from({ length: 9 }, () => approach(2.35))],
    arrivals: [
      { x: -2.35, z: -4.31, arrives: 0.1, role: 'Web-Sapper', target: 'West' },
      { x: 0, z: 2, arrives: 0.1 },
    ],
  })
  const west = match.bumpers.find(b => b.name === 'West')!
  const east = match.bumpers.find(b => b.name === 'East')!
  match.advance()
  expect([west.tier, east.tier]).toEqual([1, 1])

  match.flip(-1, true)
  Object.assign(match.balls[0]!, { x: -1.87, z: -0.15, vx: 0, vz: 5.4 })
  for (const ball of match.balls.slice(1)) Object.assign(ball, { x: 0, z: 8 })
  for (let i = 0; i < 6 + 575; i++) match.advance()
  expect(west.jammed).toBe(true)
  expect(match.wave.active).toHaveLength(2)
  match.advance()
  expect(match.slugs.map(slug => Math.sign(slug.x))).toEqual([1])

  match.flip(-1, false)
  Object.assign(match.balls[0]!, approach(-2.35))
  match.advance()
  expect(west.jammed).toBe(false)
  expect([west.impacts, west.tier]).toEqual([18, 2])
  expect(match.wave.active.find(enemy => enemy.role === 'Web-Sapper')?.hp).toBeCloseTo(0.29)
})

it('dates the Web-Sapper attack even when a Bumper impact clears its web before the next frame', () => {
  const match = createMatch({
    balls: [{ x: 0, z: 2, vx: 0, vz: 0 }],
    arrivals: [{ x: 2.35, z: -4.304, role: 'Web-Sapper', target: 'East' }],
  })
  const east = match.bumpers.find(bumper => bumper.name === 'East')!
  match.advance()
  const spider = match.wave.active[0]!
  expect(spider.webCastAt).toBeUndefined()
  expect(east.jammed).toBe(false)
  match.advance()
  expect(east.jammed).toBe(true)
  const castTime = match.wave.elapsedSeconds
  Object.assign(match.balls[0]!, { x: 2.35, z: -2.22, vx: 0, vz: -12 })
  match.advance()
  expect(east.jammed).toBe(false)
  expect(spider.webCastAt).toBe(castTime)
})
