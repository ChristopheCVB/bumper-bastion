import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'
import App from '~/app.vue'

it('keeps the next-wave prompt on the apron until the player makes a fresh flipper press', async () => {
  let nextFrame: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback
    return 1
  })
  const page = await mountSuspended(App, {
    props: { matchSetup: { waves: [[{ x: 2, z: 6.9 }], [{ x: 0, z: -6 }]] } },
    global: { stubs: { TresCanvas: true } },
  })
  try {
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA' }))
    const now = performance.now()
    nextFrame!(now + 50)
    await page.vm.$nextTick()
    const apron = page.get('output')
    expect(apron.text()).toMatch(/Press A or D for Wave 2/)
    expect(page.text()).not.toContain('Hold early to aim')
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyA', repeat: true }))
    nextFrame!(now + 100)
    await page.vm.$nextTick()
    expect(apron.text()).toMatch(/Press A or D for Wave 2/)
    window.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyD' }))
    await page.vm.$nextTick()
    expect(apron.text()).toBe('Wave 2')
  } finally {
    page.unmount()
    vi.unstubAllGlobals()
  }
})
