import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import App from '~/app.vue'

it('shows Carpark on the starter page', async () => {
  const page = await mountSuspended(App)

  expect(page.get('h1').text()).toBe('Carpark')
})
