import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'
import App from '~/app.vue'

// A recorded flipper-only win. Both buttons start held. Each tick below
// releases and represses that button before its next simulation step.
const leftTaps = [
  360, 4894, 5664, 6943, 9224, 9749, 9891, 11775, 14289, 14933, 15622, 18415,
  18424, 18990, 22731, 25354,
]
const rightTaps = [
  2530, 4696, 5596, 6251, 9400, 10233, 10835, 11247, 11804, 14343, 15835, 16399,
  17646, 18130, 19594, 20575, 23037,
]

it('plays all six Aligned waves from the keyboard and clears the last escorts for Victory', async () => {
  const clock = vi.spyOn(performance, 'now').mockReturnValue(1000)
  let frame: FrameRequestCallback
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frame = callback
    return 1
  })
  const page = await mountSuspended(App, { global: { stubs: { TresCanvas: true } } })
  try {
    let tick = 0
    const advance = async (target: number) => {
      while (tick < target) {
        tick = Math.min(tick + 12, target)
        frame!(1000 + tick * 1000 / 240 + 0.001)
      }
      await page.vm.$nextTick()
    }
    const key = (code: string, down: boolean) => {
      window.dispatchEvent(new KeyboardEvent(down ? 'keydown' : 'keyup', { code }))
    }
    const edges = [
      ...leftTaps.map(tick => ({ tick, code: 'KeyA' })),
      ...rightTaps.map(tick => ({ tick, code: 'KeyD' })),
    ].sort((a, b) => a.tick - b.tick)
    const intermissions = [4894, 9891, 14289, 18424, 22731]
    const rosters = [24, 28, 28, 29, 30]
    // Consecutive independent lane rolls from this playthrough.
    const laneRolls = [0.2, 0.1, 0.9, 0.8, 0.7, 0.2, 0.4, 0.9, 0.7, 0.8]
    key('KeyA', true)
    key('KeyD', true)
    for (const edge of edges) {
      await advance(edge.tick)
      const wave = intermissions.indexOf(edge.tick) + 1
      if (wave) {
        expect(page.get('output').text()).toContain('Press A or D for Wave ' + (wave + 1))
        const progress = page.get('[aria-label="Wave progress"]')
        expect(progress.get('dt').text()).toBe('Wave ' + wave + ' · Enemies resolved')
        expect(progress.get('dd').text()).toBe(rosters[wave - 1] + ' / ' + rosters[wave - 1])
      }
      key(edge.code, false)
      const random = wave ? vi.spyOn(Math, 'random').mockImplementation(() => laneRolls.shift()!) : undefined
      try {
        key(edge.code, true)
      } finally {
        random?.mockRestore()
      }
      if (wave) {
        await page.vm.$nextTick()
        expect(page.get('[aria-label="Multiball meter"] dd').text()).toBe('0 / 16')
      }
    }
    await advance(26101)
    expect(page.get('output').text()).toContain('Victory')
    expect(page.get('[aria-label="Siege Boss HP"] dd').text()).toBe('0 / 32')
    expect(page.get('[aria-label="Escorts on table"] dd').text()).toBe('0')
    expect(Number.parseInt(page.get('[aria-label="Bastion Gate HP"] dd').text())).toBeGreaterThan(0)
  } finally {
    page.unmount()
    clock.mockRestore()
    vi.unstubAllGlobals()
  }
})
