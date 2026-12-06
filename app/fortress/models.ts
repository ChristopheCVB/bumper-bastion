import { Box3, Vector3, type AnimationClip, type Group } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'

const files = {
  paving: 'modular/dungeon-paving.glb',
  parapet: 'modular/stone-parapet.glb',
  watchpost: 'modular/square-watchpost.glb',
  paddle: 'modular/arcade-paddle.glb',
  portcullis: 'table/portcullis.glb',
  bumperBase: 'cannon/tower/tower-round-base.glb',
  towerCannon: 'cannon/tower/weapon-cannon.glb',
  armoredTurret: 'cannon/tower/weapon-turret.glb',
  threeWayCannon: 'cannon/tower/weapon-cannon-spread.glb',
  greenBlob: 'monsters/green-blob.glb',
  spider: 'monsters/spider.glb',
  orc: 'monsters/orc-heater.glb',
  yeti: 'monsters/yeti.glb',
} as const

export type FortressModelId = keyof typeof files
export interface FortressModel {
  scene: Group
  animations: AnimationClip[]
  bounds: Box3
  size: Vector3
}

const loader = new GLTFLoader()
const sources = new Map<string, Promise<FortressModel>>()

// The source scene, its materials and its geometry are shared by every mount.
// Change transforms, bones and animation state only on the mounted instances.
export function loadFortressModel(id: FortressModelId) {
  const url = useRuntimeConfig().app.baseURL + 'models/' + files[id]
  const cached = sources.get(url)
  if (cached) return cached
  const source = loader.loadAsync(url).then(({ scene, animations }) => {
    const bounds = new Box3().setFromObject(scene, true)
    return { scene, animations, bounds, size: bounds.getSize(new Vector3()) }
  }).catch((error: unknown) => {
    sources.delete(url)
    throw error
  })
  sources.set(url, source)
  return source
}
