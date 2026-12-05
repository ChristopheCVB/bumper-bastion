<script setup lang="ts">
const route = useRoute()
</script>

<template>
  <UApp>
    <CombinedPlaytest v-if="route.query.prototype === 'combined'" />
    <UContainer v-else as="main" class="py-12">
      <h1 class="text-3xl font-semibold">Bumper Bastion</h1>
    </UContainer>
  </UApp>
</template>
