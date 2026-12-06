import { expect, it } from 'vitest'
import { createMatch } from '~/game/match'
import { createReturnGuideFeed } from '../fixtures/flipper-feed'
import bank from '../fixtures/flipper-bank.csv?raw'
import early from '../fixtures/flipper-early.csv?raw'
import late from '../fixtures/flipper-late.csv?raw'
import middle from '../fixtures/flipper-middle.csv?raw'

// Captured before adding fortress models, with the late shot re-recorded from
// the unrendered Match after correcting the rising flipper’s contact.
// Wave 1 uses a fixed roster and consumes no random rolls. Both sides produced
// exact mirror traces, so the recordings use the left flipper's coordinates.
const shots = [
  { shot: 'early', pressTick: 218, trace: early },
  { shot: 'middle', pressTick: 241, trace: middle },
  { shot: 'late', pressTick: 267, trace: late },
  { shot: 'bank', pressTick: 0, trace: bank },
]

for (const side of [-1, 1] as const) {
  it.each(shots)(`replays the recorded $shot shot on side ${side} at every physics tick`, ({ shot, pressTick, trace }) => {
    const bankShot = shot === 'bank'
    const match = bankShot
      ? createMatch()
      : createReturnGuideFeed(side)
    if (bankShot) match.flip(side, true)
    const releaseTick = bankShot ? 280 : pressTick + 12
    const frames = trace.trim().split('\n').slice(1)
    for (const [tick, frame] of frames.entries()) {
      const ball = match.balls[0]!
      const trajectory = [-side * ball.x, ball.z, -side * ball.vx, ball.vz].map(value => value.toFixed(6))
      const impacts = match.bumpers.reduce((count, bumper) => count + bumper.impacts, 0)
      expect([tick, ...trajectory, impacts].join(','), `tick ${tick}`).toBe(frame)
      if (!bankShot && tick === pressTick) match.flip(side, true)
      if (tick === releaseTick) match.flip(side, false)
      match.advance()
    }
  })
}
