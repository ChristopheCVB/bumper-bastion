import { Group, InstancedMesh, Matrix4, Mesh, Object3D, Vector3 } from 'three'
import { lowerRails, railRadius, table } from '~/game/match'
import { loadFortressModel, type FortressModel } from './models'

// Each placement fits the source's XZ center and lowest Y to the mount.
function placement(model: FortressModel, x: number, y: number, z: number, width: number, height: number, depth: number, yaw = 0) {
  const mount = new Object3D()
  mount.position.set(x, y, z)
  mount.rotation.y = yaw
  mount.scale.set(width / model.size.x, model.size.y ? height / model.size.y : 1, depth / model.size.z)
  mount.updateMatrix()
  const center = model.bounds.getCenter(new Vector3())
  return mount.matrix.multiply(new Matrix4().makeTranslation(-center.x, -model.bounds.min.y, -center.z))
}

function instances(group: Group, model: FortressModel, placements: Matrix4[]) {
  model.scene.traverse((part) => {
    if (!(part instanceof Mesh)) return
    const batch = new InstancedMesh(part.geometry, part.material, placements.length)
    for (const [index, transform] of placements.entries()) {
      batch.setMatrixAt(index, new Matrix4().multiplyMatrices(transform, part.matrixWorld))
    }
    group.add(batch)
  })
}

export async function buildFortressTable() {
  const [tile, wall, post, paddle, gate] = await Promise.all([
    loadFortressModel('paving'), loadFortressModel('parapet'), loadFortressModel('watchpost'),
    loadFortressModel('paddle'), loadFortressModel('portcullis'),
  ])
  const frame = new Group()
  const tiles = []
  const width = 7.54 / 4
  const depth = 15.55 / 8
  for (let column = 0; column < 4; column++) {
    for (let row = 0; row < 8; row++) {
      tiles.push(placement(tile, (column - 1.5) * width, 0.025, (row - 3.5) * depth - 0.08, width, 0, depth))
    }
  }
  instances(frame, tile, tiles)

  const walls: Matrix4[] = []
  function parapet(x1: number, z1: number, x2: number, z2: number, height: number) {
    const dx = x2 - x1
    const dz = z2 - z1
    const length = Math.hypot(dx, dz)
    const count = Math.ceil(length / 1.65)
    const yaw = -Math.atan2(dz, dx)
    for (let section = 0; section < count; section++) {
      const t = (section + 0.5) / count
      walls.push(placement(wall, x1 + t * dx, 0.025, z1 + t * dz, length / count, height, railRadius * 2, yaw))
    }
  }
  const edge = table.halfWidth + railRadius
  const back = table.top - railRadius
  parapet(-edge, back, edge, back, 0.42)
  const posts = []
  for (const rail of lowerRails) {
    // At the outer corner the inner face of the straight wall meets the bank.
    if (Math.abs(rail.x) === table.halfWidth) {
      const side = Math.sign(rail.x)
      parapet(side * edge, back, side * edge, rail.z, 0.42)
      const outside = side * (table.halfWidth + 0.27)
      for (const z of [back, rail.z]) posts.push(placement(post, outside, 0.025, z, 0.54, 0.64, 0.54))
    }
    parapet(rail.x, rail.z, rail.endX, rail.endZ, 0.24)
  }
  instances(frame, wall, walls)
  instances(frame, post, posts)

  const doorway = gate.scene.clone()
  doorway.applyMatrix4(placement(gate, 0, 0, 0, 2.15, 1.50, 0.34))
  const gateMount = new Group()
  gateMount.position.set(0, -0.015, 8.44)
  gateMount.rotation.x = -0.26
  gateMount.add(doorway)
  frame.add(gateMount)
  return {
    frame,
    paddles: [paddle.scene.clone(), paddle.scene.clone()] as const,
    dispose() {
      // Only the instance buffers belong to this table. Keep the cached GLB resources.
      frame.traverse((part) => { if (part instanceof InstancedMesh) part.dispose() })
    },
  }
}
