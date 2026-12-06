<script setup lang="ts">
import type { FortressModel } from '~/fortress/models'
import { createMonsterRig } from '~/fortress/monsters'
import type { Bumper } from '~/game/cannons'
import { marchSpeed, swarmerRadius, webCastRange, type Enemy } from '~/game/wave'

const props = defineProps<{ model: FortressModel, enemy: Readonly<Enemy>, elapsed: number, target?: Readonly<Bumper> }>()
// The Spider's splayed legs extend beyond its central body and contact circle.
const rig = createMonsterRig(props.model, swarmerRadius * 3.4)
const walk = rig.action('SpiderArmature|Spider_Walk').play()
const attack = rig.action('SpiderArmature|Spider_Attack').play()
// Align the extended attack pose with the tick the web lands.
const strikeTime = 0.45
watchEffect(() => {
  const { elapsed, enemy, target } = props
  let attackTime = -1
  if (target) {
    const distance = Math.hypot(enemy.x - target.x, enemy.z - target.z)
    attackTime = strikeTime - (distance - webCastRange) / marchSpeed
    rig.root.rotation.y = Math.atan2(target.x - enemy.x, target.z - enemy.z)
  } else if (enemy.webCastAt !== undefined) {
    attackTime = strikeTime + elapsed - enemy.webCastAt
  }
  attack.enabled = attackTime >= 0 && attackTime < attack.getClip().duration
  walk.enabled = !attack.enabled
  if (!target && walk.enabled) rig.root.rotation.y = 0
  rig.mixer.setTime(attack.enabled ? attackTime : elapsed)
})
onBeforeUnmount(() => rig.dispose())
</script>

<template>
  <primitive :object="rig.root" />
</template>
