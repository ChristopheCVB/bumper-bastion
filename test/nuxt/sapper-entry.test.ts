import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'
import App from '~/app.vue'

it('shows which Cannon is threatened, jammed, then restored while the wave continues', async () => {
  let nextFrame: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    nextFrame = callback
    return 1
  })
  const page = await mountSuspended(App, {
    props: { matchSetup: {
      balls: [{ x: -2.35, z: 2, vx: 0, vz: -12 }],
      arrivals: [
        { x: -2.35, z: -4.4, role: 'Web-Sapper', target: 'West' },
        { x: 2, z: 2 },
      ],
    } },
    global: { stubs: { TresCanvas: true } },
  })
  try {
    let now = performance.now()
    const frame = async () => {
      now += 50
      nextFrame!(now)
      await page.vm.$nextTick()
    }
    await frame()
    expect(page.get('[aria-label="Web incoming"]').text()).toContain('West')
    for (let i = 0; i < 3; i++) await frame()
    expect(page.get('[aria-label="Jammed Cannon"]').text()).toContain('West')
    expect(page.find('[aria-label="Web incoming"]').exists()).toBe(false)
    for (let i = 0; i < 6; i++) await frame()
    expect(page.find('[aria-label="Jammed Cannon"]').exists()).toBe(false)
    expect(page.get('output').text()).toMatch(/West Cannon restored/)
  } finally {
    page.unmount()
    vi.unstubAllGlobals()
  }
})
