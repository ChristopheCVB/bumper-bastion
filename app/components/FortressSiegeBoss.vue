<script setup lang="ts">
import type { FortressModel } from '~/fortress/models'
import { createMonsterRig } from '~/fortress/monsters'
import { bossRadius } from '~/game/siege-boss'

const props = defineProps<{ model: FortressModel, elapsed: number, flash: number }>()
// HitReact spreads the arms about 20% wider than the rest pose.
const rig = createMonsterRig(props.model, 2 * bossRadius / 1.2)
rig.root.position.y = 0.055
const walk = rig.action('CharacterArmature|Walk').play()
const hit = rig.action('CharacterArmature|HitReact').play()
watchEffect(() => {
  hit.enabled = props.flash > 0
  walk.enabled = !hit.enabled
  rig.mixer.setTime(hit.enabled ? (1 - props.flash) * hit.getClip().duration : props.elapsed)
})
onBeforeUnmount(() => rig.dispose())
</script>

<template>
  <primitive :object="rig.root" />
</template>
