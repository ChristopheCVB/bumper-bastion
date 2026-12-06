import { createCannons, makeBumper, type Bumper } from './cannons'
import { mixedFormation } from './formations'
import { createScrap, meterCapacity } from './scrap'
import { bossRadius, createSiegeBoss, escortTrio } from './siege-boss'
import { createWave, marchSpeed, swarmerRadius, webCastRange, type Arrival, type Enemy } from './wave'

export const multiballDuration = 10
export const gateMaxHp = 6
export const stepSeconds = 1 / 240
export const table = { halfWidth: 3.65, top: -7.7, bottom: 7.45 }
export const ballRadius = 0.23
export const batRadius = 0.14
export const batLength = 1.94
const restAngle = -28 * Math.PI / 180
const heelX = 0.92 / 2 + batRadius + batLength * Math.cos(restAngle)
const heelZ = 6.03
const raisedAngle = 24 * Math.PI / 180
// Only the component along the 6.5-degree deck accelerates the ball.
const downhillAcceleration = 75 * Math.sin(6.5 * Math.PI / 180)
export const drainWidth = 1.70
export const railRadius = batRadius

function bankSegment(x: number, z: number, endX: number, endZ: number) {
  const length = Math.hypot(endX - x, endZ - z)
  return { x, z, endX, endZ, length, dx: (endX - x) / length, dz: (endZ - z) / length }
}

// The guide and the released bat share a tangent and radius at the heel.
// Behind the pivot a second rail runs down to the separate Drain.
export const lowerRails = ([-1, 1] as const).flatMap((side) => {
  const wallZ = heelZ + (table.halfWidth - heelX) * Math.tan(restAngle)
  return [
    bankSegment(side * table.halfWidth, wallZ, side * heelX, heelZ),
    bankSegment(side * heelX, heelZ, side * (drainWidth / 2 + railRadius), table.bottom),
  ]
})

export type Side = -1 | 1
export type Trajectory = { x: number, z: number, vx: number, vz: number }
export type Ball = Trajectory & { id: number, cradle: Side | null, cradleTime: number, enemyContacts: Set<number>, bumperContacts: Set<Bumper>, bounces: number }

function makeFlipper(side: Side) {
  return { side, x: side * heelX, z: heelZ, angle: restAngle, held: 0, down: false }
}
type Flipper = ReturnType<typeof makeFlipper>

