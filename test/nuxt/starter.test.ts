import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import App from '~/app.vue'

it('opens the Aligned table with the two flipper controls', async () => {
  const page = await mountSuspended(App, { global: { stubs: { TresCanvas: true } } })
  try {
    expect(page.get('[aria-label="Bastion Gate HP"]').text()).toContain('6 / 6')
    expect(page.get('[aria-label="Wave progress"]').text()).toContain('0 / 24')
    expect(page.get('[aria-label="Multiball meter"]').text()).toContain('0 / 16')
    expect(page.get('h1').text()).toBe('Bumper Bastion')
    expect(page.find('section[aria-label="Aligned pinball table"]').exists()).toBe(true)
    expect(page.get('button[aria-label="Left flipper"]').text()).toContain('A')
    expect(page.get('button[aria-label="Right flipper"]').text()).toContain('D')
  } finally {
    page.unmount()
  }
})

it.each(['KeyA', 'KeyD'])('%s launches a ball from the normal entry', async (code) => {
  const page = await mountSuspended(App, { global: { stubs: { TresCanvas: true } } })
  try {
    window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    await page.vm.$nextTick()
    expect(page.get('output').text()).toBe('Ball incoming')
    expect(page.get('[aria-label="Wave progress"] dt').text()).toContain('Wave 1')
  } finally {
    page.unmount()
  }
})

it.each([
  ['KeyA', 'Left flipper', 'ctrlKey'],
  ['KeyD', 'Right flipper', 'altKey'],
  ['KeyA', 'Left flipper', 'metaKey'],
])('releases %s when %s is held and the keyup has %s', async (code, label, modifier) => {
  const page = await mountSuspended(App, { global: { stubs: { TresCanvas: true } } })
  try {
    const flipper = page.get('button[aria-label="' + label + '"]')
    window.dispatchEvent(new KeyboardEvent('keydown', { code }))
    await page.vm.$nextTick()
    expect(flipper.attributes('aria-pressed')).toBe('true')
    window.dispatchEvent(new KeyboardEvent('keyup', { code, [modifier]: true }))
    await page.vm.$nextTick()
    expect(flipper.attributes('aria-pressed')).toBe('false')
  } finally {
    page.unmount()
  }
})
