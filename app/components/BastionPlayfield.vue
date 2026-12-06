<script setup lang="ts">
import { CanvasTexture, SRGBColorSpace } from 'three'
import { bumperCharge, fullUpgradeImpacts } from '~/game/cannons'
import { ballRadius, batLength, batRadius, drainWidth, gateMaxHp, lowerRails, multiballDuration, railRadius, type Match } from '~/game/match'
import { bossRadius } from '~/game/siege-boss'
import { swarmerRadius } from '~/game/wave'

const props = defineProps<{ game: Match, frame: number }>()
const aimDots = computed(() => {
  // The match runs outside Vue. Sample its guide once for each rendered frame.
  void props.frame
  return props.game.aimDots()
})
const pipSpacing = computed(() => {
  void props.frame
  return Math.min(0.4, 8.8 / Math.max(1, props.game.wave.total))
})
const faceplates = shallowRef<CanvasTexture[]>([])
onMounted(() => {
  faceplates.value = Array.from({ length: fullUpgradeImpacts + 1 }, (_, impacts) => {
    const canvas = document.createElement('canvas')
    canvas.width = 224
    canvas.height = 80
    const paint = canvas.getContext('2d')!
    paint.fillStyle = '#15201c'
    paint.fillRect(0, 0, canvas.width, canvas.height)
    paint.fillStyle = '#ffdfab'
    paint.font = 'bold 65px sans-serif'
    const { tier, capacity, filled } = bumperCharge(impacts)
    paint.fillText('T' + tier, 5, 65)
    for (let pip = 0; pip < capacity; pip++) {
      paint.fillStyle = pip < filled ? '#ffed90' : '#655746'
      paint.fillRect(104 + pip * 114 / capacity, 17, 78 / capacity, 46)
    }
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    return texture
  })
})
onBeforeUnmount(() => faceplates.value.forEach(texture => texture.dispose()))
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
  <TresMesh :position="[3.78, 0.48, 1.4 - (game.wave.total + 1) * pipSpacing / 2]">
    <TresBoxGeometry :args="[0.34, 0.06, game.wave.total * pipSpacing + 0.10]" />
    <TresMeshBasicMaterial color="#182522" />
  </TresMesh>
  <TresMesh v-for="pip in game.wave.total" :key="'wave' + pip" :position="[3.78, 0.53, 1.4 - pip * pipSpacing]">
    <TresBoxGeometry :args="[0.26, 0.035, pipSpacing * 0.68]" />
    <TresMeshBasicMaterial :color="pip <= game.wave.resolved ? '#82ffda' : '#50615a'" />
  </TresMesh>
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
      <TresMeshStandardMaterial color="#985e3d" emissive="#ef7d45" :emissive-intensity="0.08 + bumper.pulse * 0.8" :metalness="0.5" :roughness="0.35" />
    </TresMesh>
    <TresMesh
      v-for="tooth in (bumper.name === 'Crown' ? 5 : 0)" :key="tooth"
      :position="[Math.sin(tooth * Math.PI * 2 / 5) * 0.31, 0.62, Math.cos(tooth * Math.PI * 2 / 5) * 0.31]"
    >
      <TresConeGeometry :args="[0.11, 0.24, 4]" />
      <TresMeshStandardMaterial color="#f4cc88" :metalness="0.35" />
    </TresMesh>
    <TresMesh :position="[0, 0.48, 0]">
      <TresCylinderGeometry :args="[bumper.radius * 0.54, bumper.radius * 0.60, 0.16, 12]" />
      <TresMeshStandardMaterial color="#d3a376" :metalness="0.45" :roughness="0.35" />
    </TresMesh>
    <TresGroup v-if="bumper.tier" :position="[0, 0.61, 0]" :rotation="[0, bumper.yaw, 0]">
      <TresMesh :position="[0, 0, 0.37]">
        <TresBoxGeometry :args="[0.19, 0.17, 0.69]" />
        <TresMeshStandardMaterial color="#ffca8c" :metalness="0.45" :roughness="0.32" />
      </TresMesh>
    </TresGroup>
    <TresGroup v-if="bumper.jammed || game.wave.active.some(enemy => enemy.target === bumper.name)">
      <TresMesh :position="[0, 0.22, 0]" :rotation="[-Math.PI / 2, 0, 0]">
        <TresRingGeometry :args="[bumper.radius + 0.24, bumper.radius + 0.37, 32]" />
        <TresMeshBasicMaterial :color="bumper.jammed ? '#e99eff' : '#be80ed'" />
      </TresMesh>
      <TresMesh v-if="bumper.jammed" :position="[0, 0.84, 0]" :rotation="[-Math.PI / 2, 0, 0]">
        <TresRingGeometry :args="[bumper.radius * 0.51, bumper.radius * 0.61, 6]" />
        <TresMeshBasicMaterial color="#f0acff" />
      </TresMesh>
      <TresMesh v-for="angle in (bumper.jammed ? [0, 1.05, 2.1] : [])" :key="angle" :position="[0, 0.83, 0]" :rotation="[0, angle, 0]">
        <TresBoxGeometry :args="[bumper.radius * 2.2, 0.05, 0.07]" />
        <TresMeshBasicMaterial color="#f0acff" />
      </TresMesh>
    </TresGroup>
    <TresMesh v-if="game.armed" :position="[0, 0.08, 0]" :rotation="[-Math.PI / 2, 0, 0]">
      <TresRingGeometry :args="[bumper.radius + 0.17, bumper.radius + 0.28, 40]" />
      <TresMeshBasicMaterial color="#83ffe0" />
    </TresMesh>
    <TresMesh v-if="faceplates.length" :position="[0, 0.56, bumper.radius * 0.72]" :rotation="[-0.96, 0, 0]">
      <TresPlaneGeometry :args="[bumper.radius * 1.9, bumper.radius * 0.69]" />
      <TresMeshBasicMaterial :map="faceplates[Math.min(fullUpgradeImpacts, bumper.impacts)]" />
    </TresMesh>
    <TresMesh
      v-if="bumper.pulse > 0" :position="[0, 0.09, 0]" :rotation="[-Math.PI / 2, 0, 0]"
      :scale="1 + (1 - bumper.pulse) * 1.05"
    >
      <TresRingGeometry :args="[bumper.radius + 0.12, bumper.radius + 0.20, 40]" />
      <TresMeshBasicMaterial color="#ffe7a4" transparent :opacity="bumper.pulse * 0.9" :depth-write="false" />
    </TresMesh>
  </TresGroup>

  <TresGroup v-for="(rail, index) in lowerRails" :key="'bank' + index" :position="[rail.x, 0.16, rail.z]" :rotation="[0, Math.atan2(rail.dx, rail.dz), 0]">
    <TresMesh :position="[0, 0, rail.length / 2]">
      <TresBoxGeometry :args="[railRadius * 2, 0.30, rail.length]" />
      <TresMeshStandardMaterial color="#977148" :metalness="0.62" :roughness="0.35" />
    </TresMesh>
    <TresMesh :position="[0, 0, rail.length]">
      <TresCylinderGeometry :args="[railRadius, railRadius, 0.30, 16]" />
      <TresMeshStandardMaterial color="#977148" :metalness="0.62" :roughness="0.35" />
    </TresMesh>
  </TresGroup>
  <TresMesh :position="[0, 0.047, 7.30]">
    <TresBoxGeometry :args="[drainWidth, 0.03, 0.78]" />
    <TresMeshBasicMaterial color="#0b1210" />
  </TresMesh>
  <TresGroup v-for="side in [-1, 1]" :key="'relaunch' + side" :position="[side * 2.67, 0.1, 8.13]">
    <TresMesh v-for="pip in 4" :key="pip" :position="[side * pip * 0.23, 0, 0]">
      <TresBoxGeometry :args="[0.16, 0.09, 0.42]" />
      <TresMeshBasicMaterial
        :color="game.phase === 'relaunch' && game.relaunchSide === side && pip <= Math.ceil(game.relaunchSeconds * 2)
          ? (side === -1 ? '#6fe9d4' : '#f6b575') : '#35453d'"
      />
    </TresMesh>
  </TresGroup>
  <TresGroup :position="[0, 0, 8.13]">
    <TresMesh :position="[0, 0.19, 0]">
      <TresBoxGeometry :args="[5.2, 0.4, 0.74]" />
      <TresMeshStandardMaterial color="#644e38" :metalness="0.6" />
    </TresMesh>
    <TresMesh v-for="pip in gateMaxHp" :key="pip" :position="[pip * 0.34 - 2.64, 0.41, 0]">
      <TresBoxGeometry :args="[0.28, 0.045, 0.27]" />
      <TresMeshBasicMaterial :color="pip <= game.gateHp ? '#f5d485' : '#382c26'" />
    </TresMesh>
    <TresMesh
      v-for="pip in game.capacity" :key="'scrap' + pip"
      :position="[pip * 2.15 / game.capacity, 0.42, 0]" :rotation="[0, Math.PI / 4, 0]"
    >
      <TresBoxGeometry :args="[1.15 / game.capacity, 0.06, 1.15 / game.capacity]" />
      <TresMeshBasicMaterial
        :color="game.armed ? (Math.floor(game.wave.elapsedSeconds * 6) % 2 ? '#faffc4' : '#50edc3') : pip <= game.meter ? '#ffd249' : '#392d19'"
      />
    </TresMesh>
    <TresMesh :position="[0, 0.41, 0.27]">
      <TresBoxGeometry :args="[4.8, 0.035, 0.13]" />
      <TresMeshBasicMaterial color="#332d23" />
    </TresMesh>
    <TresGroup v-if="game.multiballSeconds > 0" :position="[-2.4, 0.44, 0.27]" :scale="[game.multiballSeconds / multiballDuration, 1, 1]">
      <TresMesh :position="[2.4, 0, 0]">
        <TresBoxGeometry :args="[4.8, 0.025, 0.12]" />
        <TresMeshBasicMaterial color="#ffce76" />
      </TresMesh>
    </TresGroup>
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

  <TresGroup v-if="game.boss && game.boss.hp > 0" :position="[game.boss.x, 0, game.boss.z]">
    <TresMesh :position="[0, 0.21, 0]">
      <TresCylinderGeometry :args="[bossRadius, bossRadius, 0.36, 16]" />
      <TresMeshStandardMaterial color="#423533" :metalness="0.55" :roughness="0.38" />
    </TresMesh>
    <TresMesh :position="[0, 0.46, 0]">
      <TresCylinderGeometry :args="[0.64, bossRadius, 0.29, 8]" />
      <TresMeshStandardMaterial color="#a65436" emissive="#ffc37d" :emissive-intensity="game.boss.flash" />
    </TresMesh>
    <TresMesh v-for="i in 8" :key="i" :position="[0.6 * Math.sin(i * Math.PI / 4), 0.66, 0.6 * Math.cos(i * Math.PI / 4)]" :rotation="[0, i * Math.PI / 4, 0]">
      <TresBoxGeometry :args="[0.24, 0.28, 0.18]" />
      <TresMeshStandardMaterial color="#e2bc8e" :metalness="0.35" />
    </TresMesh>
    <TresMesh :position="[0, 0.72, 0]">
      <TresOctahedronGeometry :args="[0.38]" />
      <TresMeshStandardMaterial color="#ff8567" emissive="#e34827" :emissive-intensity="0.55 + game.boss.flash" />
    </TresMesh>
    <TresMesh :position="[0, 0.09, 0]" :rotation="[-Math.PI / 2, 0, 0]">
      <TresRingGeometry :args="[bossRadius + 0.035, bossRadius + 0.085, 32]" />
      <TresMeshBasicMaterial :color="game.boss.flash > 0 ? '#fff1aa' : '#dc815e'" />
    </TresMesh>
  </TresGroup>

  <TresGroup v-for="enemy in game.wave.active" :key="'enemy' + enemy.id" :position="[enemy.x, 0.2, enemy.z]">
    <TresMesh v-if="enemy.role === 'Web-Sapper'" :position="[0, 0.11, 0]">
      <TresOctahedronGeometry :args="[0.4]" />
      <TresMeshStandardMaterial color="#d079f8" emissive="#9824bc" :emissive-intensity="0.5" />
    </TresMesh>
    <TresMesh v-else :scale="[0.84, 0.65, 1.05]">
      <TresIcosahedronGeometry :args="[swarmerRadius, 0]" />
      <TresMeshStandardMaterial :color="enemy.role === 'Shieldbearer' ? '#566d89' : enemy.hp < 1 ? '#ffa078' : '#c54946'" :roughness="0.5" />
    </TresMesh>
    <TresMesh v-if="enemy.armored" :position="[0, 0.13, 0.23]">
      <TresBoxGeometry :args="[0.82, 0.52, 0.14]" />
      <TresMeshStandardMaterial color="#319ee8" emissive="#1266bb" :emissive-intensity="0.55" />
    </TresMesh>
    <TresMesh v-for="side in [-1, 1]" :key="side" :position="[side * 0.21, -0.035, 0.05]" :rotation="[0, side * 0.35, 0]">
      <TresBoxGeometry :args="[0.085, 0.10, 0.32]" />
      <TresMeshStandardMaterial color="#8c3739" />
    </TresMesh>
    <TresMesh :position="[0, 0.07, 0.19]">
      <TresBoxGeometry :args="[0.22, 0.08, 0.10]" />
      <TresMeshBasicMaterial color="#ffd8b5" />
    </TresMesh>
  </TresGroup>

  <TresMesh
    v-for="slug in game.slugs" :key="'slug' + slug.id" :position="[slug.x, 0.31, slug.z]"
    :rotation="[0, Math.atan2(slug.vx, slug.vz), 0]"
  >
    <TresBoxGeometry :args="[0.11, 0.10, 0.34]" />
    <TresMeshBasicMaterial color="#fff4b1" />
  </TresMesh>
  <TresGroup v-for="shard in game.shards" :key="'shard' + shard.id" :position="[shard.x, 0.25, shard.z]">
    <TresMesh :rotation="[0, game.wave.elapsedSeconds * 1.5 + shard.id, Math.PI / 7]">
      <TresOctahedronGeometry :args="[0.26]" />
      <TresMeshStandardMaterial color="#ffca30" emissive="#ff9d12" :emissive-intensity="0.55" :metalness="0.32" :roughness="0.3" />
    </TresMesh>
    <TresMesh :position="[0, -0.18, 0]" :rotation="[-Math.PI / 2, 0, 0]">
      <TresRingGeometry :args="[0.23, 0.29, 20]" />
      <TresMeshBasicMaterial color="#d29a25" />
    </TresMesh>
  </TresGroup>

  <TresMesh v-for="ball in game.balls" :key="ball.id" :position="[ball.x, ballRadius + 0.05, ball.z]">
    <TresSphereGeometry :args="[ballRadius, 24, 16]" />
    <TresMeshStandardMaterial color="#e2ecec" :metalness="0.52" :roughness="0.17" emissive="#b6cecb" :emissive-intensity="0.22" />
  </TresMesh>
</template>
