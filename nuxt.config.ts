export default defineNuxtConfig({
  compatibilityDate: '2026-12-05',
  future: {
    compatibilityVersion: 5,
  },
  modules: ['@nuxt/eslint', '@nuxt/ui', '@tresjs/nuxt'],
  css: ['~/assets/css/main.css'],
})
