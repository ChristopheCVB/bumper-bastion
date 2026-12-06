<script setup lang="ts">
import { buildFortressBumper } from '~/fortress/bumper'
import type { Bumper } from '~/game/cannons'

const props = defineProps<{ bumper: Bumper, frame: number, paused: boolean }>()
const visual = shallowRef<Awaited<ReturnType<typeof buildFortressBumper>>>()
onMounted(async () => { visual.value = await buildFortressBumper(props.bumper.radius) })
let previous = performance.now()
watchEffect(() => {
  void props.frame
  const now = performance.now()
  visual.value?.update(props.bumper, props.paused ? 0 : (now - previous) / 1000)
  previous = now
})
</script>

<template>
  <primitive v-if="visual" :object="visual.fixture" />
  <TresMesh :position="[0, 0.16, 0]">
    <TresCylinderGeometry :args="[bumper.radius, bumper.radius, 0.14, 48]" />
    <TresMeshStandardMaterial color="#393e3a" :roughness="0.69" :metalness="0.12" />
  </TresMesh>
</template>
