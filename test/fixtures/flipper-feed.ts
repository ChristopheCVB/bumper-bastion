import { createMatch, type Side } from '~/game/match'

export function createReturnGuideFeed(side: Side) {
  return createMatch({ balls: [{ x: side * 3.15, z: 5.165865, vx: -side * 0.36, vz: 0.191415 }] })
}
