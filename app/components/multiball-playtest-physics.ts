// Throwaway Wayfinder playtest. The XZ plane is the playfield.
export const table = { halfWidth: 3.65, top: -7.7, bottom: 7.45 }
export const ballRadius = 0.23
export const batRadius = 0.14
export const batLength = 1.94
export const stepSeconds = 1 / 240
export const gateMaxHp = 6
const raisedAngle = 0.83
const restAngle = -0.31
const maxBallSpeed = 29
const holdTime = 0.15
const swarmerRadius = 0.31
const cannonInterval = 2.4
const relaunchLength = 2
export const multiballLength = 10
export type ChargeTarget = 3 | 5
export type ActivePickups = 'bank' | 'leave'

export type Side = -1 | 1
type ShotKind = 'tap' | 'cradle'
type Shot = { kind: ShotKind, hits: number, kills: number, combo: boolean }
type Ball = {
  id: number
  x: number
  z: number
  vx: number
  vz: number
  temporary: boolean
  cradle?: Flipper
  cradleTime: number
  shot?: Shot
}
type ScrapShard = { id: number, x: number, z: number }
type FadingBall = { id: number, x: number, z: number, left: number }
type Phase = 'ready' | 'live' | 'relaunch' | 'clear' | 'lost'

export function shotHeading(side: Side, angle: number, speed: number) {
  return { x: -side * Math.sin(angle) * speed, z: -Math.cos(angle) * speed }
}

function makeFlipper(side: Side) {
  return { side, x: side * 2.45, z: 6.03, angle: restAngle, held: 0, down: false }
}
type Flipper = ReturnType<typeof makeFlipper>

function makeCannon(name: string, x: number, z: number, radius = 0.53) {
  return { name, x, z, radius, hits: 0, tier: 0, flash: 0, muzzle: 0, yaw: 0, readyAt: Infinity }
}
type Cannon = ReturnType<typeof makeCannon>

function makeSwarmer(id: number, x: number, z: number, arrives: number) {
  return { id, x, z, arrives, hp: 1, vx: 0, vz: 0, flash: 0, down: false, visible: false }
}
type Swarmer = ReturnType<typeof makeSwarmer>

type Slug = { id: number, x: number, z: number, vx: number, vz: number, left: number, tier: number }

