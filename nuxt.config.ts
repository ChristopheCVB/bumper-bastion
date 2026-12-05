import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-05',
  future: {
    compatibilityVersion: 5,
  },
  modules: ['@nuxt/eslint', '@nuxt/fonts', '@tresjs/nuxt'],
  css: ['~/assets/css/main.css'],
  vite: {
    plugins: [tailwindcss()],
  },
  fonts: {
    defaults: { weights: [400, 500, 600, 700] },
  },
})
