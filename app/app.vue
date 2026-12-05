<script setup lang="ts">
import { PerspectiveCamera } from 'three'
import { playChime } from '~/game/chime'
import { createTableAudio } from '~/game/audio'
import { createMatch, gateMaxHp, multiballDuration, stepSeconds, type MatchSetup, type Side } from '~/game/match'
import { bossMaxHp } from '~/game/siege-boss'

useSeoMeta({ title: 'Bumper Bastion' })
const sides = [-1, 1] as const
const props = defineProps<{ matchSetup?: MatchSetup }>()
const audio = createTableAudio()
const game = shallowRef(createMatch({
  ...props.matchSetup,
  onBounce: frequency => audio.withContext(context => playChime(context, frequency)),
}))
const threatened = computed(() => [...new Set(game.value.wave.active.flatMap(enemy => enemy.target ?? []))])
const jammed = computed(() => game.value.bumpers.filter(bumper => bumper.jammed).map(bumper => bumper.name))
const frame = ref(0)
const camera = new PerspectiveCamera(38, 16 / 9, 0.1, 100)
camera.position.set(0, 22, 14.5)
camera.lookAt(0, 0, 1.65)

const inputs = { [-1]: new Set<string>(), [1]: new Set<string>() }
function setFlipper(side: Side, source: string, down: boolean) {
  const sources = inputs[side]!
  if (down) {
    audio.unlock()
    sources.add(source)
  } else {
    sources.delete(source)
  }
  game.value.flip(side, sources.size > 0)
  frame.value++
  triggerRef(game)
}
function changeKey(event: KeyboardEvent) {
  const side = event.code === 'KeyA' ? -1 : event.code === 'KeyD' ? 1 : undefined
  if (!side) return
  const down = event.type === 'keydown'
  if (down && (event.altKey || event.ctrlKey || event.metaKey || event.repeat)) return
  if (!down && !inputs[side]!.has(event.code)) return
  event.preventDefault()
  setFlipper(side, event.code, down)
}
function resetKeys() {
  for (const side of sides) {
    inputs[side]!.clear()
    game.value.flip(side, false)
  }
  frame.value++
  triggerRef(game)
}
function pressPointer(event: PointerEvent, side: Side) {
  const button = event.currentTarget as HTMLElement
  button.setPointerCapture(event.pointerId)
  setFlipper(side, String(event.pointerId), true)
}

let animation = 0
onMounted(() => {
  let previous = performance.now()
  let accumulator = 0
  function tick(now: number) {
    accumulator += Math.min((now - previous) / 1000, 0.1)
    previous = now
    while (accumulator >= stepSeconds) {
      const wasArmed = game.value.armed
      const wasRelaunching = game.value.phase === 'relaunch'
      game.value.advance()
      if (!wasArmed && game.value.armed) {
        audio.withContext((context) => {
          playChime(context, 660)
          playChime(context, 990, 0.12)
        })
      }
      if (wasRelaunching && game.value.phase === 'live') audio.relaunch()
      accumulator -= stepSeconds
    }
    const elapsed = multiballDuration - game.value.multiballSeconds
    camera.position.x = Math.sin(elapsed * 85) * Math.max(0, 1 - elapsed / 0.3) * 0.1
    frame.value++
    triggerRef(game)
    animation = requestAnimationFrame(tick)
  }
  animation = requestAnimationFrame(tick)
  window.addEventListener('keydown', changeKey)
  window.addEventListener('keyup', changeKey)
  window.addEventListener('blur', resetKeys)
})
onBeforeUnmount(() => {
  cancelAnimationFrame(animation)
  audio.dispose()
  window.removeEventListener('keydown', changeKey)
  window.removeEventListener('keyup', changeKey)
  window.removeEventListener('blur', resetKeys)
})
</script>

