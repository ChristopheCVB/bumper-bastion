import { finalWave, runRoster, type Curve } from './full-run-prototype'
import { createSiegeBoss, encounters, escortTrio, type Encounter } from './siege-boss-prototype'
import { createCannons, fixedThresholds, makeBumper, type TierThresholds, type Bumper } from './cannons'
import { createScrap, meterCapacity } from './scrap'
import { createWave, marchSpeed, swarmerRadius, type Arrival, type Enemy } from './wave'

export const multiballDuration = 10
export const gateMaxHp = 6
export const stepSeconds = 1 / 240
export const table = { halfWidth: 3.65, top: -7.7, bottom: 7.45 }
// Banks slope at 45 degrees from the side walls into the center Drain.
export const bankStartZ = 4.65
export const ballRadius = 0.23
export const batRadius = 0.14
export const batLength = 1.94
const restAngle = -0.31
const raisedAngle = 0.83
const gravity = 8.5

export type Side = -1 | 1
export type Trajectory = { x: number, z: number, vx: number, vz: number }
export type Ball = Trajectory & { id: number, cradle: Side | null, cradleTime: number, swarmerContacts: Set<number>, bumperContacts: Set<Bumper>, bounces: number }

function makeFlipper(side: Side) {
  return { side, x: side * 2.45, z: 6.03, angle: restAngle, held: 0, down: false }
}
type Flipper = ReturnType<typeof makeFlipper>

function moveFlipper(flipper: Flipper) {
  if (flipper.down) flipper.held += stepSeconds
  const previous = flipper.angle
  const target = flipper.down ? raisedAngle : restAngle
  const travel = (flipper.down ? 34 : 24) * stepSeconds
  flipper.angle += Math.max(-travel, Math.min(travel, target - previous))
  return flipper.angle > previous
}

function shoot(ball: Trajectory, side: Side, angle: number, speed: number) {
  ball.vx = -side * Math.sin(angle) * speed
  ball.vz = -Math.cos(angle) * speed
}

function shootFromCradle(ball: Ball, side: Side) {
  const phase = ((ball.cradleTime + 0.27) % 1.8) / 0.9
  const angle = 0.05 + (1 - Math.abs(phase - 1)) * 0.93
  shoot(ball, side, angle, 22)
}

function moveBall(ball: Trajectory) {
  ball.vz += gravity * stepSeconds
  const speed = Math.hypot(ball.vx, ball.vz)
  if (speed > 29) {
    ball.vx *= 29 / speed
    ball.vz *= 29 / speed
  }
  ball.x += ball.vx * stepSeconds
  ball.z += ball.vz * stepSeconds
  const wall = table.halfWidth - ballRadius
  if (Math.abs(ball.x) > wall) {
    ball.x = Math.sign(ball.x) * wall
    ball.vx = -Math.sign(ball.x) * Math.abs(ball.vx) * 0.94
  }
  if (ball.z >= bankStartZ - ballRadius) {
    const side = Math.sign(ball.x)
    const clearance = (table.halfWidth + bankStartZ - Math.abs(ball.x) - ball.z) / Math.SQRT2
    if (clearance < ballRadius && Math.abs(ball.x) > 0.8) {
      const correction = (ballRadius - clearance) / Math.SQRT2
      ball.x -= side * correction
      ball.z -= correction
      const closing = (side * ball.vx + ball.vz) / Math.SQRT2
      if (closing > 0) {
        ball.vx -= side * 1.8 * closing / Math.SQRT2
        ball.vz -= 1.8 * closing / Math.SQRT2
      }
    }
  }
  if (ball.z < table.top + ballRadius) {
    ball.z = table.top + ballRadius
    ball.vz = Math.abs(ball.vz) * 0.9
  }
}

type MatchSetup = {
  curve?: Curve
  pickWest?: (wave: number, group: number) => boolean
  siegeBoss?: Encounter
  balls?: Trajectory[]
  swarmers?: Arrival[]
  capacity?: number
  thresholds?: TierThresholds
  hitsPerTier?: number
  onEncounter?: (event: string) => void
  armedSides?: boolean
  onUpgrade?: (bumper: Bumper) => void
  onBounce?: (frequency: number) => void
}

