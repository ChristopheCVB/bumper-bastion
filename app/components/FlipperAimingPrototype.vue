<script setup lang="ts">
// Throwaway playtest for aiming bank shots with two flippers.
import { OrthographicCamera, PerspectiveCamera } from 'three'
import { makeShotTable, stepSeconds, type Release, type Side } from './flipper-aiming-physics'

type View = 'perspective' | 'orthographic' | 'overhead'

const releases: { value: Release, label: string }[] = [
  { value: 'sweep', label: 'Sweeping' },
  { value: 'fixed', label: 'Fixed' },
]
const views: { value: View, label: string }[] = [
  { value: 'perspective', label: 'Perspective' },
  { value: 'orthographic', label: 'Angled ortho' },
  { value: 'overhead', label: 'Overhead' },
]

const route = useRoute()
const router = useRouter()
const release = computed<Release>(() => route.query.release === 'fixed' ? 'fixed' : 'sweep')
const view = computed<View>(() => {
  if (route.query.view === 'orthographic' || route.query.view === 'overhead') return route.query.view
  return 'perspective'
})
const game = shallowRef(makeShotTable())
const frame = ref(0)
const aspect = ref(1.7)
const stage = useTemplateRef<HTMLElement>('stage')
const camera = computed(() => {
  const ratio = aspect.value
  const height = Math.max(view.value === 'overhead' ? 18 : 15.8, 9.2 / ratio)
  if (view.value === 'overhead') {
    const overhead = new OrthographicCamera(-height * ratio / 2, height * ratio / 2, height / 2, -height / 2, 0.1, 100)
    overhead.up.set(0, 0, -1)
    overhead.position.set(0, 24, 0)
    overhead.lookAt(0, 0, 0)
    return overhead
  }

  const fieldOfView = Math.max(38, 2 * Math.atan(4.6 / (20 * ratio)) * 180 / Math.PI)
  const angled = view.value === 'perspective'
    ? new PerspectiveCamera(fieldOfView, ratio, 0.1, 100)
    : new OrthographicCamera(-height * ratio / 2, height * ratio / 2, height / 2, -height / 2, 0.1, 100)
  angled.position.set(0, 20, 13)
  angled.lookAt(0, 0, 0)
  return angled
})

useSeoMeta({
  title: 'Flipper aiming | Bumper Bastion prototype',
  robots: 'noindex',
})
const keys: Record<string, Side> = { KeyA: -1, KeyD: 1, ArrowLeft: -1, ArrowRight: 1 }
const held = new Set<string>()

function selectRelease(value: Release) {
  void router.replace({ query: { ...route.query, release: value } })
}
function selectView(value: View) {
  void router.replace({ query: { ...route.query, view: value } })
}
function setFlipper(side: Side, down: boolean) {
  game.value.flip(side, down, release.value)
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
  window.removeEventListener('keydown', keyDown)
  window.removeEventListener('keyup', keyUp)
  window.removeEventListener('blur', resetKeys)
})

function resetTable() {
  held.clear()
  game.value = makeShotTable()
  frame.value++
}
</script>

<template>
  <main class="bench">
    <header class="bench-header">
      <div>
        <p class="eyebrow">Bumper Bastion / Prototype</p>
        <h1>Flipper aiming</h1>
      </div>
      <button class="return-button" type="button" @click="resetTable">Reset table</button>
    </header>

    <div class="bench-grid">
      <section ref="stage" class="stage" aria-label="3D pinball table">
        <TresCanvas :key="view" :camera="camera" clear-color="#111a17">
          <FlipperAimingScene :game="game" :release="release" :frame="frame" />
        </TresCanvas>
        <div class="stage-status" :data-frame="frame">
          <span class="signal" />
          <span>{{ game.waiting ? 'Press either flipper to feed' : game.shot }}</span>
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
          <h2>Try a bank shot</h2>
          <p>Press <strong>A</strong> or <strong>D</strong> to feed that side. Tap as the ball arrives for a fast shot, or hold early to cradle it. Release when the dotted line points where you want to shoot.</p>
        </section>

        <section>
          <h2>Cradle release</h2>
          <div class="choices" aria-label="Cradle release">
            <button v-for="option in releases" :key="option.value" type="button" :aria-pressed="release === option.value" @click="selectRelease(option.value)">{{ option.label }}</button>
          </div>
          <p>{{ release === 'sweep' ? 'The aim sweeps while you hold. Time your release to choose a lane.' : 'Each flipper releases at the same angle every time.' }}</p>
        </section>

        <section>
          <h2>Camera</h2>
          <div class="choices" aria-label="Camera">
            <button v-for="option in views" :key="option.value" type="button" :aria-pressed="view === option.value" @click="selectView(option.value)">{{ option.label }}</button>
          </div>
        </section>

        <section :data-frame="frame">
          <h2>Shot results</h2>
          <dl>
            <div><dt>Tap shots</dt><dd data-stat="taps">{{ game.taps }}</dd></div>
            <div><dt>Cradle releases</dt><dd data-stat="releases">{{ game.releases }}</dd></div>
            <div><dt>Enemies hit</dt><dd>{{ game.crushes }}</dd></div>
            <div v-for="bumper in game.bumpers" :key="bumper.name">
              <dt><span class="target-dot" :style="{ backgroundColor: bumper.color }" />{{ bumper.name }}</dt><dd>{{ bumper.hits }}</dd>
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
.bench-grid { display: grid; grid-template-columns: minmax(0, 1fr) 280px; gap: 16px; }
.stage { position: relative; overflow: hidden; min-height: max(540px, 72vh); border: 1px solid #2e463e; border-radius: 12px; background: #111a17; }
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
</style>
