import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'
import App from '~/app.vue'

it('points out the bank route while the Shieldbearer has its blue plate', async () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  let frame: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback
    return 1
  })
  const page = await mountSuspended(App, {
    props: { matchSetup: {
      balls: [{ x: 0, z: -0.65, vx: 0, vz: 6 }],
      arrivals: [{ x: 0, z: 0, role: 'Shieldbearer' }],
    } },
    global: { stubs: { TresCanvas: true } },
  })
  try {
    const now = performance.now()
    frame!(now + 5)
    await page.vm.$nextTick()
    expect(page.text()).toContain('Bank behind the blue plate')
    frame!(now + 60)
    await page.vm.$nextTick()
    expect(page.text()).not.toContain('Bank behind the blue plate')
    expect(page.get('output').text()).toBe('Rear hit broke armor')
  } finally {
    page.unmount()
    clock.mockRestore()
    vi.unstubAllGlobals()
  }
})