export function createMatch(setup: MatchSetup = {}) {
  const capacity = setup.capacity ?? meterCapacity
  const scrap = createScrap(capacity)
  let waveNumber = 1
  let waveMultiballs = 0
  const opening = setup.siegeBoss ? [] : setup.swarmers
  const wave = createWave(setup.curve ? runRoster(1, setup.curve, setup.pickWest) : opening, scrap.drop)
  let boss = setup.siegeBoss ? createSiegeBoss() : undefined
  const escortTicks = Math.round(encounters[setup.siegeBoss ?? 'heavy'].interval / stepSeconds)
  let ticksToTrio = 0
  const cannons = createCannons(wave, stepSeconds)
  let nextId = 0
  function newBall(trajectory: Trajectory): Ball {
    return { ...trajectory, id: ++nextId, cradle: null, cradleTime: 0, swarmerContacts: new Set(), bumperContacts: new Set(), bounces: 0 }
  }
  const balls = (setup.balls ?? []).map(newBall)
  const thresholds = setup.thresholds ?? fixedThresholds(setup.hitsPerTier ?? 3)
  const bumpers = [
    makeBumper('West', -2.35, -3.1, 0.64, thresholds),
    makeBumper('Crown', 0, -5.95, 0.68, thresholds),
    makeBumper('East', 2.35, -3.1, 0.64, thresholds),
    makeBumper('Upper west', -2.25, -6.2, 0.53, thresholds),
    makeBumper('Upper east', 2.25, -6.2, 0.53, thresholds),
  ]
  if (setup.armedSides) {
    for (const bumper of bumpers.filter(b => b.name === 'West' || b.name === 'East')) {
      bumper.impacts = thresholds[0]
      bumper.nextShot = Math.round(2.4 / stepSeconds)
    }
  }
  const flippers = [makeFlipper(-1), makeFlipper(1)]
  let hitStopTicks = 0
  let gateHp = gateMaxHp
  let relaunchSide: Side = -1
  let relaunchTicks = 0
  let phase: 'ready' | 'live' | 'relaunch' | 'intermission' | 'clear' | 'lost' = balls.length ? 'live' : 'ready'
  let status = 'Press A or D to launch'

  let multiballTicks = 0

  function armed() {
    return phase === 'live' && balls.length === 1 && multiballTicks === 0 && scrap.meter === capacity
  }

  function startMultiball(ball: Ball) {
    waveMultiballs++
    scrap.spend()
    multiballTicks = multiballDuration / stepSeconds
    for (const side of [-1, 1]) {
      const x = Math.max(-3.1, Math.min(3.1, ball.x + side * 0.69))
      balls.push(newBall({ x, z: ball.z + 0.54, vx: side * 5.8, vz: 8.5 }))
    }
  }

  function feed(side: Side) {
    balls.push(newBall({ x: side * 1.87, z: -0.15, vx: 0, vz: 5.4 }))
    relaunchSide = side === -1 ? 1 : -1
    phase = 'live'
    status = 'Ball incoming'
  }

  function flip(side: Side, down: boolean) {
    const flipper = flippers[side === -1 ? 0 : 1]!
    if (flipper.down === down) return
    flipper.down = down
    flipper.held = 0
    if (down && phase === 'intermission' && setup.curve) {
      waveNumber++
      waveMultiballs = 0
      scrap.reset()
      wave.start(runRoster(waveNumber, setup.curve, setup.pickWest))
      if (waveNumber === finalWave) boss = createSiegeBoss()
      if (balls.length) {
        phase = 'live'
        status = 'Wave ' + waveNumber
        for (const ball of balls) {
          if (ball.cradle && !flippers[ball.cradle === -1 ? 0 : 1]!.down) {
            shootFromCradle(ball, ball.cradle)
            ball.cradle = null
          }
        }
      } else {
        relaunchTicks = 2 / stepSeconds
        relaunchSide = side
        phase = 'relaunch'
        status = 'Relaunch'
      }
      return
    }
    if (down && phase === 'relaunch') relaunchSide = side
    if (down && phase === 'ready') feed(side)
    if (!down && phase === 'live') {
      for (const ball of balls) {
        if (ball.cradle !== side) continue
        shootFromCradle(ball, side)
        ball.cradle = null
        status = 'Cradle release'
      }
    }
  }

  function hitBumper(ball: Ball, bumper: Bumper) {
    const x = ball.x - bumper.x
    const z = ball.z - bumper.z
    const distance = Math.hypot(x, z)
    const reach = bumper.radius + ballRadius
    if (distance > reach + 1e-8) ball.bumperContacts.delete(bumper)
    if (distance >= reach || distance === 0) return
    const nx = x / distance
    const nz = z / distance
    ball.x = bumper.x + nx * reach
    ball.z = bumper.z + nz * reach
    const normalSpeed = ball.vx * nx + ball.vz * nz
    if (normalSpeed >= 0) return
    ball.vx -= (2 * normalSpeed - 1.2) * nx
    ball.vz -= (2 * normalSpeed - 1.2) * nz
    if (ball.bumperContacts.has(bumper)) return
    ball.bumperContacts.add(bumper)
    if (armed()) startMultiball(ball)
    setup.onBounce?.(330 * 2 ** (Math.min(ball.bounces, 8) / 5))
    ball.bounces++
    const previousTier = bumper.tier
    if (bumper.jammed) {
      bumper.jammed = false
      setup.onEncounter?.(bumper.name + ' Cannon restored')
    }
    cannons.impact(bumper)
    if (bumper.tier > previousTier) {
      hitStopTicks = Math.round(0.025 / stepSeconds)
      setup.onUpgrade?.(bumper)
    }
    status = bumper.tier > previousTier ? bumper.name + ' · Tier ' + bumper.tier : bumper.name + ' rebound'
  }

  function hitEnemy(ball: Ball, enemy: Enemy) {
    const x = ball.x - enemy.x
    const z = ball.z - enemy.z
    const distance = Math.hypot(x, z)
    const reach = ballRadius + swarmerRadius
    if (distance >= reach) {
      ball.swarmerContacts.delete(enemy.id)
      return
    }
    if (distance === 0 || ball.swarmerContacts.has(enemy.id)) return
    const nx = x / distance
    const nz = z / distance
    const closing = (enemy.vx - ball.vx) * nx + (marchSpeed + enemy.vz - ball.vz) * nz
    if (closing <= 0) return
    if (enemy.armored) {
      if (nz >= 0) {
        ball.swarmerContacts.add(enemy.id)
        ball.x = enemy.x + nx * reach
        ball.z = enemy.z + nz * reach
        ball.vx += 1.9 * closing * nx
        ball.vz += 1.9 * closing * nz
        status = 'Shield deflection'
        setup.onEncounter?.(status)
        return
      }
      enemy.armored = false
      setup.onEncounter?.('Rear hit broke armor')
    }
    if (wave.damage(enemy, closing / 12)) {
      ball.vx *= 0.95
      ball.vz *= 0.95
      status = enemy.role + ' crushed'
      return
    }
    ball.swarmerContacts.add(enemy.id)
    enemy.vx -= nx * closing * 0.35
    enemy.vz -= nz * closing * 0.35
    ball.x = enemy.x + nx * reach
    ball.z = enemy.z + nz * reach
    ball.vx = ball.vx * 0.96 + nx * closing * 0.08
    ball.vz = ball.vz * 0.96 + nz * closing * 0.08
    status = 'Glancing hit'
  }

  function hitFlipper(ball: Ball, flipper: Flipper, rising: boolean) {
    if (ball.vz <= 0) return
    const dx = -flipper.side * Math.cos(flipper.angle)
    const dz = -Math.sin(flipper.angle)
    const x = ball.x - flipper.x
    const z = ball.z - flipper.z
    const along = Math.max(0, Math.min(batLength, x * dx + z * dz))
    if (Math.hypot(x - along * dx, z - along * dz) > ballRadius + batRadius) return
    ball.bounces = 0
    if (flipper.down && flipper.held >= 0.15 && ball.vz < 13 && !balls.some(other => other.cradle === flipper.side)) {
      Object.assign(ball, { x: flipper.side * 1.83, z: 5.05, vx: 0, vz: 0, cradle: flipper.side, cradleTime: 0 })
      status = 'Cradled'
      return
    }
    shoot(ball, flipper.side, 0.08 + along / batLength * 0.96, rising ? 26 : 9)
    ball.z -= 0.12
    if (rising) status = 'Tap shot'
  }

  function advance() {
    if (phase === 'intermission') return
    if (hitStopTicks > 0) {
      hitStopTicks--
      return
    }
    const rising = flippers.map(moveFlipper)
    if (phase === 'relaunch') {
      relaunchTicks--
      if (relaunchTicks === 0) feed(relaunchSide)
      return
    }
    if (phase !== 'live') return
    const timerRunning = multiballTicks > 0
    if (boss && boss.hp > 0) {
      if (ticksToTrio === 0) {
        wave.reinforce(escortTrio)
        ticksToTrio = escortTicks
      }
      ticksToTrio--
      boss.advance(stepSeconds)
    }
    wave.advance(stepSeconds)
    for (const enemy of wave.active) {
      if (!enemy.target) continue
      const bumper = bumpers.find(b => b.name === enemy.target)!
      if (Math.hypot(enemy.x - bumper.x, enemy.z - bumper.z) <= 1.2) {
        bumper.jammed = true
        enemy.target = undefined
        setup.onEncounter?.(bumper.name + ' Cannon jammed')
      }
    }
    for (const ball of balls) {
      if (ball.cradle) {
        ball.cradleTime += stepSeconds
        continue
      }
      moveBall(ball)
      const damage = boss?.rebound(ball, ballRadius)
      if (damage) {
        status = 'Siege Boss hit · −' + damage + ' HP'
        setup.onEncounter?.(status)
        setup.onBounce?.(220 + damage * 110)
      }
      for (let i = wave.active.length - 1; i >= 0; i--) hitEnemy(ball, wave.active[i]!)
      for (const bumper of bumpers) hitBumper(ball, bumper)
      flippers.forEach((flipper, i) => hitFlipper(ball, flipper, rising[i]!))
    }
    cannons.advance(bumpers)
    for (let i = balls.length - 1; i >= 0; i--) {
      if (balls[i]!.z <= table.bottom) continue
      balls.splice(i, 1)
    }
    scrap.collect(balls, stepSeconds)
    const emptyTable = balls.length === 0
    if (timerRunning) multiballTicks--
    if (emptyTable) multiballTicks = 0
    gateHp = Math.max(0, gateHp - wave.reachGate() - Number(emptyTable))
    const bossAtGate = boss && boss.hp > 0 && boss.approach >= 1
    if (bossAtGate) gateHp = 0
    if (gateHp === 0) {
      phase = 'lost'
      status = bossAtGate ? 'Siege Boss breached the Gate' : 'Bastion Gate breached'
    } else if ((!boss || boss.hp === 0) && wave.resolved === wave.total) {
      if (setup.curve && waveNumber < finalWave) {
        phase = 'intermission'
        status = 'Wave ' + waveNumber + ' cleared · Press A or D for Wave ' + (waveNumber + 1)
      } else {
        phase = 'clear'
        status = boss ? 'Victory · Siege Boss and escorts cleared' : 'Wave cleared'
      }
    } else if (emptyTable) {
      phase = 'relaunch'
      status = 'Relaunch'
      relaunchTicks = 2 / stepSeconds
    }
  }

  function aimDots() {
    const dots: [number, number, number][] = []
    for (const ball of balls) {
      if (!ball.cradle || phase !== 'live') continue
      const preview = { ...ball }
      shootFromCradle(preview, ball.cradle)
      for (let tick = 1; tick <= 168; tick++) {
        moveBall(preview)
        if (preview.vz >= 0) break
        if (tick % 4 === 0) dots.push([preview.x, 0.075, preview.z])
      }
    }
    return dots
  }

  return {
    slugs: cannons.slugs, wave, balls, flippers, bumpers, flip, advance, aimDots,
    get boss() { return boss },
    get waveNumber() { return waveNumber },
    get waveMultiballs() { return waveMultiballs },
    thresholds, capacity, shards: scrap.shards,
    get armed() { return armed() },
    get multiballSeconds() { return multiballTicks * stepSeconds },
    get meter() { return scrap.meter },
    get relaunchSeconds() { return relaunchTicks * stepSeconds },
    get relaunchSide() { return relaunchSide },
    get gateHp() { return gateHp },
    get phase() { return phase },
    get status() { return status },
  }
}
export type Match = ReturnType<typeof createMatch>