<template>
  <main>
    <section class="table-frame" aria-label="Aligned pinball table">
      <div class="playfield">
        <TresCanvas :camera="camera" clear-color="#111b19" :dpr="[1, 1.5]">
          <BastionPlayfield :game="game" :frame="frame" />
        </TresCanvas>
      </div>
      <header class="table-title"><h1>Bumper Bastion</h1></header>
      <dl class="wave-readout">
        <div aria-label="Bastion Gate HP"><dt>Gate HP</dt><dd>{{ game.gateHp }} / {{ gateMaxHp }}</dd></div>
        <template v-if="game.boss">
          <div aria-label="Siege Boss HP"><dt>Wave {{ game.waveNumber }} · Siege Boss HP</dt><dd>{{ game.boss.hp }} / {{ bossMaxHp }}</dd></div>
          <div v-if="game.boss.hp" aria-label="Approach to Gate"><dt>Approach to Gate</dt><dd>{{ Math.floor(game.boss.approach * 100) }}%</dd></div>
          <div aria-label="Escorts on table"><dt>Escorts on table</dt><dd>{{ game.wave.active.length }}</dd></div>
        </template>
        <div v-else aria-label="Wave progress"><dt>Wave {{ game.waveNumber }} · Enemies resolved</dt><dd>{{ game.wave.resolved }} / {{ game.wave.total }}</dd></div>
        <div aria-label="Multiball meter"><dt>Multiball meter</dt><dd>{{ game.meter }} / {{ game.capacity }}</dd></div>
        <div v-if="threatened.length" aria-label="Web incoming"><dt>Web incoming</dt><dd>{{ threatened.join(' · ') }}</dd></div>
        <div v-if="jammed.length" aria-label="Jammed Cannon"><dt>Jammed Cannon</dt><dd>{{ jammed.join(' · ') }}</dd></div>
      </dl>
      <div class="table-readout">
        <output v-if="game.phase === 'relaunch'">Relaunch · {{ game.relaunchSide === -1 ? 'Left' : 'Right' }} · {{ Math.ceil(game.relaunchSeconds) }}s</output>
        <output v-else-if="game.phase === 'live' && game.armed">Multiball ready · Hit any Bumper</output>
        <output v-else-if="game.phase === 'live' && game.multiballSeconds > 0">
          Multiball · {{ Math.ceil(game.multiballSeconds) }}s · {{ game.balls.length }} {{ game.balls.length === 1 ? 'ball' : 'balls' }}
        </output>
        <output v-else-if="game.phase === 'live' && game.balls.length > 1">Timer ended · {{ game.balls.length }} balls in play</output>
        <output v-else>{{ game.status }}</output>
        <p v-if="game.boss?.hp === 0 && game.wave.active.length && (game.phase === 'live' || game.phase === 'relaunch')">Siege Boss defeated. Clear the remaining escorts.</p>
        <p v-if="game.phase === 'relaunch'">Press either flipper to choose the launch side.</p>
        <p v-else-if="game.phase === 'live' && game.wave.active.some(enemy => enemy.armored)">Bank behind the blue plate to break the Shieldbearer’s armor.</p>
        <p v-else-if="game.phase === 'live' || game.phase === 'ready'">Tap as the ball arrives. Hold early to aim, then release to shoot.</p>
      </div>
      <div class="controls">
        <button
          v-for="(side, index) in sides" :key="side" type="button" :aria-pressed="game.flippers[index]?.down"
          :aria-label="side === -1 ? 'Left flipper' : 'Right flipper'"
          @pointerdown.prevent="pressPointer($event, side)" @lostpointercapture="setFlipper(side, String($event.pointerId), false)"
          @keydown.space.enter.prevent="setFlipper(side, $event.code, true)"
          @keyup.space.enter.prevent="setFlipper(side, $event.code, false)"
          @blur="setFlipper(side, 'Space', false); setFlipper(side, 'Enter', false)"
        >
          <kbd>{{ side === -1 ? 'A' : 'D' }}</kbd> {{ side === -1 ? 'Left flipper' : 'Right flipper' }}
        </button>
      </div>
    </section>
  </main>
</template>
