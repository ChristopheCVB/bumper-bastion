import { Group, Vector3, type Object3D } from 'three'
import type { Bumper } from '~/game/cannons'
import { loadFortressModel } from './models'

// Horizontal fits relative to the 0.95-radius fixture in the reviewed tier display.
const headWidths = [0, 1.05, 1.38, 1.65] as const
const baseHeight = 0.42

export async function buildFortressBumper(radius: number) {
  const [stone, ...heads] = await Promise.all([
    loadFortressModel('bumperBase'), loadFortressModel('towerCannon'),
    loadFortressModel('armoredTurret'), loadFortressModel('threeWayCannon'),
  ])
  const fixture = new Group()
  const base = stone.scene.clone()
  base.scale.set(radius * 1.94 / stone.size.x, baseHeight / stone.size.y, radius * 1.94 / stone.size.z)
  fixture.add(base)
  const mount = new Group()
  mount.position.y = baseHeight
  fixture.add(mount)
  let currentTier = 0
  let volleys = 0
  let recoil = 0
  let drop = 0
  const barrels: { node: Object3D, rest: Vector3, axis: Vector3 }[] = []
  return {
    fixture,
    update(bumper: Bumper, seconds: number) {
      const { tier } = bumper
      recoil = Math.max(0, recoil - seconds / 0.20)
      drop = Math.max(0, drop - seconds / 0.18)
      if (tier !== currentTier) {
        mount.clear()
        barrels.length = 0
        const source = heads[tier - 1]
        if (source) {
          const head = source.scene.clone()
          head.scale.setScalar(headWidths[tier]! * radius / (0.95 * Math.max(source.size.x, source.size.z)))
          head.traverse((node) => {
            if (/barrel$/i.test(node.name)) {
              // The spread model already yaws its outer barrels ±0.29 radians.
              barrels.push({ node, rest: node.position.clone(), axis: new Vector3(0, 0, 1).applyQuaternion(node.quaternion) })
            }
          })
          mount.add(head)
          drop = 1
        }
        currentTier = tier
      }
      if (bumper.volleys !== volleys) {
        recoil = 1
        volleys = bumper.volleys
      }
      mount.rotation.y = bumper.yaw
      mount.position.y = baseHeight + 0.15 * drop * drop
      for (const { node, rest, axis } of barrels) {
        node.position.copy(rest).addScaledVector(axis, -0.15 * recoil * recoil)
      }
    },
  }
}
