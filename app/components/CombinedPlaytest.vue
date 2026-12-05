<script setup lang="ts">
// Throwaway playtest for clearing a lane and charging a bumper in the same shot.
import { PerspectiveCamera } from 'three'
import { gateMaxHp, makeShotTable, stepSeconds, type Feedback, type Layout, type Side } from './combined-playtest-physics'

const route = useRoute()
const router = useRouter()
const layout = computed<Layout>(() => route.query.layout === 'staggered' ? 'staggered' : 'aligned')
const feedback = computed<Feedback>(() => route.query.feedback === 'light' ? 'light' : 'full')
const layouts: { value: Layout, label: string }[] = [
  { value: 'aligned', label: 'Aligned' },
  { value: 'staggered', label: 'Staggered' },
]
const feedbackOptions: { value: Feedback, label: string }[] = [
  { value: 'full', label: 'Full' },
  { value: 'light', label: 'Light' },
]
const game = shallowRef(makeShotTable(layout.value))
const preview = shallowRef<ReturnType<typeof makeShotTable>>()
const displayedGame = computed(() => preview.value ?? game.value)
let previewUntil = 0
const frame = ref(0)
const aspect = ref(1.7)
const stage = useTemplateRef<HTMLElement>('stage')
const camera = computed(() => {
  const ratio = aspect.value
  const fieldOfView = Math.max(39, 2 * Math.atan(4.6 / (21.5 * ratio)) * 180 / Math.PI)
  const perspective = new PerspectiveCamera(fieldOfView, ratio, 0.1, 100)
  perspective.position.set(0, 22, 14.5)
  perspective.lookAt(0, 0, 0.55)
  return perspective
})

useSeoMeta({ title: 'Core-loop playtest | Bumper Bastion', robots: 'noindex' })