function moveFlipper(flipper: Flipper) {
  if (flipper.down) flipper.held += stepSeconds
  const previous = flipper.angle
  const target = flipper.down ? raisedAngle : restAngle
  const travel = flipper.down ? (raisedAngle - restAngle) / 12 : 24 * stepSeconds
  const remaining = target - previous
  flipper.angle = Math.abs(remaining) <= travel + 1e-12 ? target : previous + Math.sign(remaining) * travel
  return (flipper.angle - previous) / stepSeconds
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

function reboundFromSurface(ball: Trajectory, contactX: number, contactZ: number, radius: number) {
  const x = ball.x - contactX
  const z = ball.z - contactZ
  const distance = Math.hypot(x, z)
  const reach = radius + ballRadius
  if (distance >= reach || distance === 0) return
  const nx = x / distance
  const nz = z / distance
  ball.x = contactX + reach * nx
  ball.z = contactZ + reach * nz
  const closing = -(ball.vx * nx + ball.vz * nz)
  if (closing <= 0) return
  // Settle gentle contacts so gravity can roll the ball down the face.
  const restitution = closing < 1 ? 0 : 0.8
  ball.vx += (1 + restitution) * closing * nx
  ball.vz += (1 + restitution) * closing * nz
}

function moveBall(ball: Trajectory) {
  ball.vz += downhillAcceleration * stepSeconds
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
  for (const rail of lowerRails) {
    if (ball.z < rail.z - railRadius - ballRadius) continue
    const along = Math.max(0, Math.min(rail.length, (ball.x - rail.x) * rail.dx + (ball.z - rail.z) * rail.dz))
    reboundFromSurface(ball, rail.x + along * rail.dx, rail.z + along * rail.dz, railRadius)
  }
  if (ball.z < table.top + ballRadius) {
    ball.z = table.top + ballRadius
    ball.vz = Math.abs(ball.vz) * 0.9
  }
}

export type MatchSetup = {
  siegeBoss?: boolean
  capacity?: number
  balls?: Trajectory[]
  arrivals?: Arrival[]
  /** @deprecated Use arrivals for a custom single-wave roster. */
  swarmers?: Arrival[]
  waves?: Arrival[][]
  onBounce?: (frequency: number) => void
}

export function createMatch(setup: MatchSetup = {}) {
  const armorBreakListeners = new Set<(enemy: Readonly<Enemy>) => void>()
  const capacity = setup.capacity ?? meterCapacity
  const scrap = createScrap(capacity)
  const arrivals = setup.arrivals ?? setup.swarmers
  const finalWave = setup.waves?.length ?? (arrivals ? 1 : 6)
  let waveNumber = setup.siegeBoss ? 6 : 1
  const wave = createWave(setup.siegeBoss ? [] : setup.waves?.[0] ?? arrivals, scrap.drop)
  let boss: ReturnType<typeof createSiegeBoss> | undefined
  let approachTicks = 0
  function startSiegeBoss() {
    boss = createSiegeBoss()
    approachTicks = 0
    wave.start(escortTrio)
  }
  if (setup.siegeBoss) startSiegeBoss()
  const cannons = createCannons(wave, stepSeconds)
  let nextId = 0
  function newBall(trajectory: Trajectory): Ball {
    return { ...trajectory, id: ++nextId, cradle: null, cradleTime: 0, enemyContacts: new Set(), bumperContacts: new Set(), bounces: 0 }
  }
  const balls = (setup.balls ?? []).map(newBall)
  const bumpers = [
    makeBumper('West', -2.35, -3.1, 0.64),
    makeBumper('Crown', 0, -5.95, 0.68),
    makeBumper('East', 2.35, -3.1, 0.64),
    makeBumper('Upper west', -2.25, -6.2, 0.53),
    makeBumper('Upper east', 2.25, -6.2, 0.53),
  ]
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
    scrap.spend()
    multiballTicks = multiballDuration / stepSeconds
    for (const side of [-1, 1]) {
      const x = Math.max(-3.1, Math.min(3.1, ball.x + side * 0.69))
      balls.push(newBall({ x, z: ball.z + 0.54, vx: side * 5.8, vz: 8.5 }))
    }
  }

  function feed(side: Side) {
    wave.advance(0)
    balls.push(newBall({ x: side * 1.87, z: -0.15, vx: 0, vz: 5.4 }))
    relaunchSide = side === -1 ? 1 : -1
    phase = 'live'
    status = 'Ball incoming'
  }

  function startRelaunch() {
    phase = 'relaunch'
    status = 'Relaunch'
    relaunchTicks = 2 / stepSeconds
  }

  function releaseCradle(side: Side) {
    for (const ball of balls) {
      if (ball.cradle !== side) continue
      shootFromCradle(ball, side)
      ball.cradle = null
      status = 'Cradle release'
    }
  }

  function flip(side: Side, down: boolean) {
    const flipper = flippers[side === -1 ? 0 : 1]!
    if (flipper.down === down) return
    flipper.down = down
    flipper.held = 0
    if (down && phase === 'intermission') {
      scrap.reset()
      waveNumber++
      if (!setup.waves && waveNumber === finalWave) startSiegeBoss()
      else wave.start(setup.waves?.[waveNumber - 1] ?? mixedFormation(waveNumber))
      if (balls.length === 0) {
        relaunchSide = side
        startRelaunch()
        return
      }
      wave.advance(0)
      phase = 'live'
      for (const flipper of flippers) {
        if (!flipper.down) releaseCradle(flipper.side)
      }
      status = 'Wave ' + waveNumber
      return
    }
    if (down && phase === 'relaunch') relaunchSide = side
    if (down && phase === 'ready') feed(side)
    if (!down && phase === 'live') releaseCradle(side)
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
    const restored = bumper.jammed
    bumper.jammed = false
    if (armed()) startMultiball(ball)
    setup.onBounce?.(330 * 2 ** (Math.min(ball.bounces, 8) / 5))
    ball.bounces++
    const previousTier = bumper.tier
    cannons.impact(bumper)
    if (bumper.tier > previousTier) hitStopTicks = Math.round(0.025 / stepSeconds)
    status = restored ? bumper.name + ' Cannon restored' : bumper.name + ' rebound'
    if (bumper.tier > previousTier) status = (restored ? status : bumper.name) + ' · Tier ' + bumper.tier
  }

  function hitEnemy(ball: Ball, enemy: Enemy) {
    const x = ball.x - enemy.x
    const z = ball.z - enemy.z
    const distance = Math.hypot(x, z)
    const reach = ballRadius + swarmerRadius
    if (distance >= reach) {
      ball.enemyContacts.delete(enemy.id)
      return
    }
    if (distance === 0 || ball.enemyContacts.has(enemy.id)) return
    const nx = x / distance
    const nz = z / distance
    const closing = (enemy.vx - ball.vx) * nx + (marchSpeed + enemy.vz - ball.vz) * nz
    if (closing <= 0) return
    if (enemy.armored && nz >= 0) {
      ball.enemyContacts.add(enemy.id)
      ball.x = enemy.x + nx * reach
      ball.z = enemy.z + nz * reach
      ball.vx += 1.9 * closing * nx
      ball.vz += 1.9 * closing * nz
      status = 'Shield deflection'
      return
    }
    const brokeArmor = enemy.armored
    enemy.armored = false
    if (brokeArmor) {
      for (const listener of armorBreakListeners) listener(enemy)
    }
    if (wave.damage(enemy, closing / 12)) {
      ball.vx *= 0.95
      ball.vz *= 0.95
      status = enemy.role + ' crushed'
      return
    }
    ball.enemyContacts.add(enemy.id)
    enemy.vx -= nx * closing * 0.35
    enemy.vz -= nz * closing * 0.35
    ball.x = enemy.x + nx * reach
    ball.z = enemy.z + nz * reach
    ball.vx = ball.vx * 0.96 + nx * closing * 0.08
    ball.vz = ball.vz * 0.96 + nz * closing * 0.08
    status = brokeArmor ? 'Rear hit broke armor' : 'Glancing hit'
  }

  function hitFlipper(ball: Ball, flipper: Flipper, angularSpeed: number) {
    const dx = -flipper.side * Math.cos(flipper.angle)
    const dz = -Math.sin(flipper.angle)
    const x = ball.x - flipper.x
    const z = ball.z - flipper.z
    const along = Math.max(0, Math.min(batLength, x * dx + z * dz))
    if (Math.hypot(x - along * dx, z - along * dz) > ballRadius + batRadius) return
    ball.bounces = 0
    if (angularSpeed > 0) {
      // Work in the moving face's frame. The tip travels faster and carries the
      // ball farther around the stroke than a contact nearer the heel.
      const nx = flipper.side * Math.sin(flipper.angle)
      const nz = -Math.cos(flipper.angle)
      const surfaceSpeed = Math.min(20, along * angularSpeed)
      const closing = surfaceSpeed - (ball.vx * nx + ball.vz * nz)
      if (closing <= 0 || x * nx + z * nz <= 0) return
      const normalSpeed = surfaceSpeed + 0.8 * closing
      const tangentSpeed = (ball.vx * dx + ball.vz * dz) * 0.4
        + normalSpeed * (0.61 - 1.42 * along / batLength)
      ball.x = flipper.x + along * dx + (batRadius + ballRadius) * nx
      ball.z = flipper.z + along * dz + (batRadius + ballRadius) * nz
      ball.vx = normalSpeed * nx + tangentSpeed * dx
      ball.vz = normalSpeed * nz + tangentSpeed * dz
      status = 'Tap shot'
      return
    }
    if (flipper.down && flipper.held >= 0.15 && ball.vz > 0 && ball.vz < 13
      && !balls.some(other => other.cradle === flipper.side)) {
      // The cradle rests against both the Return guide and the raised bat.
      const reach = batRadius + ballRadius
      const pocket = reach * Math.tan((raisedAngle - restAngle) / 2)
      ball.x = flipper.x + pocket * dx + reach * flipper.side * Math.sin(flipper.angle)
      ball.z = flipper.z + pocket * dz - reach * Math.cos(flipper.angle)
      Object.assign(ball, { vx: 0, vz: 0, cradle: flipper.side, cradleTime: 0 })
      status = 'Cradled'
      return
    }
    reboundFromSurface(ball, flipper.x + along * dx, flipper.z + along * dz, batRadius)
  }

  function advance() {
    if (phase === 'intermission') return
    if (hitStopTicks > 0) {
      hitStopTicks--
      return
    }
    const angularSpeeds = flippers.map(moveFlipper)
    if (phase === 'relaunch') {
      relaunchTicks--
      if (relaunchTicks === 0) feed(relaunchSide)
      return
    }
    if (phase !== 'live') return
    const timerRunning = multiballTicks > 0
    if (boss && boss.hp > 0) {
      approachTicks++
      boss.advance(approachTicks * stepSeconds)
      if (boss.approach >= 1) {
        gateHp = 0
        phase = 'lost'
        status = 'Siege Boss breached the Gate'
        return
      }
      if (approachTicks % (4 / stepSeconds) === 0) wave.reinforce(escortTrio)
    }
    wave.advance(stepSeconds)
    for (const enemy of wave.active) {
      if (!enemy.target) continue
      const bumper = bumpers.find(b => b.name === enemy.target)!
      if (Math.hypot(enemy.x - bumper.x, enemy.z - bumper.z) <= webCastRange) {
        bumper.jammed = true
        enemy.target = undefined
        enemy.webCastAt = wave.elapsedSeconds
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
        setup.onBounce?.(220 + damage * 110)
      }
      for (let i = wave.active.length - 1; i >= 0; i--) hitEnemy(ball, wave.active[i]!)
      for (const bumper of bumpers) hitBumper(ball, bumper)
      flippers.forEach((flipper, i) => hitFlipper(ball, flipper, angularSpeeds[i]!))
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
    if (gateHp === 0) {
      phase = 'lost'
      status = 'Bastion Gate breached'
    } else if ((!boss || boss.hp === 0) && wave.resolved === wave.total) {
      if (waveNumber < finalWave) {
        phase = 'intermission'
        status = 'Wave ' + waveNumber + ' cleared · Press A or D for Wave ' + (waveNumber + 1)
      } else {
        phase = 'clear'
        status = boss ? 'Victory · Siege Boss and escorts cleared' : 'Wave cleared'
      }
    } else if (emptyTable) {
      startRelaunch()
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
        if (preview.vz >= 0 || bumpers.some(bumper =>
          Math.hypot(preview.x - bumper.x, preview.z - bumper.z) <= ballRadius + bumper.radius)) break
        // End at the first possible interception. Knockback can move a marching
        // enemy away from its route, and the Siege Boss also travels sideways.
        const seconds = tick * stepSeconds
        if (wave.active.some(enemy =>
          Math.hypot(preview.x - enemy.x, preview.z - enemy.z - marchSpeed * seconds)
          <= ballRadius + swarmerRadius + Math.hypot(enemy.vx, enemy.vz) * seconds)) break
        if (boss && boss.hp > 0 && Math.hypot(preview.x - boss.x, preview.z - boss.z) <= ballRadius + bossRadius + seconds) break
        if (tick % 4 === 0) dots.push([preview.x, 0.075, preview.z])
      }
    }
    return dots
  }

  return {
    slugs: cannons.slugs, wave, balls, flippers, bumpers, flip, advance, aimDots,
    shards: scrap.shards, capacity,
    onArmorBreak(listener: (enemy: Readonly<Enemy>) => void) {
      armorBreakListeners.add(listener)
      return () => armorBreakListeners.delete(listener)
    },
    get boss() { return boss },
    get waveNumber() { return waveNumber },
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
