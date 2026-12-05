// Throwaway Wayfinder prototype. The world runs on the XZ playfield.
export const table = { halfWidth: 3.65, top: -7.7, bottom: 7.45 }
export const ballRadius = 0.23
export const batRadius = 0.14
export const batLength = 1.94
export const stepSeconds = 1 / 240
const raisedAngle = 0.83
const restAngle = -0.31
const maxBallSpeed = 29
const holdTime = 0.15

export type Side = -1 | 1
export type Release = 'fixed' | 'sweep'

export function shotHeading(side: Side, angle: number, speed: number) {
  return { x: -side * Math.sin(angle) * speed, z: -Math.cos(angle) * speed }
}

function makeFlipper(side: Side) {
  return { side, x: side * 2.45, z: 6.03, angle: restAngle, held: 0, down: false }
}

type Flipper = ReturnType<typeof makeFlipper>

export function makeShotTable() {
  const ball = { x: 0, z: 0, vx: 0, vz: 0 }
  const flippers = [makeFlipper(-1), makeFlipper(1)]
  const bumpers = [
    { x: -2.35, z: -3.1, radius: 0.65, hits: 0, flash: 0, color: '#34e5da', name: 'West' },
    { x: 0, z: -5.95, radius: 0.68, hits: 0, flash: 0, color: '#ffc673', name: 'Crown' },
    { x: 2.35, z: -3.1, radius: 0.65, hits: 0, flash: 0, color: '#ef765b', name: 'East' },
  ]
  const enemies = [
    { x: 0, z: -2.6, down: false },
    { x: 0, z: -3.6, down: false },
    { x: 0, z: -4.6, down: false },
  ]
  let cradle: Flipper | undefined
  let cradleTime = 0
  let waiting = true
  let nextSide: Side = -1
  let shot = 'Ready'
  let taps = 0
  let releases = 0
  let crushes = 0

  function feed(side: Side = nextSide) {
    Object.assign(ball, { x: side * 1.87, z: -0.15, vx: 0, vz: 5.4 })
    nextSide = side === -1 ? 1 : -1
    waiting = false
    cradle = undefined
    cradleTime = 0
    enemies.forEach(enemy => { enemy.down = false })
    shot = 'Ball incoming'
  }

  function aim(release: Release) {
    if (release === 'fixed') return 0.44
    const phase = ((cradleTime + 0.27) % 1.8) / 0.9
    return 0.05 + (1 - Math.abs(phase - 1)) * 0.93
  }

  function flip(side: Side, down: boolean, release: Release) {
    const flipper = flippers[side === -1 ? 0 : 1]!
    if (flipper.down === down) return
    flipper.down = down
    flipper.held = 0
    if (down && waiting) feed(side)
    if (!down && cradle === flipper) {
      const heading = shotHeading(side, aim(release), 22)
      ball.vx = heading.x
      ball.vz = heading.z
      cradle = undefined
      releases++
      shot = 'Cradle release'
    }
  }

  function hitBumper(bumper: typeof bumpers[number]) {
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
    bumper.hits++
    bumper.flash = 1
    shot = bumper.name + ' bumper'
  }

  function hitFlipper(flipper: Flipper, rising: boolean) {
    if (ball.vz <= 0) return
    const dx = -flipper.side * Math.cos(flipper.angle)
    const dz = -Math.sin(flipper.angle)
    const x = ball.x - flipper.x
    const z = ball.z - flipper.z
    const along = Math.max(0, Math.min(batLength, x * dx + z * dz))
    if (Math.hypot(x - along * dx, z - along * dz) > ballRadius + batRadius) return

    if (flipper.down && flipper.held >= holdTime && ball.vz < 13) {
      cradle = flipper
      cradleTime = 0
      shot = 'Cradled'
      return
    }
    const heading = shotHeading(flipper.side, 0.08 + along / batLength * 0.96, rising ? 26 : 9)
    ball.vx = heading.x
    ball.vz = heading.z
    ball.z -= 0.12
    if (rising) {
      taps++
      shot = 'Tap shot'
    }
  }

  function advance() {
    for (const bumper of bumpers) bumper.flash = Math.max(0, bumper.flash - stepSeconds * 3)
    const rising = flippers.map((flipper) => {
      if (flipper.down) flipper.held += stepSeconds
      const previous = flipper.angle
      const goal = flipper.down ? raisedAngle : restAngle
      const travel = (flipper.down ? 34 : 24) * stepSeconds
      flipper.angle += Math.max(-travel, Math.min(travel, goal - flipper.angle))
      return flipper.angle > previous
    })
    if (waiting) return
    if (cradle) {
      cradleTime += stepSeconds
      ball.x = cradle.side * 1.83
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
    for (const bumper of bumpers) hitBumper(bumper)
    for (const enemy of enemies) {
      if (enemy.down || Math.hypot(ball.x - enemy.x, ball.z - enemy.z) > 0.51) continue
      enemy.down = true
      crushes++
      ball.vx *= 0.95
      ball.vz *= 0.95
      shot = 'Enemy hit'
    }
    flippers.forEach((flipper, index) => hitFlipper(flipper, rising[index]!))
    if (ball.z > table.bottom) {
      waiting = true
      shot = 'Drained'
    }
  }

  return {
    ball,
    flippers,
    bumpers,
    enemies,
    advance,
    flip,
    feed,
    aim,
    get cradle() { return cradle },
    get waiting() { return waiting },
    get shot() { return shot },
    get taps() { return taps },
    get releases() { return releases },
    get crushes() { return crushes },
  }
}
