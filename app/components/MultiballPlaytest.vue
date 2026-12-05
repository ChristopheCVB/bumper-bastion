<script setup lang="ts">
// Throwaway playtest for charging, activating, and ending multiball.
import { PerspectiveCamera } from 'three'
import { gateMaxHp, makeShotTable, stepSeconds, type ActivePickups, type ChargeTarget, type Side } from './multiball-playtest-physics'

const route = useRoute()
const router = useRouter()
const chargeTarget = computed<ChargeTarget>(() => route.query.charge === '3' ? 3 : 5)
const activePickups = computed<ActivePickups>(() => route.query.pickups === 'leave' ? 'leave' : 'bank')
const cameraNudge = ref(true)
const game = shallowRef(makeShotTable(chargeTarget.value, activePickups.value))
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

useSeoMeta({ title: 'Multiball playtest | Bumper Bastion', robots: 'noindex' })

let audio: AudioContext | undefined
function enableSound() {
  audio ??= new AudioContext()
  if (audio.state === 'suspended') void audio.resume()
}
function playSounds() {
  for (const frequency of game.value.sounds.splice(0)) {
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

function practiceActivation() {
  enableSound()
  resetTable()
  game.value.prepareActivationPractice()
}
function selectCharge(value: ChargeTarget) {
  void router.replace({ query: { ...route.query, charge: String(value) } })
}
function selectPickups(value: ActivePickups) {
  void router.replace({ query: { ...route.query, pickups: value } })
}
const keys: Record<string, Side> = { KeyA: -1, KeyD: 1, ArrowLeft: -1, ArrowRight: 1 }
const held = new Set<string>()

function setFlipper(side: Side, down: boolean) {
  if (down) enableSound()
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
      game.value.advance()
      accumulator -= stepSeconds
    }
    playSounds()
    const shake = cameraNudge.value ? game.value.shake : 0
    camera.value.position.x = Math.sin(now / 11) * shake * 0.26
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
  held.clear()
  game.value = makeShotTable(chargeTarget.value, activePickups.value)
  frame.value++
}
watch([chargeTarget, activePickups], resetTable)
</script>

<template>
  <main class="bench">
    <header class="bench-header">
      <div>
        <p class="eyebrow">Bumper Bastion / Prototype</p>
        <h1>Scrap &amp; multiball</h1>
      </div>
      <button class="return-button" type="button" @click="resetTable">Restart wave</button>
    </header>

    <div class="bench-grid">
      <section ref="stage" class="stage" aria-label="3D pinball table" :data-phase="game.phase">
        <TresCanvas :camera="camera" clear-color="#111a17">
          <MultiballPlaytestScene :game="game" :frame="frame" />
        </TresCanvas>
        <div class="stage-status" :class="{ 'is-armed': game.armed }" :data-frame="frame">
          <span class="signal" :class="{ alarm: game.gateFlash > 0 }" />
          <span v-if="game.phase === 'relaunch'">Relaunch in {{ Math.ceil(game.relaunch) }} · {{ game.nextSide === -1 ? 'Left' : 'Right' }}</span>
          <span v-else-if="game.phase === 'lost' || game.phase === 'clear'">{{ game.status }}</span>
          <span v-else-if="game.multiball > 0" data-multiball>Multiball · {{ Math.ceil(game.multiball) }}s · {{ game.balls.length }} {{ game.balls.length === 1 ? 'ball' : 'balls' }}</span>
          <span v-else-if="game.settling" data-settling>Timer ended · {{ game.balls.length }} balls still in play</span>
          <span v-else-if="game.armed" data-armed>Multiball ready · Hit any bumper</span>
          <span v-else-if="game.lastBallCue > 0">Back to one ball</span>
          <span v-else-if="game.collectedFlash > 0">Scrap collected</span>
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
          <h2>Fill the apron lights</h2>
          <p>Press <strong>A</strong> or <strong>D</strong> to launch. Knock over a red enemy, then roll the ball near the gold shard it drops. When the bumpers light up, hit any one to release two extra balls.</p>
          <button type="button" class="replay-button" @click="practiceActivation">Try an activation</button>
          <p>This starts a practice wave with the meter one shard short. Watch the ball pick up the last shard and hit the Crown.</p>
        </section>

        <section>
          <h2>Shards to fill the meter</h2>
          <div class="choices" aria-label="Shards to fill the meter">
            <button v-for="target in ([3, 5] as const)" :key="target" type="button" :aria-pressed="chargeTarget === target" @click="selectCharge(target)">{{ target }} shards</button>
          </div>
        </section>

        <section>
          <h2>Scrap during multiball</h2>
          <div class="choices" aria-label="Scrap during multiball">
            <button type="button" :aria-pressed="activePickups === 'bank'" @click="selectPickups('bank')">Bank it</button>
            <button type="button" :aria-pressed="activePickups === 'leave'" @click="selectPickups('leave')">Leave it</button>
          </div>
          <p>{{ activePickups === 'bank' ? 'Balls can collect shards for the next meter.' : 'Shards stay on the table until multiball ends.' }}</p>
        </section>

        <section>
          <h2>Activation cue</h2>
          <div class="choices">
            <button type="button" :aria-pressed="cameraNudge" @click="cameraNudge = !cameraNudge">Camera nudge</button>
          </div>
        </section>

        <section :data-frame="frame">
          <h2>Wave 1</h2>
          <dl>
            <div><dt>Gate HP</dt><dd data-stat="gate">{{ game.gateHp }} / {{ gateMaxHp }}</dd></div>
            <div><dt>Scrap meter</dt><dd data-stat="scrap">{{ game.scrap }} / {{ chargeTarget }}</dd></div>
            <div><dt>Shards collected</dt><dd>{{ game.pickups }}</dd></div>
            <div><dt>Multiball starts</dt><dd data-stat="activations">{{ game.activations }}</dd></div>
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
.stage-status.is-armed { color: #b8ffde; border-color: #69c6a9; }
.target-dot { background: #965941; }
.target-dot.armed { background: #ffc474; }
.settings .combo { color: #ffda8b; }
</style>
