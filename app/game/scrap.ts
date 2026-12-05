import type { Ball } from './match'
import type { Swarmer } from './wave'

type Shard = { id: number, x: number, z: number, ball?: Ball, remaining: number }
export const meterCapacity = 16
const pullSeconds = 0.22

export function createScrap(capacity = meterCapacity) {
  const shards: Shard[] = []
  let meter = 0

  function drop({ id, x, z }: Swarmer) {
    shards.push({ id, x, z, remaining: pullSeconds })
  }

  function collect(balls: Ball[], seconds: number) {
    for (let i = shards.length - 1; i >= 0; i--) {
      const shard = shards[i]!
      if (meter === capacity) {
        shard.ball = undefined
        continue
      }
      if (!shard.ball || !balls.includes(shard.ball)) {
        shard.remaining = pullSeconds
        shard.ball = balls.find(ball => Math.hypot(ball.x - shard.x, ball.z - shard.z) <= 0.85)
      }
      if (!shard.ball) continue

      // Let the pickup visibly follow a fast shot before it reaches the ball.
      const fraction = Math.min(1, seconds / shard.remaining)
      shard.x += (shard.ball.x - shard.x) * fraction
      shard.z += (shard.ball.z - shard.z) * fraction
      shard.remaining -= seconds
      if (shard.remaining > 0) continue
      shards.splice(i, 1)
      meter++
    }
  }

  function spend() { meter = 0 }

  function reset() {
    spend()
    shards.length = 0
  }

  return { shards, drop, collect, spend, reset, get meter() { return meter } }
}
