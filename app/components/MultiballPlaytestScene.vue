<script setup lang="ts">
import { ballRadius, batLength, batRadius, gateMaxHp, multiballLength, shotHeading, table } from './multiball-playtest-physics'
import type { makeShotTable } from './multiball-playtest-physics'

const props = defineProps<{
  game: ReturnType<typeof makeShotTable>
  frame: number
}>()

const aimDots = computed(() => {
  // Preview the release heading and side-wall banks. Collisions still follow the simulation.
  void props.frame
  const ball = props.game.balls.find(ball => ball.cradle)
  if (!ball?.cradle) return []
  const heading = shotHeading(ball.cradle.side, props.game.aim(ball), 1)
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

  <TresMesh :position="[0, -0.5, 0.53]">
    <TresBoxGeometry :args="[8.12, 0.83, 17.50]" />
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
      <TresCylinderGeometry :args="[bumper.radius + 0.12, bumper.radius + 0.14, 0.19, 24]" />
      <TresMeshStandardMaterial color="#182522" :metalness="0.62" />
    </TresMesh>
    <TresMesh :position="[0, 0.28, 0]">
      <TresCylinderGeometry :args="[bumper.radius, bumper.radius, 0.31, 24]" />
      <TresMeshStandardMaterial :color="bumper.tier ? '#d3734c' : '#794a39'" emissive="#ef7d45" :emissive-intensity="0.04 + bumper.flash * 0.65" :metalness="0.5" :roughness="0.35" />
    </TresMesh>
    <TresGroup :position="[0, 0.48, 0]" :rotation="[0, bumper.yaw, 0]">
      <TresMesh>
        <TresCylinderGeometry :args="[bumper.radius * 0.47, bumper.radius * 0.54, 0.16, 12]" />
        <TresMeshStandardMaterial :color="bumper.tier ? '#f5b879' : '#ae8060'" :metalness="0.45" :roughness="0.35" />
      </TresMesh>
      <TresMesh :visible="bumper.tier > 0" :position="[0, 0.05, 0.24]">
        <TresBoxGeometry :args="[0.16, 0.16, 0.59]" />
        <TresMeshStandardMaterial color="#f0c196" emissive="#ffb44d" :emissive-intensity="bumper.muzzle" />
      </TresMesh>
    </TresGroup>
    <TresMesh
      v-for="pip in 3" :key="pip" :position="[(pip - 2) * 0.19, 0.395, bumper.radius * 0.62]"
    >
      <TresSphereGeometry :args="[0.063, 8, 6]" />
      <TresMeshBasicMaterial :color="bumper.tier === 3 || (bumper.hits % 3) >= pip ? '#ffe4a3' : '#583022'" />
    </TresMesh>
    <TresMesh
      :visible="bumper.flash > 0" :position="[0, 0.058, 0]"
      :rotation="[-Math.PI / 2, 0, 0]" :scale="1 + (1 - bumper.flash) * 0.9"
    >
      <TresRingGeometry :args="[bumper.radius + 0.13, bumper.radius + 0.2, 32]" />
      <TresMeshBasicMaterial color="#ffe298" :transparent="true" :opacity="bumper.flash * 0.72" :depth-write="false" />
    </TresMesh>
  </TresGroup>

  <TresMesh v-for="slug in game.slugs" :key="slug.id" :position="[slug.x, 0.33, slug.z]">
    <TresSphereGeometry :args="[0.098, 8, 6]" />
    <TresMeshBasicMaterial color="#ffe4a5" />
  </TresMesh>

  <TresGroup v-for="enemy in game.enemies" :key="enemy.id" :visible="enemy.visible" :position="[enemy.x, 0.08, enemy.z]">
    <TresMesh :position="[0, 0.15, 0]" :rotation="[0, Math.PI / 4, 0]">
      <TresBoxGeometry :args="[0.48, 0.29, 0.48]" />
      <TresMeshStandardMaterial :color="enemy.hp < 0.99 ? '#ce704d' : '#682f30'" emissive="#ef6044" :emissive-intensity="enemy.flash * 0.8" :roughness="0.55" />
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
  <TresGroup :position="[0, 0, 8.13]">
    <TresMesh :position="[0, 0.19, 0]">
      <TresBoxGeometry :args="[5.2, 0.4, 0.74]" />
      <TresMeshStandardMaterial color="#473a31" :metalness="0.63" />
    </TresMesh>
    <TresMesh v-for="pip in gateMaxHp" :key="pip" :position="[(pip - 3.5) * 0.31, 0.41, -0.2]">
      <TresBoxGeometry :args="[0.21, 0.045, 0.14]" />
      <TresMeshBasicMaterial :color="pip <= game.gateHp ? '#f5d485' : '#432722'" />
    </TresMesh>
    <TresMesh
      v-for="pip in game.chargeTarget" :key="'scrap-' + pip"
      :position="[(pip - (game.chargeTarget + 1) / 2) * 0.58, 0.43, 0.09]"
    >
      <TresBoxGeometry :args="[0.46, 0.055, 0.21]" />
      <TresMeshBasicMaterial
        :color="game.armed
          ? (Math.floor(frame / 10) % 2 ? '#faffc4' : '#76ffd1')
          : pip <= game.scrap ? '#49e8ba' : '#1f4b40'"
      />
    </TresMesh>
    <TresMesh v-if="game.multiball > 0" :position="[0, 0.43, 0.32]" :scale="[game.multiball / multiballLength, 1, 1]">
      <TresBoxGeometry :args="[2.7, 0.045, 0.084]" />
      <TresMeshBasicMaterial color="#ffce76" />
    </TresMesh>
    <TresMesh v-for="side in [-1, 1]" :key="side" :position="[side * 2.66, 0.29, -0.11]">
      <TresBoxGeometry :args="[0.35, 0.12, 0.44]" />
      <TresMeshBasicMaterial :color="game.phase === 'relaunch' && game.nextSide === side ? '#a2ffde' : '#284a41'" />
    </TresMesh>
    <TresMesh v-for="pip in 2" :key="'relaunch-' + pip" :position="[(pip - 1.5) * 0.29, 0.44, 0.32]">
      <TresBoxGeometry :args="[0.17, 0.06, 0.075]" />
      <TresMeshBasicMaterial :color="game.relaunch >= pip - 1 && game.relaunch > 0 ? '#a2ffde' : '#214038'" />
    </TresMesh>
  </TresGroup>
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

  <TresGroup v-for="shard in game.shards" :key="shard.id" :position="[shard.x, 0.16, shard.z]">
    <TresMesh :rotation="[0, frame * 0.021 + shard.id, Math.PI / 5]">
      <TresOctahedronGeometry :args="[0.21]" />
      <TresMeshStandardMaterial color="#ffe486" emissive="#ffc456" :emissive-intensity="0.75" :metalness="0.42" />
    </TresMesh>
    <TresMesh :rotation="[-Math.PI / 2, 0, 0]" :position="[0, -0.07, 0]">
      <TresRingGeometry :args="[0.22, 0.27, 16]" />
      <TresMeshBasicMaterial color="#a47636" />
    </TresMesh>
  </TresGroup>

  <TresMesh
    v-for="ball in game.balls" :key="ball.id" :visible="game.phase === 'live'"
    :position="[ball.x, ballRadius + 0.018, ball.z]"
  >
    <TresSphereGeometry :args="[ballRadius, 20, 14]" />
    <TresMeshStandardMaterial :color="ball.temporary ? '#ffe4a3' : '#edfdf3'" :metalness="0.42" :roughness="0.22" :emissive="ball.temporary ? '#efb95d' : '#c9e6d6'" :emissive-intensity="0.48" />
  </TresMesh>
  <TresMesh
    v-for="ball in game.fadingBalls" :key="ball.id" :position="[ball.x, ballRadius + 0.018, ball.z]"
    :scale="ball.left / 0.42"
  >
    <TresSphereGeometry :args="[ballRadius, 12, 8]" />
    <TresMeshBasicMaterial color="#ffdc8a" :transparent="true" :opacity="ball.left / 0.42" :depth-write="false" />
  </TresMesh>
</template>