let audio: AudioContext | undefined
function enableSound() {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
function playSounds() {
  for (const frequency of displayedGame.value.sounds.splice(0)) {
    if (!audio || audio.state !== 'running') continue
    const time = audio.currentTime
    const oscillator = audio.createOscillator()
    const envelope = audio.createGain()
    oscillator.type = 'triangle'
    oscillator.frequency.value = frequency
    envelope.gain.setValueAtTime(0.0001, time)
    envelope.gain.exponentialRampToValueAtTime(0.07, time + 0.014)
    envelope.gain.exponentialRampToValueAtTime(0.0001, time + 0.14)
    oscillator.connect(envelope).connect(audio.destination)
    oscillator.start(time)
    oscillator.stop(time + 0.15)
  }
}

function replayTierUp() {
  enableSound()
  const demo = makeShotTable(layout.value)
  demo.prepareTierUpPreview()
  preview.value = demo
  previewUntil = performance.now() + 1550
  frame.value++
}

function selectLayout(value: Layout) {
  void router.replace({ query: { ...route.query, layout: value } })
}
function selectFeedback(value: Feedback) {
  void router.replace({ query: { ...route.query, feedback: value } })
}
const keys: Record<string, Side> = { KeyA: -1, KeyD: 1, ArrowLeft: -1, ArrowRight: 1 }
const held = new Set<string>()

function setFlipper(side: Side, down: boolean) {
  if (down) {
    enableSound()
    preview.value = undefined
  }
  game.value.flip(side, down)
  frame.value++
}
function changeKey(event: KeyboardEvent, down: boolean) {
  const side = keys[event.code]
  if (!side || event.ctrlKey || event.metaKey || event.altKey || event.target instanceof HTMLInputElement) return
  event.preventDefault()
  if (event.repeat) return
  if (down) held.add(event.code)
  else held.delete(event.code)
  setFlipper(side, [...held].some(key => keys[key] === side))
}
function resetKeys() {
  held.clear()
  setFlipper(-1, false)
  setFlipper(1, false)
}

let animation = 0
let observer: ResizeObserver | undefined
const keyDown = (event: KeyboardEvent) => changeKey(event, true)
const keyUp = (event: KeyboardEvent) => changeKey(event, false)

onMounted(() => {
  observer = new ResizeObserver(([entry]) => {
    if (entry?.contentRect.height) aspect.value = entry.contentRect.width / entry.contentRect.height
  })
  if (stage.value) observer.observe(stage.value)

  let previous = performance.now()
  let accumulator = 0
  function tick(now: number) {
    accumulator += Math.min((now - previous) / 1000, 0.05)
    previous = now
    while (accumulator >= stepSeconds) {
      displayedGame.value.advance(feedback.value)
      accumulator -= stepSeconds
    }
    playSounds()
    if (preview.value && now >= previewUntil) preview.value = undefined
    frame.value++
    animation = requestAnimationFrame(tick)
  }

  animation = requestAnimationFrame(tick)
  window.addEventListener('keydown', keyDown)
  window.addEventListener('keyup', keyUp)
  window.addEventListener('blur', resetKeys)
})

onBeforeUnmount(() => {
  cancelAnimationFrame(animation)
  observer?.disconnect()
  void audio?.close()
  window.removeEventListener('keydown', keyDown)
  window.removeEventListener('keyup', keyUp)
  window.removeEventListener('blur', resetKeys)
})


function resetTable() {
  preview.value = undefined
  held.clear()
  game.value = makeShotTable(layout.value)
  frame.value++
}
watch(layout, resetTable)
</script>

<template>
  <main class="bench">
    <header class="bench-header">
      <div>
        <p class="eyebrow">Bumper Bastion / Prototype</p>
        <h1>Crush &amp; charge</h1>
      </div>
      <button class="return-button" type="button" @click="resetTable">Restart wave</button>
    </header>

    <div class="bench-grid">
      <section ref="stage" class="stage" aria-label="3D pinball table" :data-phase="game.phase">
        <TresCanvas :camera="camera" clear-color="#111a17">
          <CombinedPlaytestScene :game="displayedGame" :feedback="feedback" :frame="frame" />
        </TresCanvas>
        <div class="stage-status" :data-frame="frame">
          <span class="signal" :class="{ alarm: game.gateFlash > 0 }" />
          <span v-if="preview">Preview · {{ preview.status }}</span>
          <span v-else-if="game.phase === 'relaunch'">Relaunch in {{ Math.ceil(game.relaunch) }} · {{ game.nextSide === -1 ? 'Left' : 'Right' }}</span>
          <span v-else>{{ game.status }}</span>
        </div>
        <div class="flippers">
          <button
            v-for="(side, index) in ([-1, 1] as const)" :key="side"
            type="button" class="flipper-key" :class="{ pressed: game.flippers[index]?.down }"
            :aria-label="side === -1 ? 'Left flipper' : 'Right flipper'"
            @pointerdown.prevent="($event.currentTarget as HTMLElement).setPointerCapture($event.pointerId); setFlipper(side, true)"
            @pointerup="setFlipper(side, false)" @lostpointercapture="setFlipper(side, false)"
            @keydown.space.prevent="setFlipper(side, true)" @keyup.space.prevent="setFlipper(side, false)"
            @keydown.enter.prevent="setFlipper(side, true)" @keyup.enter.prevent="setFlipper(side, false)"
          >
            <kbd>{{ side === -1 ? 'A' : 'D' }}</kbd>{{ side === -1 ? 'Left' : 'Right' }}
          </button>
        </div>
      </section>

      <aside class="settings" aria-label="Playtest controls">
        <section>
          <h2>One shot, two jobs</h2>
          <p>Press <strong>A</strong> or <strong>D</strong> to launch. Tap a flipper as the ball arrives or hold it to cradle, then release when the guide lines up. A combo means knocking over a red Swarmer, then hitting a round bumper before the ball returns to the flippers.</p>
        </section>

        <section>
          <h2>Bumper layout</h2>
          <div class="choices" aria-label="Bumper layout">
            <button v-for="option in layouts" :key="option.value" type="button" :aria-pressed="layout === option.value" @click="selectLayout(option.value)">{{ option.label }}</button>
          </div>
        </section>

        <section>
          <h2>Impact feedback</h2>
          <div class="choices" aria-label="Impact feedback">
            <button v-for="option in feedbackOptions" :key="option.value" type="button" :aria-pressed="feedback === option.value" @click="selectFeedback(option.value)">{{ option.label }}</button>
          </div>
          <p>{{ feedback === 'full' ? 'Watch the ring expand and listen for the chime. A tier-up briefly freezes the table.' : 'Watch the bumper flash and its charge lights change.' }}</p>
          <button type="button" class="replay-button" @click="replayTierUp">Replay a tier-up</button>
        </section>

        <section :data-frame="frame">
          <h2>Wave 1</h2>
          <dl>
            <div><dt>Gate HP</dt><dd data-stat="gate">{{ game.gateHp }} / {{ gateMaxHp }}</dd></div>
            <div><dt>Swarmers crushed</dt><dd data-stat="crushes">{{ game.crushes }}</dd></div>
            <div><dt>Turret defeats</dt><dd>{{ game.turretKills }}</dd></div>
            <div><dt>Tap shots with both</dt><dd data-stat="tap-combos">{{ game.tapCombos }} / {{ game.taps }}</dd></div>
            <div><dt>Cradle shots with both</dt><dd data-stat="cradle-combos">{{ game.cradleCombos }} / {{ game.releases }}</dd></div>
          </dl>
          <p v-if="game.lastCombo" class="combo">Last crush + charge · {{ game.lastCombo }}</p>
        </section>
        <section :data-frame="frame">
          <h2>Cannon charge</h2>
          <dl>
            <div v-for="bumper in game.bumpers" :key="bumper.name">
              <dt><span class="target-dot" :class="{ armed: bumper.tier > 0 }" />{{ bumper.name }}</dt>
              <dd>{{ bumper.tier === 3 ? 'Tier 3' : 'Tier ' + bumper.tier + ' · ' + (bumper.hits % 3) + '/3' }}</dd>
            </div>
          </dl>
        </section>
      </aside>
    </div>
  </main>
</template>

<style scoped>
.bench {
  min-height: 100dvh;
  background: #0c1311;
  color: #f0eee3;
  font-family: system-ui, sans-serif;
  padding: clamp(16px, 3vw, 42px);
}
.bench-header, .bench-grid { max-width: 1440px; margin-inline: auto; }
.bench-header { display: flex; justify-content: space-between; align-items: end; gap: 16px; margin-bottom: 20px; }
.eyebrow { color: #7bc7b6; font: 600 0.72rem ui-monospace, monospace; letter-spacing: 0.11em; text-transform: uppercase; }
h1 { margin-top: 5px; font-size: clamp(2.35rem, 5vw, 4rem); line-height: 1; letter-spacing: -0.06em; font-weight: 720; }
.bench-grid { display: grid; grid-template-columns: minmax(0, 1fr) 280px; align-items: start; gap: 16px; }
.stage { position: relative; overflow: hidden; min-height: clamp(480px, calc(100dvh - 174px), 800px); border: 1px solid #2e463e; border-radius: 12px; background: #111a17; }
.stage :deep(canvas) { display: block; }
.stage-status { display: flex; align-items: center; gap: 8px; position: absolute; top: 16px; left: 16px; padding: 8px 11px; border: 1px solid #3a554a; border-radius: 6px; background: #111c18; color: #e7f2e9; font: 500 0.75rem ui-monospace, monospace; pointer-events: none; }
.signal, .target-dot { display: inline-block; flex: none; width: 7px; height: 7px; border-radius: 50%; background: #79e7c9; }
.flippers { display: flex; justify-content: space-between; gap: 12px; position: absolute; bottom: 14px; left: 14px; right: 14px; pointer-events: none; }
.flipper-key { display: flex; align-items: center; gap: 8px; color: #dfede4; pointer-events: auto; touch-action: none; user-select: none; }
.flipper-key.pressed, .choices [aria-pressed="true"] { border-color: #6bccb3; color: #c4fff0; background: #214237; }
kbd { font: 650 0.8rem ui-monospace, monospace; border: 1px solid #546a60; border-radius: 4px; padding: 1px 5px; }
.settings { display: grid; align-content: start; border: 1px solid #2e463e; border-radius: 12px; background: #121d19; }
.settings section { padding: 17px; }
.settings section + section { border-top: 1px solid #293d35; }
h2 { font-size: 0.9rem; font-weight: 700; }
.settings p { color: #b7c8bf; font-size: 0.84rem; line-height: 1.55; margin-top: 8px; }
.settings strong { color: #effaf2; }
.replay-button { margin-top: 10px; }
.choices { display: flex; flex-wrap: wrap; gap: 5px; margin-top: 9px; }
button { border: 1px solid #3a5147; border-radius: 6px; background: #182721; font-size: 0.76rem; font-weight: 650; padding: 8px 10px; cursor: pointer; }
button:hover { border-color: #75b7a3; }
button:focus-visible { outline: 2px solid #93f4d9; outline-offset: 3px; }
dl { margin-top: 10px; color: #becfc4; font-size: 0.83rem; }
dl div { display: flex; justify-content: space-between; align-items: center; min-height: 26px; }
dt { display: flex; align-items: center; gap: 6px; }
dd { color: #f2f6ec; font: 550 0.83rem ui-monospace, monospace; }
@media (max-width: 780px) {
  .bench-grid { grid-template-columns: 1fr; }
  .stage { min-height: clamp(410px, 68vh, 640px); }
  .settings { grid-template-columns: 1fr 1fr; }
  .settings section { padding: 12px; }
  .settings section + section { border-top: 0; }
}
.alarm { background: #f27b61; }
.target-dot { background: #965941; }
.target-dot.armed { background: #ffc474; }
.settings .combo { color: #ffda8b; }
</style>
