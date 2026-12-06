import { AnimationClip, AnimationMixer, Group, SkinnedMesh, Vector3 } from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'
import type { FortressModel } from './models'

export function createMonsterRig(model: FortressModel, diameter: number) {
  const character = clone(model.scene)
  const mixer = new AnimationMixer(character)
  const center = model.bounds.getCenter(new Vector3())
  const offset = new Group()
  offset.position.set(-center.x, -model.bounds.min.y, -center.z)
  offset.add(character)
  const root = new Group()
  root.scale.setScalar(diameter / Math.max(model.size.x, model.size.z))
  root.add(offset)

  return {
    root,
    mixer,
    action(name: string) {
      const clip = AnimationClip.findByName(model.animations, name)
      if (!clip) throw new Error('Missing monster animation ' + name)
      return mixer.clipAction(clip)
    },
    dispose() {
      mixer.stopAllAction()
      mixer.uncacheRoot(character)
      character.traverse((part) => {
        if (part instanceof SkinnedMesh) part.skeleton.dispose()
      })
    },
  }
}
