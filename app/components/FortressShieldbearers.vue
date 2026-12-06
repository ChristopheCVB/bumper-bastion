<script setup lang="ts">
import { Group, Mesh, MeshStandardMaterial, Vector3 } from 'three'
import type { FortressModel } from '~/fortress/models'
import { createMonsterRig } from '~/fortress/monsters'
import type { Match } from '~/game/match'
import { swarmerRadius, type Enemy } from '~/game/wave'

const props = defineProps<{ model: FortressModel, game: Match, frame: number }>()
const root = new Group()
const blue = new MeshStandardMaterial({ color: '#227bd7', emissive: '#0757ad', emissiveIntensity: 0.6 })
const orcs = new Map<number, ReturnType<typeof mountOrc>>()
const falling = new Set<{ pivot: Group, origin: Vector3, start: number }>()

function mountOrc(enemy: Readonly<Enemy>) {
  const rig = createMonsterRig(props.model, swarmerRadius * 2.8)
  const shield = rig.root.getObjectByName('Heater_shield')!
  shield.visible = enemy.armored
  // Color the wooden panels of the reviewed shield, preserving the steel rim and boss.
  shield.traverse((part) => {
    if (part instanceof Mesh && ['LightWood', 'DarkWood'].includes(part.material.name)) part.material = blue
  })
  const walk = rig.action('CharacterArmature|Walk').play()
  const phase = (enemy.id % 3) * walk.getClip().duration / 3
  root.add(rig.root)
  return { rig, shield, phase }
}

function pose(enemy: Readonly<Enemy>) {
  let orc = orcs.get(enemy.id)
  if (!orc) {
    orc = mountOrc(enemy)
    orcs.set(enemy.id, orc)
  }
  orc.rig.root.position.set(enemy.x, 0.035, enemy.z)
  orc.rig.mixer.setTime(props.game.wave.elapsedSeconds + orc.phase)
  return orc
}

const unsubscribe = props.game.onArmorBreak((enemy) => {
  // Sample the contact pose even if the Orc arrived or was defeated between frames.
  const { shield } = pose(enemy)
  shield.visible = true
  const pivot = new Group()
  const origin = shield.getWorldPosition(new Vector3())
  pivot.position.copy(origin)
  root.add(pivot)
  pivot.attach(shield)
  falling.add({ pivot, origin, start: performance.now() })
})

watchEffect(() => {
  void props.frame
  const active = props.game.wave.active
  for (const enemy of active) {
    if (enemy.role === 'Shieldbearer') pose(enemy)
  }
  for (const [id, orc] of orcs) {
    if (active.some(enemy => enemy.id === id)) continue
    orc.rig.root.removeFromParent()
    orc.rig.dispose()
    orcs.delete(id)
  }
  const now = performance.now()
  for (const drop of falling) {
    const age = (now - drop.start) / 1000
    if (age >= 0.78) {
      drop.pivot.removeFromParent()
      falling.delete(drop)
      continue
    }
    const p = Math.min(1, age / 0.38)
    drop.pivot.position.set(
      drop.origin.x + 0.72 * p,
      drop.origin.y * (1 - p) + 0.065 * p + 1.15 * p * (1 - p),
      drop.origin.z + 0.28 * p,
    )
    drop.pivot.rotation.set(-1.45 * p, 0.5 * p, 0.28 * p)
    drop.pivot.scale.setScalar(Math.min(1, (0.78 - age) / 0.16))
  }
})

onBeforeUnmount(() => {
  unsubscribe()
  for (const { rig } of orcs.values()) rig.dispose()
  blue.dispose()
})
</script>

<template>
  <primitive :object="root" />
</template>
