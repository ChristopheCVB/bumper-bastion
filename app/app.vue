<script setup lang="ts">
import { variants, type Variant } from '~/game/pressure-prototype'

const route = useRoute()
const variant = computed(() => variants.find(v => v === route.query.variant) ?? 'control')
const attempt = ref(0)
const results = reactive<Partial<Record<Variant, string>>>({})
const descriptions = {
  control: 'Current wave · 12 Swarmers',
  stream: 'Frequent trios · 24 Swarmers',
  groups: 'Groups of six · 24 Swarmers',
}
function cycle(direction: number) {
  const index = (variants.indexOf(variant.value) + direction + variants.length) % variants.length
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
  <PressurePrototypeTable :key="variant + attempt" :variant="variant" @result="results[variant] = $event" />
  <aside class="prototype-switcher" aria-label="Swarmer pressure playtest">
    <button aria-label="Previous variant" @click="cycle(-1)">←</button>
    <div><strong>{{ descriptions[variant] }}</strong><br>
      <small>{{ results[variant] ?? 'A / D to play · P when you first feel pressure' }}</small>
    </div>
    <button aria-label="Next variant" @click="cycle(1)">→</button>
    <button @click="attempt++">Replay</button>
  </aside>
</template>

<style>
.prototype-switcher { position: fixed; bottom: .4rem; left: 50%; transform: translateX(-50%); display: flex; align-items: center; gap: .6rem; padding: .3rem .6rem; border: 1px solid #718a7e; border-radius: .6rem; background: #10251f; color: #eff2e3; text-align: center; font: 14px/1.2 system-ui; }
.prototype-switcher button, .wave-readout button { cursor: pointer; padding: .3rem; text-decoration: underline; }
.wave-readout button { color: #9ce3ce; }
</style>
