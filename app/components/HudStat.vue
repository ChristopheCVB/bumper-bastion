<script setup lang="ts">
defineProps<{ label: string }>()
</script>

<template>
  <div :aria-label="label">
    <dt class="text-[clamp(0.55rem,0.95cqw,1rem)] tracking-widest text-table-muted uppercase max-sm:portrait:text-[0.625rem]/[1.3]">
      {{ label }}
    </dt>
    <dd class="text-[clamp(0.8rem,1.85cqw,2rem)] font-[650] text-table-ink max-sm:portrait:text-[0.95rem]/[1.4]">
      <slot />
    </dd>
  </div>
</template>
