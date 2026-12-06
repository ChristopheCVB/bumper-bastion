import { fileURLToPath } from 'node:url'

export default {
  publicDir: fileURLToPath(new URL('../../../public', import.meta.url)),
  cacheDir: fileURLToPath(new URL('../../../.nuxt/model-gallery-cache', import.meta.url)),
}
