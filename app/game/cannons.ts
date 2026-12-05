import { swarmerRadius, type Enemy, type createWave } from './wave'

export type TierThresholds = readonly [number, number, number]

export function fixedThresholds(interval: number): TierThresholds {
  return [interval, interval * 2, interval * 3]
}

const defaultThresholds = fixedThresholds(3)

export function bumperTier(impacts: number, thresholds = defaultThresholds) {
  const next = thresholds.findIndex(threshold => impacts < threshold)
  return next === -1 ? thresholds.length : next
}

export function makeBumper(name: string, x: number, z: number, radius: number, thresholds = defaultThresholds) {
  return {
    name, x, z, radius, jammed: false, impacts: 0, yaw: 0, pulse: 0, nextShot: Infinity,
    get tier() { return bumperTier(this.impacts, thresholds) },
  }
}
export type Bumper = ReturnType<typeof makeBumper>
type Slug = { id: number, x: number, z: number, vx: number, vz: number, tier: number }

export function createCannons(wave: ReturnType<typeof createWave>, stepSeconds: number) {
  const slugs: Slug[] = []
  const intervalTicks = Math.round(2.4 / stepSeconds)
  let tick = 0
  let nextSlug = 0

  function fire(bumper: Bumper) {
    let target: Enemy | undefined
    let nearest = Infinity
    for (const enemy of wave.active) {
      const distance = Math.hypot(enemy.x - bumper.x, enemy.z - bumper.z)
      if (distance < nearest) {
        nearest = distance
        target = enemy
      }
    }
    if (!target) return
    bumper.nextShot = tick + intervalTicks
    bumper.yaw = Math.atan2(target.x - bumper.x, target.z - bumper.z)
    for (const offset of bumper.tier === 3 ? [-0.29, 0, 0.29] : [0]) {
      const dx = Math.sin(bumper.yaw + offset)
      const dz = Math.cos(bumper.yaw + offset)
      slugs.push({
        id: ++nextSlug, x: bumper.x + dx * 0.3, z: bumper.z + dz * 0.3,
        vx: dx * 31, vz: dz * 31, tier: bumper.tier,
      })
    }
  }

  function impact(bumper: Bumper) {
    bumper.pulse = 1
    bumper.impacts++
    if (bumper.tier) {
      bumper.nextShot = tick + intervalTicks
      fire(bumper)
    }
  }

  function advance(bumpers: Bumper[]) {
    for (const bumper of bumpers) {
      bumper.pulse = Math.max(0, bumper.pulse - stepSeconds * 3)
      if (!bumper.jammed && tick >= bumper.nextShot) fire(bumper)
    }
    tick++
    for (let i = slugs.length - 1; i >= 0; i--) {
      const slug = slugs[i]!
      slug.x += slug.vx * stepSeconds
      slug.z += slug.vz * stepSeconds
      const target = wave.active.find(enemy => Math.hypot(enemy.x - slug.x, enemy.z - slug.z) < swarmerRadius + 0.1)
      if (target && !(target.armored && slug.vz < 0)) {
        const defeated = wave.damage(target, 0.35 + slug.tier * 0.18)
        if (!defeated && slug.tier === 3) {
          target.vx += slug.vx * 0.2
          target.vz += slug.vz * 0.2
        }
      }
      if (target || Math.abs(slug.x) > 3.8 || Math.abs(slug.z) > 7.8) slugs.splice(i, 1)
    }
  }

  return { slugs, impact, advance }
}
