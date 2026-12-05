import { expect, it } from 'vitest'
import { createMatch, stepSeconds } from '~/game/match'

it('plays eight trios on each approved schedule and adds specialists on their own beats', () => {
  const match = createMatch()
  match.flip(-1, true)
  const schedules = [
    { seconds: 20, total: 24, sappers: [], shields: [] },
    { seconds: 20, total: 28, sappers: [2, 6], shields: [3, 7] },
    { seconds: 18, total: 28, sappers: [2, 6], shields: [3, 7] },
    { seconds: 17, total: 29, sappers: [2, 4, 6], shields: [3, 7] },
    { seconds: 16, total: 30, sappers: [2, 4, 6], shields: [3, 5, 7] },
  ]
  for (const [index, schedule] of schedules.entries()) {
    expect(match.waveNumber).toBe(index + 1)
    expect(match.wave.total).toBe(schedule.total)
    let tick = 0
    for (let group = 1; group <= 8; group++) {
      if (group > 1) {
        const arrival = Math.ceil((group - 1) * schedule.seconds / (7 * stepSeconds))
        for (; tick < arrival - 1; tick++) match.advance()
        expect(match.wave.active).toHaveLength(0)
        match.advance()
        tick++
      }
      const roles = ['Swarmer', 'Swarmer', 'Swarmer']
      if (schedule.sappers.includes(group)) roles.push('Web-Sapper')
      if (schedule.shields.includes(group)) roles.push('Shieldbearer')
      expect(match.wave.active.map(enemy => enemy.role).sort()).toEqual(roles.sort())
      for (const enemy of [...match.wave.active]) match.wave.damage(enemy, 1)
    }
    // The final Swarmer can fall on the same tick as a last-ball Drain.
    if (index === 4) Object.assign(match.balls[0]!, { z: 8, x: 0, cradle: null })
    match.advance()
    expect(match.phase).toBe('intermission')
    match.flip(1, false)
    match.flip(1, true)
  }
  expect(match.waveNumber).toBe(6)
  expect(match.phase).toBe('relaunch')
  expect(match.boss?.hp).toBe(32)
  expect(match.wave.active).toHaveLength(0)
  for (let tick = 0; tick < 480; tick++) match.advance()
  expect(match.boss?.approach).toBe(0)
  expect(match.phase).toBe('live')
  expect(match.wave.active.map(enemy => enemy.role)).toEqual(['Swarmer', 'Swarmer', 'Swarmer'])
})
