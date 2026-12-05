import { globalIgnores } from 'eslint/config'
import betterTailwindcss from 'eslint-plugin-better-tailwindcss'

import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({
  plugins: {
    'better-tailwindcss': betterTailwindcss,
  },
  settings: {
    'better-tailwindcss': {
      entryPoint: 'app/assets/css/main.css',
    },
  },
  rules: {
    'better-tailwindcss/enforce-consistent-class-order': 'error',
  },
}).append(globalIgnores(['.agents/skills/webgpu-threejs-tsl/{examples,templates}/**/*.js']))
