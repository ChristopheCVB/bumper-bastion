<script setup lang="ts">
import { ballRadius, batLength, batRadius, shotHeading, table } from './flipper-aiming-physics'
import type { Release, makeShotTable } from './flipper-aiming-physics'

const props = defineProps<{
  game: ReturnType<typeof makeShotTable>
  release: Release
  frame: number
}>()

const aimDots = computed(() => {
  // Preview the release heading and side-wall banks. Collisions still follow the simulation.
  void props.frame
  const { ball, cradle } = props.game
  if (!cradle) return []
  const heading = shotHeading(cradle.side, props.game.aim(props.release), 1)
  const dots: [number, number, number][] = []
  const wall = table.halfWidth - ballRadius
  for (let distance = 0.45; distance <= 13; distance += 0.35) {
    const z = ball.z + heading.z * distance + 4.25 * (distance / 22) ** 2
    if (z < table.top + ballRadius) break
    const rawX = ball.x + heading.x * distance
    const offset = ((rawX + wall) % (4 * wall) + 4 * wall) % (4 * wall)
    dots.push([wall - Math.abs(offset - 2 * wall), 0.025, z])
  }
  return dots
})
</script>

<template>
  <TresAmbientLight :intensity="1.7" />
  <TresDirectionalLight :position="[-5, 12, 4]" color="#fff0d5" :intensity="3.1" />
  <TresDirectionalLight :position="[6, 8, -8]" color="#71e9e3" :intensity="1.05" />

  <TresMesh :position="[0, -0.5, -0.04]">
    <TresBoxGeometry :args="[8.12, 0.83, 16.35]" />
    <TresMeshStandardMaterial color="#111915" :metalness="0.62" :roughness="0.38" />
  </TresMesh>
  <TresMesh :position="[0, -0.115, -0.08]">
    <TresBoxGeometry :args="[7.54, 0.24, 15.55]" />
    <TresMeshStandardMaterial color="#174942" :roughness="0.8" />
  </TresMesh>
  <TresMesh :position="[0, 0.033, 0.3]">
    <TresBoxGeometry :args="[2.7, 0.015, 12.35]" />
    <TresMeshStandardMaterial color="#1b534b" :roughness="0.88" />
  </TresMesh>
  <TresMesh v-for="x in [-2.42, -1.18, 1.18, 2.42]" :key="x" :position="[x, 0.035, -0.25]">
    <TresBoxGeometry :args="[0.025, 0.012, 13.6]" />
    <TresMeshStandardMaterial color="#3f7f71" />
  </TresMesh>

  <TresGroup v-for="side in [-1, 1]" :key="side" :position="[side * 3.75, 0.18, -0.14]">
    <TresMesh>
      <TresBoxGeometry :args="[0.20, 0.55, 15.5]" />
      <TresMeshStandardMaterial color="#2a3023" :metalness="0.75" :roughness="0.38" />
    </TresMesh>
    <TresMesh :position="[0, 0.29, 0]">
      <TresBoxGeometry :args="[0.06, 0.035, 15.42]" />
      <TresMeshStandardMaterial color="#96704a" :metalness="0.61" :roughness="0.39" />
    </TresMesh>
    <TresMesh v-for="z in [-6.5, -5.9, -5.3, 5.3, 5.9, 6.5]" :key="z" :position="[side * -0.08, 0.26, z]">
      <TresBoxGeometry :args="[0.12, 0.08, 0.3]" />
      <TresMeshBasicMaterial :color="side === -1 ? '#6fe9d4' : '#f6b575'" />
    </TresMesh>
  </TresGroup>
  <TresMesh :position="[0, 0.14, -7.76]">
    <TresBoxGeometry :args="[7.7, 0.53, 0.22]" />
    <TresMeshStandardMaterial color="#6b563b" :metalness="0.72" :roughness="0.42" />
  </TresMesh>

  <TresGroup v-for="bumper in game.bumpers" :key="bumper.name" :position="[bumper.x, 0, bumper.z]">
    <TresMesh :position="[0, 0.10, 0]">
      <TresCylinderGeometry :args="[bumper.radius + 0.14, bumper.radius + 0.18, 0.19, 24]" />
      <TresMeshStandardMaterial color="#131d18" :metalness="0.6" />
    </TresMesh>
    <TresMesh :position="[0, 0.28, 0]">
      <TresCylinderGeometry :args="[bumper.radius, bumper.radius, 0.31, 24]" />
      <TresMeshStandardMaterial :color="bumper.color" :emissive="bumper.color" :emissive-intensity="0.08 + bumper.flash * 0.8" :metalness="0.5" :roughness="0.35" />
    </TresMesh>
    <TresMesh :position="[0, 0.48, 0]">
      <TresCylinderGeometry :args="[bumper.radius * 0.42, bumper.radius * 0.5, 0.11, 12]" />
      <TresMeshStandardMaterial color="#fff5c9" :metalness="0.45" :roughness="0.35" />
    </TresMesh>
    <TresMesh :position="[0, 0.07, 0]" :rotation="[-Math.PI / 2, 0, 0]">
      <TresRingGeometry :args="[bumper.radius + 0.22, bumper.radius + 0.27, 32]" />
      <TresMeshBasicMaterial :color="bumper.color" :transparent="true" :opacity="0.38 + bumper.flash * 0.55" />
    </TresMesh>
  </TresGroup>

  <TresGroup v-for="enemy in game.enemies" :key="enemy.z" :visible="!enemy.down" :position="[enemy.x, 0.08, enemy.z]">
    <TresMesh :position="[0, 0.15, 0]" :rotation="[0, Math.PI / 4, 0]">
      <TresBoxGeometry :args="[0.48, 0.29, 0.48]" />
      <TresMeshStandardMaterial color="#682f30" :roughness="0.55" />
    </TresMesh>
    <TresMesh :position="[0, 0.36, 0.06]">
      <TresConeGeometry :args="[0.235, 0.33, 4]" />
      <TresMeshStandardMaterial color="#ffc27d" :emissive="'#b94933'" :emissive-intensity="0.26" />
    </TresMesh>
  </TresGroup>

  <TresMesh :position="[0, 0.047, 7.07]">
    <TresBoxGeometry :args="[2.96, 0.03, 1.18]" />
    <TresMeshBasicMaterial color="#131c19" />
  </TresMesh>
  <TresGroup v-for="flipper in game.flippers" :key="flipper.side" :position="[flipper.x, 0.20, flipper.z]" :rotation="[0, -flipper.side * flipper.angle, 0]">
    <TresMesh :position="[-flipper.side * batLength / 2, 0, 0]">
      <TresBoxGeometry :args="[batLength, 0.26, batRadius * 2]" />
      <TresMeshStandardMaterial :color="flipper.side === -1 ? '#6cf3d9' : '#ffc47a'" :metalness="0.38" :roughness="0.4" />
    </TresMesh>
    <TresMesh v-for="x in [0, -flipper.side * batLength]" :key="x" :position="[x, 0, 0]">
      <TresCylinderGeometry :args="[batRadius, batRadius, 0.26, 16]" />
      <TresMeshStandardMaterial :color="flipper.side === -1 ? '#6cf3d9' : '#ffc47a'" :metalness="0.38" :roughness="0.4" />
    </TresMesh>
  </TresGroup>

  <TresMesh v-for="(dot, index) in aimDots" :key="index" :position="dot">
    <TresSphereGeometry :args="[0.045, 8, 6]" />
    <TresMeshBasicMaterial color="#fff8d5" />
  </TresMesh>

  <TresMesh :visible="!game.waiting" :position="[game.ball.x, ballRadius + 0.018, game.ball.z]">
    <TresSphereGeometry :args="[ballRadius, 20, 14]" />
    <TresMeshStandardMaterial color="#edfdf3" :metalness="0.42" :roughness="0.22" :emissive="'#c9e6d6'" :emissive-intensity="0.33" />
  </TresMesh>
</template>
