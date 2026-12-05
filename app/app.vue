<script setup lang="ts">
const variants = ['3', '6', '9', '12', '15'] as const

const route = useRoute()
const variant = computed(() => variants.find(v => v === route.query.variant) ?? '3')
const attempt = ref(0)
const reports = reactive<Record<string, string>>({})
const run = computed(() => variant.value + ' hits per tier, attempt ' + (attempt.value + 1))
function cycle(direction: number) {
  const index = (variants.indexOf(variant.value) + direction + variants.length) % variants.length
  attempt.value++
  return navigateTo({ query: { ...route.query, variant: variants[index] } }, { replace: true })
}
function arrow(event: KeyboardEvent) {
  if (event.repeat || (event.target instanceof HTMLElement && (event.target.isContentEditable || event.target.matches('input, textarea, select')))) return
  if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
    event.preventDefault()
    cycle(event.key === 'ArrowLeft' ? -1 : 1)
  }
}
onMounted(() => window.addEventListener('keydown', arrow))
onBeforeUnmount(() => window.removeEventListener('keydown', arrow))
</script>

<template>
  <UpgradePrototypeTable :key="run" :hits-per-tier="Number(variant)" @report="reports[run] = $event" />
  <aside class="prototype-switcher" aria-label="Bumper upgrade playtest">
    <button aria-label="Previous variant" @click="cycle(-1)">←</button>
    <div><strong>{{ variant }} hits per tier · Frequent trios</strong><br>
      <small>A / D to play · ← / → change pace</small>
    </div>
    <button aria-label="Next variant" @click="cycle(1)">→</button>
    <button @click="attempt++">Replay</button>
    <details><summary>Run log</summary><div class="history">
      <p v-if="!Object.keys(reports).length">Bumper upgrade times and wave results appear here as you play.</p>
      <p v-for="(summary, label) in reports" :key="label"><strong>{{ label }}</strong><br>{{ summary }}</p>
    </div></details>
  </aside>
</template>

<style>
.prototype-switcher { position: fixed; bottom: .4rem; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: .6rem; padding: .3rem .6rem; border: 1px solid #718a7e; border-radius: .6rem; background: #10251f; color: #eff2e3; text-align: center; font: 14px/1.2 system-ui; }
.prototype-switcher button, .wave-readout button { cursor: pointer; padding: .3rem; text-decoration: underline; }
.wave-readout button { color: #9ce3ce; }
.timings, .wave-readout select { font-size: clamp(.65rem, 1.15cqw, 1.25rem); }
.wave-readout select { color-scheme: dark; }
.prototype-switcher details { position: relative; }
.prototype-switcher summary { white-space: nowrap; cursor: pointer; }
.history { position: absolute; bottom: 1.7rem; right: 0; width: min(22rem, 75vw); max-height: 45vh; overflow: auto; padding: .6rem; background: #10251f; text-align: left; }
.history p + p { margin-top: .5rem; }
</style>
