<script setup lang="ts">
import type { FortressModel } from '~/fortress/models'
import { createMonsterRig } from '~/fortress/monsters'
import { swarmerRadius } from '~/game/wave'

const props = defineProps<{ model: FortressModel, enemyId: number, elapsed: number }>()
const rig = createMonsterRig(props.model, swarmerRadius * 2)
const walk = rig.action('CharacterArmature|Walk').play()
// Stagger the gait of Swarmers that arrive together without drawing match randomness.
const phase = (props.enemyId % 3) * walk.getClip().duration / 3
watchEffect(() => rig.mixer.setTime(props.elapsed + phase))
onBeforeUnmount(() => rig.dispose())
</script>

<template>
  <primitive :object="rig.root" />
</template>