export function makeShotTable(chargeTarget: ChargeTarget = 3, activePickups: ActivePickups = 'bank') {
  const balls: Ball[] = []
  const shards: ScrapShard[] = []
  const fadingBalls: FadingBall[] = []
  let ballId = 0
  let shardId = 0
  const flippers = [makeFlipper(-1), makeFlipper(1)]
  const bumpers = [
    makeCannon('West', -2.35, -3.1, 0.64),
    makeCannon('Crown', 0, -5.95, 0.68),
    makeCannon('East', 2.35, -3.1, 0.64),
    makeCannon('Upper west', -2.25, -6.2),
    makeCannon('Upper east', 2.25, -6.2),
  ]
  const enemies = [
    makeSwarmer(1, 0, -2.6, 0),
    makeSwarmer(2, 0, -3.6, 0),
    makeSwarmer(3, 0, -4.6, 0),
    makeSwarmer(4, -1.28, -6.72, 4.1),
    makeSwarmer(5, -1.25, -5.5, 4.1),
    makeSwarmer(6, 1.23, -6.1, 4.1),
    makeSwarmer(7, 1.28, -6.7, 8),
    makeSwarmer(8, 1.25, -5.5, 8),
    makeSwarmer(9, -1.23, -6.1, 8),
    makeSwarmer(10, -1.20, -6.6, 13),
    makeSwarmer(11, 0, -4.6, 13),
    makeSwarmer(12, 1.20, -6.6, 13),
    makeSwarmer(13, 1.23, -6.2, 19),
    makeSwarmer(14, -1.23, -6.2, 19),
    makeSwarmer(15, 0, -3.9, 19),
  ]
  const slugs: Slug[] = []
  const sounds: number[] = []
  let slugId = 0
  let phase: Phase = 'ready'
  let time = 0
  let hitStop = 0
  let relaunch = 0
  let lastSide: Side = -1
  let nextSide: Side = 1
  let gateHp = gateMaxHp
  let gateFlash = 0
  let clearAt = Infinity
  let status = 'Press a flipper to launch'
  let taps = 0
  let releases = 0
  let crushes = 0
  let turretKills = 0
  let lastCombo = ''
  let tapCombos = 0
  let cradleCombos = 0
  let scrap = 0
  let pickups = 0
  let activations = 0
  let multiballUntil = 0
  let shake = 0
  let expiryCue = 0
  let collectedFlash = 0

  function addBall(x: number, z: number, vx: number, vz: number, temporary = false) {
    const ball: Ball = { id: ++ballId, x, z, vx, vz, temporary, cradleTime: 0 }
    balls.push(ball)
    return ball
  }

  function feed(side: Side) {
    addBall(side * 1.87, -0.15, 0, 5.4)
    phase = 'live'
    lastSide = side
    relaunch = 0
    status = 'Ball incoming'
    sounds.push(162)
    for (const enemy of enemies) {
      if (enemy.arrives <= time && !enemy.down) enemy.visible = true
    }
  }

  function prepareActivationPractice() {
    scrap = chargeTarget - 1
    shards.push({ id: ++shardId, x: 0, z: -3.1 })
    addBall(0, 0.4, 0, -16)
    phase = 'live'
    status = 'One shard to arm multiball'
  }

  function aim(ball: Ball) {
    const sweep = ((ball.cradleTime + 0.27) % 1.8) / 0.9
    return 0.05 + (1 - Math.abs(sweep - 1)) * 0.93
  }

  function startShot(ball: Ball, kind: ShotKind) {
    ball.shot = { kind, hits: 0, kills: 0, combo: false }
    if (kind === 'tap') taps++
    else releases++
    status = kind === 'tap' ? 'Tap shot' : 'Cradle release'
  }

  function flip(side: Side, down: boolean) {
    const flipper = flippers[side === -1 ? 0 : 1]!
    if (flipper.down === down) return
    flipper.down = down
    flipper.held = 0
    if (down && phase === 'ready') feed(side)
    if (down && phase === 'relaunch') nextSide = side
    const cradled = balls.find(ball => ball.cradle === flipper)
    if (!down && cradled && phase === 'live') {
      const heading = shotHeading(side, aim(cradled), 22)
      cradled.vx = heading.x
      cradled.vz = heading.z
      cradled.cradle = undefined
      startShot(cradled, 'cradle')
    }
  }

  function collectScrap(ball: Ball) {
    if (scrap >= chargeTarget || (multiballUntil > 0 && activePickups === 'leave')) return
    for (let index = shards.length - 1; index >= 0; index--) {
      const shard = shards[index]!
      const dx = ball.x - shard.x
      const dz = ball.z - shard.z
      const distance = Math.hypot(dx, dz)
      if (distance > 0.85) continue
      if (distance > 0.48) {
        const pull = Math.min(1, stepSeconds * (9 + 12 * (1 - distance)))
        shard.x += dx * pull
        shard.z += dz * pull
        continue
      }
      shards.splice(index, 1)
      scrap++
      pickups++
      collectedFlash = 0.24
      sounds.push(scrap === chargeTarget ? 1000 : 590 + scrap * 50)
      if (scrap >= chargeTarget) break
    }
  }

  function startMultiball(ball: Ball) {
    scrap = 0
    multiballUntil = time + multiballLength
    activations++
    shake = 0.34
    expiryCue = 0
    for (const side of [-1, 1]) {
      const x = Math.max(-3.1, Math.min(3.1, ball.x + side * 0.69))
      const z = Math.min(6.7, ball.z + 0.54)
      addBall(x, z, side * 5.8, 8.5, true)
    }
    sounds.push(262, 392, 523)
  }

  function endMultiball() {
    multiballUntil = 0
    if (balls.length === 0) return
    const survivor = balls.find(ball => !ball.temporary) ?? balls[0]!
    survivor.temporary = false
    for (const ball of balls) {
      if (ball === survivor) continue
      fadingBalls.push({ id: ball.id, x: ball.x, z: ball.z, left: 0.42 })
    }
    balls.splice(0, balls.length, survivor)
    expiryCue = 1.45
    sounds.push(255)
  }

  function resolveBallDrains() {
    for (let index = balls.length - 1; index >= 0; index--) {
      if (balls[index]!.z > table.bottom) balls.splice(index, 1)
    }
    if (balls.length > 0) return
    multiballUntil = 0
    loseGateHp()
    if (gateHp > 0) {
      phase = 'relaunch'
      relaunch = relaunchLength
      nextSide = lastSide === -1 ? 1 : -1
      status = 'Relaunch'
    }
  }

  function loseGateHp() {
    gateHp = Math.max(0, gateHp - 1)
    gateFlash = 1
    if (gateHp > 0) return
    phase = 'lost'
    multiballUntil = 0
    relaunch = 0
    status = 'Bastion Gate breached'
  }

  function takeHit(enemy: Swarmer, damage: number, ball?: Ball) {
    enemy.hp -= damage
    enemy.flash = 1
    if (enemy.hp > 0) return false
    enemy.down = true
    enemy.visible = false
    shards.push({ id: ++shardId, x: enemy.x, z: enemy.z })
    if (ball) {
      crushes++
      if (ball.shot) ball.shot.kills++
    } else {
      turretKills++
    }
    return true
  }

  function fire(cannon: Cannon) {
    let target: Swarmer | undefined
    let range = Infinity
    for (const enemy of enemies) {
      if (!enemy.visible || enemy.down) continue
      const distance = Math.hypot(enemy.x - cannon.x, enemy.z - cannon.z)
      if (distance < range) {
        target = enemy
        range = distance
      }
    }
    if (!target) return
    const yaw = Math.atan2(target.x - cannon.x, target.z - cannon.z)
    cannon.yaw = yaw
    cannon.muzzle = 1
    cannon.readyAt = time + cannonInterval
    for (const offset of cannon.tier === 3 ? [-0.29, 0, 0.29] : [0]) {
      const dx = Math.sin(yaw + offset)
      const dz = Math.cos(yaw + offset)
      slugs.push({
        id: ++slugId,
        x: cannon.x + dx * 0.29,
        z: cannon.z + dz * 0.29,
        vx: dx * 31,
        vz: dz * 31,
        left: 0.55,
        tier: cannon.tier,
      })
    }
  }

  function hitBumper(ball: Ball, bumper: Cannon) {
    const x = ball.x - bumper.x
    const z = ball.z - bumper.z
    const distance = Math.hypot(x, z)
    const reach = bumper.radius + ballRadius
    if (distance >= reach || distance === 0) return
    const nx = x / distance
    const nz = z / distance
    ball.x = bumper.x + nx * reach
    ball.z = bumper.z + nz * reach
    const normalSpeed = ball.vx * nx + ball.vz * nz
    if (normalSpeed >= 0) return
    ball.vx -= (2 * normalSpeed - 1.2) * nx
    ball.vz -= (2 * normalSpeed - 1.2) * nz

    const previousTier = bumper.tier
    bumper.hits++
    bumper.tier = Math.min(3, Math.floor(bumper.hits / 3))
    bumper.flash = 1
    const shot = ball.shot
    if (shot) shot.hits++
    sounds.push(330 * 2 ** (Math.min((shot?.hits ?? 1) - 1, 8) / 5))
    if (bumper.tier > previousTier) hitStop = 0.025
    if (bumper.tier) {
      bumper.readyAt = time + cannonInterval
      fire(bumper)
    }
    status = bumper.tier > previousTier ? bumper.name + ' · Tier ' + bumper.tier : bumper.name + ' charged'
    if (shot?.kills && !shot.combo) {
      shot.combo = true
      if (shot.kind === 'tap') tapCombos++
      else cradleCombos++
      lastCombo = (shot.kind === 'tap' ? 'Tap → ' : 'Cradle → ') + bumper.name
      status = 'Crush + charge'
    }
    if (scrap >= chargeTarget && multiballUntil === 0) startMultiball(ball)
  }

  function hitSwarmer(ball: Ball, enemy: Swarmer) {
    const x = ball.x - enemy.x
    const z = ball.z - enemy.z
    const distance = Math.hypot(x, z)
    const reach = ballRadius + swarmerRadius
    if (distance >= reach || distance === 0) return
    const nx = x / distance
    const nz = z / distance
    const closing = (enemy.vx - ball.vx) * nx + (enemy.vz + 0.6 - ball.vz) * nz
    if (closing <= 0) return
    if (takeHit(enemy, closing / 12, ball)) {
      ball.vx *= 0.95
      ball.vz *= 0.95
      status = 'Swarmer crushed'
      return
    }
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

    if (flipper.down && flipper.held >= holdTime && ball.vz < 13
      && !balls.some(other => other.cradle === flipper)) {
      ball.cradle = flipper
      ball.cradleTime = 0
      ball.shot = undefined
      status = 'Cradled'
      return
    }
    const heading = shotHeading(flipper.side, 0.08 + along / batLength * 0.96, rising ? 26 : 9)
    ball.vx = heading.x
    ball.vz = heading.z
    ball.z -= 0.12
    if (rising) startShot(ball, 'tap')
  }

  function advanceEnemies() {
    for (const enemy of enemies) {
      if (enemy.down || enemy.arrives > time) continue
      enemy.visible = true
      enemy.x = Math.min(3.2, Math.max(-3.2, enemy.x + enemy.vx * stepSeconds))
      enemy.z += (0.6 + enemy.vz) * stepSeconds
      enemy.vx *= 0.98
      enemy.vz *= 0.98
      enemy.flash = Math.max(0, enemy.flash - stepSeconds * 5)
    }
  }

  function advanceBall(ball: Ball, rising: boolean[]) {
    if (ball.cradle) {
      ball.cradleTime += stepSeconds
      ball.x = ball.cradle.side * 1.83
      ball.z = 5.05
      ball.vx = 0
      ball.vz = 0
      return
    }
    ball.vz += 8.5 * stepSeconds
    const speed = Math.hypot(ball.vx, ball.vz)
    if (speed > maxBallSpeed) {
      ball.vx *= maxBallSpeed / speed
      ball.vz *= maxBallSpeed / speed
    }
    ball.x += ball.vx * stepSeconds
    ball.z += ball.vz * stepSeconds

    const wall = table.halfWidth - ballRadius
    if (Math.abs(ball.x) > wall) {
      ball.x = Math.sign(ball.x) * wall
      ball.vx = -Math.sign(ball.x) * Math.abs(ball.vx) * 0.94
    }
    if (ball.z < table.top + ballRadius) {
      ball.z = table.top + ballRadius
      ball.vz = Math.abs(ball.vz) * 0.9
    }
    for (const enemy of enemies) {
      if (enemy.visible && !enemy.down) hitSwarmer(ball, enemy)
    }
    collectScrap(ball)
    for (const bumper of bumpers) hitBumper(ball, bumper)
    flippers.forEach((flipper, index) => hitFlipper(ball, flipper, rising[index]!))
  }

  function advanceSlugs() {
    for (let index = slugs.length - 1; index >= 0; index--) {
      const slug = slugs[index]!
      slug.x += slug.vx * stepSeconds
      slug.z += slug.vz * stepSeconds
      slug.left -= stepSeconds
      const target = enemies.find(enemy => enemy.visible && !enemy.down
        && Math.hypot(enemy.x - slug.x, enemy.z - slug.z) < swarmerRadius + 0.11)
      if (target) {
        takeHit(target, 0.5 + slug.tier * 0.23)
        if (slug.tier === 3 && !target.down) {
          target.vx += slug.vx * 0.09
          target.vz += slug.vz * 0.09
        }
      }
      if (target || slug.left <= 0 || Math.abs(slug.x) > 3.78 || Math.abs(slug.z) > 7.8) {
        slugs.splice(index, 1)
      }
    }
  }

  function advance() {
    if (hitStop > 0) {
      hitStop = Math.max(0, hitStop - stepSeconds)
      return
    }
    if (phase === 'clear' || phase === 'lost') return
    for (const bumper of bumpers) {
      bumper.flash = Math.max(0, bumper.flash - stepSeconds * 3)
      bumper.muzzle = Math.max(0, bumper.muzzle - stepSeconds * 8)
    }
    gateFlash = Math.max(0, gateFlash - stepSeconds * 2.8)
    shake = Math.max(0, shake - stepSeconds)
    expiryCue = Math.max(0, expiryCue - stepSeconds)
    collectedFlash = Math.max(0, collectedFlash - stepSeconds)
    for (let index = fadingBalls.length - 1; index >= 0; index--) {
      const fading = fadingBalls[index]!
      fading.left -= stepSeconds
      if (fading.left <= 0) fadingBalls.splice(index, 1)
    }
    const rising = flippers.map((flipper) => {
      if (flipper.down) flipper.held += stepSeconds
      const previous = flipper.angle
      const goal = flipper.down ? raisedAngle : restAngle
      const travel = (flipper.down ? 34 : 24) * stepSeconds
      flipper.angle += Math.max(-travel, Math.min(travel, goal - flipper.angle))
      return flipper.angle > previous
    })
    if (phase === 'ready') return
    time += stepSeconds
    if (phase === 'live') {
      advanceEnemies()
      for (const ball of [...balls]) advanceBall(ball, rising)
      for (const enemy of enemies) {
        if (!enemy.visible || enemy.down || enemy.z < 6.9) continue
        enemy.visible = false
        enemy.down = true
        loseGateHp()
      }
      resolveBallDrains()
      if (multiballUntil > 0 && time >= multiballUntil) endMultiball()
    } else {
      relaunch -= stepSeconds
      if (relaunch <= 0) feed(nextSide)
    }
    if (gateHp === 0) return
    for (const cannon of bumpers) {
      if (time >= cannon.readyAt) fire(cannon)
    }
    advanceSlugs()
    if (enemies.every(enemy => enemy.down)) {
      if (clearAt === Infinity) clearAt = time + 1.3
      if (time >= clearAt && multiballUntil === 0) {
        phase = 'clear'
        status = 'Wave cleared'
      }
    }
  }

  return {
    balls,
    shards,
    fadingBalls,
    chargeTarget,
    flippers,
    bumpers,
    enemies,
    slugs,
    sounds,
    advance,
    prepareActivationPractice,
    flip,
    aim,
    get scrap() { return scrap },
    get pickups() { return pickups },
    get activations() { return activations },
    get multiball() { return Math.max(0, multiballUntil - time) },
    get armed() { return multiballUntil === 0 && scrap >= chargeTarget },
    get shake() { return shake },
    get expiryCue() { return expiryCue },
    get collectedFlash() { return collectedFlash },
    get phase() { return phase },
    get status() { return status },
    get taps() { return taps },
    get releases() { return releases },
    get crushes() { return crushes },
    get turretKills() { return turretKills },
    get tapCombos() { return tapCombos },
    get cradleCombos() { return cradleCombos },
    get lastCombo() { return lastCombo },
    get gateHp() { return gateHp },
    get gateFlash() { return gateFlash },
    get relaunch() { return Math.max(0, relaunch) },
    get nextSide() { return nextSide },
  }
}
