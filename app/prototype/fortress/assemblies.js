import * as THREE from 'three'
import { tierThresholds } from '../../game/cannons.ts'
import { ballRadius, bankStartZ, createMatch, table } from '../../game/match.ts'

const layout = createMatch()
const cube = new THREE.BoxGeometry(1, 1, 1)
const ball = new THREE.SphereGeometry(ballRadius, 20, 12)
const band = new THREE.CylinderGeometry(1, 1, 1, 48)
const materials = Object.fromEntries(Object.entries({
  frame: 0x273c35, deck: 0x28594e, trim: 0xb39255, drain: 0x111b18, rubber: 0x393e3a, ball: 0xd8e3df,
}).map(([name, color]) => [name, new THREE.MeshStandardMaterial({ color, roughness: name === 'ball' ? 0.18 : 0.69, metalness: name === 'ball' ? 0.9 : 0.12 })]))

function block(parent, x, y, z, width, height, depth, material) {
  const mesh = new THREE.Mesh(cube, materials[material])
  mesh.scale.set(width, height, depth)
  mesh.position.set(x, y, z)
  parent.add(mesh)
  return mesh
}

// Source parts are centered, grounded and oriented by the catalog. Clone shared
// geometry so the assembly can reuse a wall segment without moving the showroom item.
function part(parent, asset, width, height, depth, x, y, z, yaw = 0) {
  const mesh = asset.root.clone()
  const size = asset.extent
  mesh.scale.set(width / size.x, size.y > 0.00001 ? height / size.y : 1, depth / size.z)
  mesh.position.set(x, y, z)
  mesh.rotation.y = yaw
  parent.add(mesh)
  return mesh
}

function bumper(parent, base, radius, x, z, height) {
  const ring = new THREE.Mesh(band, materials.rubber)
  ring.scale.set(radius, 0.14, radius)
  ring.position.set(x, 0.16, z)
  parent.add(ring)
  part(parent, base, radius * 1.94, height, radius * 1.94, x, 0, z)
}

export function previewTiers(assets) {
  const root = new THREE.Group()
  const labels = []
  for (let tier = 0; tier <= 3; tier++) {
    const x = (tier - 1.5) * 2.65
    bumper(root, assets.Bumper, 0.95, x, 0, 0.59)
    if (tier) {
      const head = assets['Cannon Tier ' + tier]
      const max = Math.max(head.extent.x, head.extent.z)
      const scale = [0, 1.05, 1.38, 1.65][tier] / max
      part(root, head, head.extent.x * scale, head.extent.y * scale, head.extent.z * scale, x, 0.59, 0)
    }
    labels.push({ name: 'Tier ' + tier + ' · ' + (tier ? tierThresholds[tier - 1] + ' hits' : 'Unarmed'), point: new THREE.Vector3(x, -0.02, 0.94) })
  }
  return { root, labels }
}

export function previewTable(assets, raised) {
  const root = new THREE.Group()
  block(root, 0, -0.42, 0.53, 8.12, 0.83, 17.50, 'frame')
  block(root, 0, -0.11, -0.08, 7.54, 0.24, 15.55, 'deck')
  if (assets.Playfield) {
    const cols = 4, rows = 8, w = 7.5 / cols, d = 15.5 / rows
    for (let c = 0; c < cols; c++) for (let r = 0; r < rows; r++) {
      part(root, assets.Playfield, w, 0.06, d, (c + 0.5 - cols / 2) * w, 0.028, (r + 0.5 - rows / 2) * d - 0.08)
    }
  }
  function wall(x1, z1, x2, z2) {
    const dx = x2 - x1, dz = z2 - z1
    const length = Math.hypot(dx, dz)
    const n = Math.ceil(length / 1.65)
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n
      part(root, assets.Rail, length / n, 0.42, 0.26, x1 + t * dx, 0.03, z1 + t * dz, -Math.atan2(dz, dx))
    }
  }
  const edge = table.halfWidth + 0.13
  wall(-edge, table.top - 0.13, edge, table.top - 0.13)
  for (const side of [-1, 1]) {
    const x = side * edge
    wall(x, table.top, x, bankStartZ)
    wall(x, bankStartZ, side * (edge - (table.bottom - bankStartZ)), table.bottom)
    for (const z of [table.top - 0.13, bankStartZ]) part(root, assets.Corner, 0.54, 0.73, 0.54, x, 0.03, z)
  }
  block(root, 0, 0.071, 7.3, 1.75, 0.02, 0.78, 'drain')
  for (const b of layout.bumpers) bumper(root, assets.Bumper, b.radius, b.x, b.z, 0.42)
  for (const f of layout.flippers) {
    const pivot = new THREE.Group()
    pivot.position.set(f.x, 0.07, f.z)
    pivot.rotation.y = -f.side * (raised ? 0.83 : f.angle)
    if (f.side === 1) pivot.scale.x = -1
    pivot.add(assets.Flipper.sourceScene.clone())
    root.add(pivot)
  }
  part(root, assets['Bastion Gate'], 2.15, 1.18, 0.64, 0, 0, 8.13)
  const silver = new THREE.Mesh(ball, materials.ball)
  silver.position.set(1.12, ballRadius + 0.07, 3.8)
  root.add(silver)
  return { root, labels: [] }
}
