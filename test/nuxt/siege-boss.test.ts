import { expect, it } from 'vitest'
import { createMatch, stepSeconds, type Match } from '~/game/match'

function advance(match: Match, ticks: number) {
  for (let tick = 0; tick < ticks; tick++) match.advance()
}

it('opens with the 32 HP Siege Boss and sends a trio every four seconds of active play', () => {
  const match = createMatch({ siegeBoss: true })
  match.flip(-1, true)
  expect(match.boss?.hp).toBe(32)
  expect(match.wave.active).toHaveLength(3)
  for (const escorts of [6, 9]) {
    advance(match, 4 / stepSeconds - 1)
    expect(match.wave.active).toHaveLength(escorts - 3)
    match.advance()
    expect(match.wave.active).toHaveLength(escorts)
  }
})

it('pauses the Siege Boss sweep, approach and escort clock through a Relaunch', () => {
  const match = createMatch({ siegeBoss: true })
  match.flip(-1, true)
  const boss = match.boss!
  advance(match, 3 / stepSeconds)
  expect(boss.x).toBeGreaterThan(0.5)
  expect(boss.z).toBeCloseTo(-2.36, 2)
  match.flip(-1, false)
  Object.assign(match.balls[0]!, { x: 0, z: 8, vx: 0, vz: 12 })
  match.advance()
  expect(match.phase).toBe('relaunch')
  expect(match.gateHp).toBe(5)
  const position = [boss.x, boss.z, boss.approach]
  advance(match, 2 / stepSeconds)
  expect([boss.x, boss.z, boss.approach]).toEqual(position)
  advance(match, 1 / stepSeconds - 2)
  expect(match.wave.active).toHaveLength(3)
  match.advance()
  expect(match.wave.active).toHaveLength(6)
})

it('breaches the Bastion Gate at 46 seconds even while Cannons clear escorts', () => {
  const match = createMatch({ siegeBoss: true })
  for (const bumper of match.bumpers) {
    bumper.impacts = 36
    bumper.nextShot = 0
  }
  match.flip(-1, true)
  advance(match, 46 / stepSeconds - 1)
  expect(match.boss!.hp).toBe(32)
  expect(match.wave.defeated).toBeGreaterThan(0)
  expect(match.gateHp).toBeGreaterThan(0)
  expect(match.phase).toBe('live')
  match.advance()
  expect(match.boss!.approach).toBe(1)
  expect(match.gateHp).toBe(0)
  expect(match.phase).toBe('lost')
})

it.each([[4, 1], [10, 2], [20, 3]] as const)('a closing speed near %i deals %i HP on a distinct Siege Boss rebound', (speed, damage) => {
  const approach = { x: 1.06, z: -2.95, vx: -speed, vz: 0 }
  const match = createMatch({ siegeBoss: true, balls: [approach] })
  const ball = match.balls[0]!
  match.advance()
  expect(match.boss!.hp).toBe(32 - damage)
  expect(ball.vx).toBeGreaterThan(0)
  expect(match.status).toContain('Siege Boss hit')
  Object.assign(ball, approach)
  match.advance()
  expect(match.boss!.hp).toBe(32 - damage)
  for (let tick = 0; tick < 40 && match.bumpers[2]!.impacts === 0; tick++) match.advance()
  expect(match.bumpers[2]!.name).toBe('East')
  expect(match.bumpers[2]!.impacts).toBe(1)
})

it.each([
  { escorts: 3, gateHp: 3, result: 'clear' },
  { escorts: 6, gateHp: 0, result: 'lost' },
])('stops reinforcements on boss defeat and resolves $escorts surviving escorts with $gateHp Gate HP', ({ escorts, gateHp, result }) => {
  const match = createMatch({ siegeBoss: true })
  match.flip(-1, true)
  if (escorts === 6) advance(match, 4 / stepSeconds)
  match.flip(-1, false)
  const ball = match.balls[0]!
  const boss = match.boss!
  for (let shot = 0; shot < 11; shot++) {
    Object.assign(ball, { x: boss.x, z: boss.z + 1.07, vx: 0, vz: -24 })
    match.advance()
    match.advance() // Separate before the next shot.
  }
  expect(boss.hp).toBe(0)
  expect(match.phase).toBe('live')
  expect(match.wave.active).toHaveLength(escorts)

  Object.assign(ball, { x: -1.87, z: -0.15, vx: 0, vz: 5.4 })
  match.flip(-1, true)
  advance(match, 4 / stepSeconds)
  expect(match.wave.total).toBe(escorts)
  expect(match.phase).toBe('live')
  advance(match, 22 / stepSeconds)
  expect(match.gateHp).toBe(gateHp)
  expect(match.phase).toBe(result)
  if (result === 'clear') expect(match.status).toContain('Victory')
})
