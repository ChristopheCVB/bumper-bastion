import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it, vi } from 'vitest'
import App from '~/app.vue'

// A recorded flipper-only win. Both buttons start held. Each tick below
// releases and represses that button before its next simulation step.
const leftTaps = [
  172, 2940, 3516, 4708, 6756, 7468, 8900, 9604, 10852, 11092, 11332, 11496,
  12012, 12276, 13568, 13740, 14508, 14748, 15324, 15444, 15836, 16184, 18632, 20212,
  20376, 20916, 21444, 21684, 22384, 22500, 23328, 23584, 24116, 24184, 24704, 25080,
  25320, 26184, 27816, 27932, 28572, 29204, 29748, 29892, 30500, 31240, 31356, 32352,
  32868, 33392, 36144, 37300,
]
const rightTaps = [
  2052, 5596, 7300, 7376, 7544, 7764, 8844, 9512, 9756, 10252, 10456, 11376,
  12072, 12796, 13060, 14188, 16804, 17100, 19176, 19264, 19420, 19644, 20176, 21364,
  22672, 24796, 25500, 26116, 26632, 27032, 27148, 28368, 29124, 30476, 31216, 33864,
  34528, 34984, 35776, 36504,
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
    const intermissions = [7468, 13740, 20376, 26184, 31240]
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
    await advance(37391)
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
