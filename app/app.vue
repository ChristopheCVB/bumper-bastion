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
  <main class="grid min-h-dvh place-items-center">
    <section
      class="@container relative aspect-video w-full max-w-[177.7778dvh] overflow-hidden bg-table inset-ring inset-ring-table-edge
             max-sm:portrait:grid max-sm:portrait:aspect-auto max-sm:portrait:h-dvh max-sm:portrait:grid-cols-1
             max-sm:portrait:grid-rows-[auto_auto_minmax(0,1fr)_auto_auto] max-sm:portrait:gap-2 max-sm:portrait:py-3"
      aria-label="Aligned pinball table"
    >
      <div
        class="relative aspect-video w-full max-sm:portrait:row-start-3 max-sm:portrait:aspect-auto max-sm:portrait:h-full
               max-sm:portrait:max-h-[170cqw] max-sm:portrait:self-center max-sm:portrait:overflow-hidden"
      >
        <TresCanvas :camera="camera" clear-color="#111b19" :dpr="[1, 1.5]">
          <BastionPlayfield :game="game" :frame="frame" />
        </TresCanvas>
      </div>
      <header
        class="absolute top-[9%] left-table-gutter w-[23%]
               max-sm:portrait:static max-sm:portrait:row-start-1 max-sm:portrait:mx-table-gutter max-sm:portrait:w-auto"
      >
        <h1
          class="font-display text-[clamp(1.3rem,5cqw,5.25rem)] leading-[0.88] font-extrabold tracking-[-0.055em]
                 text-table-ink uppercase max-sm:portrait:text-[1.8rem]"
        >
          Bumper Bastion
        </h1>
      </header>
      <dl
        class="absolute top-[12%] right-table-gutter grid w-[16%] gap-[1.4cqw] text-right tabular-nums
               max-sm:portrait:static max-sm:portrait:row-start-2 max-sm:portrait:mx-table-gutter max-sm:portrait:min-h-23 max-sm:portrait:w-auto
               max-sm:portrait:grid-cols-[repeat(3,1fr)] max-sm:portrait:grid-rows-[repeat(2,1fr)] max-sm:portrait:gap-[0.4rem] max-sm:portrait:text-left"
      >
        <HudStat aria-label="Bastion Gate HP" label="Gate HP">{{ game.gateHp }} / {{ gateMaxHp }}</HudStat>
        <template v-if="game.boss">
          <HudStat aria-label="Siege Boss HP" :label="`Wave ${game.waveNumber} · Siege Boss HP`">{{ game.boss.hp }} / {{ bossMaxHp }}</HudStat>
          <HudStat v-if="game.boss.hp" label="Approach to Gate">{{ Math.floor(game.boss.approach * 100) }}%</HudStat>
          <HudStat label="Escorts on table">{{ game.wave.active.length }}</HudStat>
        </template>
        <HudStat v-else aria-label="Wave progress" :label="`Wave ${game.waveNumber} · Enemies resolved`">{{ game.wave.resolved }} / {{ game.wave.total }}</HudStat>
        <HudStat label="Multiball meter">{{ game.meter }} / {{ game.capacity }}</HudStat>
        <HudStat v-if="threatened.length" label="Web incoming">{{ threatened.join(' · ') }}</HudStat>
        <HudStat v-if="jammed.length" label="Jammed Cannon">{{ jammed.join(' · ') }}</HudStat>
      </dl>
      <div
        class="absolute bottom-[22%] left-table-gutter w-[22%]
               max-sm:portrait:static max-sm:portrait:row-start-4 max-sm:portrait:mx-table-gutter max-sm:portrait:min-h-19 max-sm:portrait:w-auto"
      >
        <output class="block text-[clamp(0.7rem,1.45cqw,1.5rem)] font-[650] text-table-status max-sm:portrait:text-[0.95rem]">
          <template v-if="game.phase === 'relaunch'">Relaunch · {{ game.relaunchSide === -1 ? 'Left' : 'Right' }} · {{ Math.ceil(game.relaunchSeconds) }}s</template>
          <template v-else-if="game.phase === 'live' && game.armed">Multiball ready · Hit any Bumper</template>
          <template v-else-if="game.phase === 'live' && game.multiballSeconds > 0">
            Multiball · {{ Math.ceil(game.multiballSeconds) }}s · {{ game.balls.length }} {{ game.balls.length === 1 ? 'ball' : 'balls' }}
          </template>
          <template v-else-if="game.phase === 'live' && game.balls.length > 1">Timer ended · {{ game.balls.length }} balls in play</template>
          <template v-else>{{ game.status }}</template>
        </output>
        <div class="text-[clamp(0.6rem,1.1cqw,1.1rem)] leading-[1.45] text-table-muted *:mt-[0.6em] max-sm:portrait:text-[0.8rem]">
          <p v-if="game.boss?.hp === 0 && game.wave.active.length && (game.phase === 'live' || game.phase === 'relaunch')">Siege Boss defeated. Clear the remaining escorts.</p>
          <p v-if="game.phase === 'relaunch'">Press either flipper to choose the launch side.</p>
          <p v-else-if="game.phase === 'live' && game.wave.active.some(enemy => enemy.armored)">Bank behind the blue plate to break the Shieldbearer’s armor.</p>
          <p v-else-if="game.phase === 'live' || game.phase === 'ready'">Tap as the ball arrives. Hold early to aim, then release to shoot.</p>
        </div>
      </div>
      <div
        class="pointer-events-none absolute inset-x-table-gutter bottom-[7%] flex justify-between
               max-sm:portrait:static max-sm:portrait:row-start-5 max-sm:portrait:mx-table-gutter"
      >
        <button
          v-for="(side, index) in sides" :key="side" type="button" :aria-pressed="game.flippers[index]?.down"
          class="group pointer-events-auto flex cursor-pointer touch-none items-center gap-[0.65em] text-[clamp(0.65rem,1.05cqw,1rem)]
                 font-semibold text-control-label select-none max-sm:portrait:min-h-[44px] max-sm:portrait:text-[0.8rem]"
          :aria-label="side === -1 ? 'Left flipper' : 'Right flipper'"
          @pointerdown.prevent="pressPointer($event, side)" @lostpointercapture="setFlipper(side, String($event.pointerId), false)"
          @keydown.space.enter.prevent="setFlipper(side, $event.code, true)"
          @keyup.space.enter.prevent="setFlipper(side, $event.code, false)"
          @blur="setFlipper(side, 'Space', false); setFlipper(side, 'Enter', false)"
        >
          <kbd
            class="grid aspect-square min-w-[2.6em] place-items-center rounded-[0.25em] border border-b-3
                   group-aria-pressed:border-b group-aria-pressed:bg-key-pressed"
            :class="side === -1 ? 'border-key-left-edge bg-key-left text-key-left-ink' : 'border-key-right-edge bg-key-right text-key-right-ink'"
          >{{ side === -1 ? 'A' : 'D' }}</kbd> {{ side === -1 ? 'Left flipper' : 'Right flipper' }}
        </button>
      </div>
    </section>
  </main>
</template>
