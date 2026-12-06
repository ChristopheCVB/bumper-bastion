import * as THREE from 'three'
import { previewTable, previewTiers } from './assemblies.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'

const el = id => document.getElementById(id)
const roles = ['Playfield', 'Rail', 'Corner', 'Flipper', 'Bastion Gate', 'Bumper', 'Cannon', 'Swarmer', 'Web-Sapper', 'Shieldbearer', 'Siege Boss']
const catalog = []
const params = new URLSearchParams(location.search)
const pickSlots = roles.flatMap(r => r === 'Cannon' ? [1, 2, 3].map(t => 'Cannon Tier ' + t) : [r])
function slotFor(r) { return r === 'Cannon' ? 'Cannon Tier ' + el('tier').value : r }
const stage = el('stage')
const status = el('load-status')
const storageKey = 'bumper-bastion:fortress-model-picks'
let picks = {}
try { picks = JSON.parse(localStorage.getItem(storageKey)) || {} } catch { /* Storage is optional. */ }

let selected, role, inspect = false, steep = false, generation = 0
let renderer, controls
let displays = []
let composition = null, compositionMesh = null, raised = false
let assemblySelections = {}
const compositionMarkers = []
const confirmedPicks = {
  'Bastion Gate': 'kenney-portcullis', Bumper: 'tower-round-base',
  'Cannon Tier 1': 'weapon-cannon', 'Cannon Tier 2': 'weapon-turret', 'Cannon Tier 3': 'weapon-cannon-spread',
  Swarmer: 'green-blob', 'Web-Sapper': 'spider', Shieldbearer: 'orc-heater', 'Siege Boss': 'yeti',
}
const defaults = { ...confirmedPicks, Playfield: 'courtyard-turf', Rail: 'stone-parapet', Corner: 'square-watchpost' }
const camera = new THREE.PerspectiveCamera(36, 1, 0.05, 200)
const scene = new THREE.Scene()
scene.background = new THREE.Color(0x263531)
const loader = new GLTFLoader()
const cache = new Map()
const plinth = new THREE.CylinderGeometry(1.02, 1.06, 0.10, 64)
const stone = new THREE.MeshStandardMaterial({ color: 0x526158, roughness: 0.83 })
const selectedStone = new THREE.MeshStandardMaterial({ color: 0x887958, roughness: 0.75 })

function button(text, onClick) {
  const b = document.createElement('button')
  b.textContent = text
  b.onclick = onClick
  return b
}

function link(text, href) {
  const a = document.createElement('a')
  a.textContent = text
  a.href = href
  a.target = '_blank'
  a.rel = 'noopener noreferrer'
  return a
}

function setupRenderer() {
  renderer = new THREE.WebGLRenderer({ antialias: true })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  stage.prepend(renderer.domElement)
  controls = new OrbitControls(camera, renderer.domElement)
  controls.enablePan = false
  controls.minDistance = 1.3
  controls.maxDistance = 60
  controls.maxPolarAngle = Math.PI * 0.49
  const environment = new RoomEnvironment()
  const pmrem = new THREE.PMREMGenerator(renderer)
  scene.environment = pmrem.fromScene(environment, 0.04).texture
  scene.environmentIntensity = 0.8
  environment.dispose()
  pmrem.dispose()
  const sun = new THREE.DirectionalLight(0xffedcd, 2.2)
  sun.position.set(-4, 7, 5)
  scene.add(sun, new THREE.HemisphereLight(0xe4f6ff, 0x72715f, 1.55))
  new ResizeObserver(() => {
    const { width, height } = stage.getBoundingClientRect()
    renderer.setSize(width, height)
    camera.aspect = width / Math.max(height, 1)
    camera.updateProjectionMatrix()
    if (displays.length || composition) frameModels()
  }).observe(stage)
  let previous = performance.now()
  renderer.setAnimationLoop(now => {
    const delta = Math.min(Math.max(0, now - previous) / 1000, 0.1)
    previous = now
    for (const display of displays) {
      display.asset.mixer.update(delta)
    }
    for (const display of [...displays, ...compositionMarkers]) {
      const position = display.markerPoint.clone().project(camera)
      display.label.hidden = position.z < -1 || position.z > 1
      const labelY = Math.min((1 - position.y) * stage.clientHeight / 2, stage.clientHeight - display.label.offsetHeight - 4)
      display.label.style.transform = 'translate(' + ((position.x + 1) * stage.clientWidth / 2) + 'px,' + labelY + 'px) translate(-50%,0)'
    }
    renderer.render(scene, camera)
  })
}

async function loadAsset(model) {
  if (cache.has(model.url)) return cache.get(model.url)
  const promise = loader.loadAsync(model.url).then(gltf => {
    const root = new THREE.Group()
    const content = gltf.scene
    content.updateMatrixWorld(true)
    const bounds = new THREE.Box3().setFromObject(content, true)
    const extent = bounds.getSize(new THREE.Vector3())
    const center = bounds.getCenter(new THREE.Vector3())
    const scale = 1.85 / Math.max(extent.x, extent.y, extent.z, 0.001)
    root.scale.setScalar(scale)
    // Keep source nodes and their local animation tracks intact.
    const offset = new THREE.Group()
    offset.position.set(-center.x, -bounds.min.y, -center.z)
    offset.add(content)
    root.add(offset)
    const mixer = new THREE.AnimationMixer(content)
    const clips = gltf.animations.filter(clip => clip.duration > 0)
    const idle = clips.find(clip => /idle|stand|rest/i.test(clip.name)) || clips[0]
    const asset = { root, sourceScene: content, extent, mixer, clips, clip: idle?.name || '' }
    if (idle) mixer.clipAction(idle).play()
    return asset
  })
  cache.set(model.url, promise)
  try { return await promise } catch (error) { cache.delete(model.url); throw error }
}

function frameModels() {
  if (composition) {
    const isTable = composition === 'table'
    controls.target.set(0, isTable ? 0 : 0.53, isTable ? 1.5 : 0)
    const direction = isTable
      ? (steep ? new THREE.Vector3(0, 22, 12.85) : new THREE.Vector3(0.38, 0.97, 1))
      : (steep ? new THREE.Vector3(0, 22, 12.85) : new THREE.Vector3(0.10, 0.65, 1))
    const distance = isTable ? Math.max(27, 16 / camera.aspect) : Math.max(4.5, 17.4 / camera.aspect + 1.5)
    camera.position.copy(controls.target).addScaledVector(direction.normalize(), distance)
    controls.update()
    return
  }
  const width = Math.max(2.6, displays.length * 2.55)
  const halfFov = THREE.MathUtils.degToRad(camera.fov / 2)
  const distance = Math.max(4.2, width / (2 * Math.tan(halfFov) * camera.aspect) + 1.2)
  controls.target.set(0, 0.75, 0)
  const direction = steep ? new THREE.Vector3(0, 22, 12.85) : new THREE.Vector3(0.13, 0.42, 1)
  camera.position.copy(controls.target).addScaledVector(direction.normalize(), distance)
  controls.update()
}

function updateDetails() {
  const model = selected
  if (!model) return
  const chosen = picks[slotFor(model.role)] === model.id
  el('tier-control').hidden = model.role !== 'Cannon'
  el('role-name').textContent = model.role
  el('model-name').textContent = model.name
  el('byline').replaceChildren(model.creator + ' · ', model.license + ' · ', link('Model source ↗', model.source))
  if (model.additionalSource) el('byline').append(' · ', link(model.additionalSource.name + ' ↗', model.additionalSource.url))
  el('notes').textContent = model.notes
  el('pick').textContent = chosen ? 'Remove pick' : 'Choose for ' + slotFor(model.role)
  el('pick').disabled = false
  el('count').textContent = Object.keys(picks).length
  el('options').replaceChildren(...catalog.filter(m => m.role === role).map(m => {
    const b = button(m.name + (picks[slotFor(role)] === m.id ? ' ✓' : ''), () => choose(m))
    b.setAttribute('aria-pressed', String(m.id === model.id))
    return b
  }))
  for (const b of el('roles').children) {
    b.classList.toggle('current', b.textContent === role)
    b.dataset.chosen = b.textContent === 'Cannon' ? [1, 2, 3].some(t => picks['Cannon Tier ' + t]) : Boolean(picks[b.textContent])
  }
  for (const d of displays) {
    d.label.classList.toggle('current', d.model.id === model.id)
    d.base.material = d.model.id === model.id ? selectedStone : stone
  }
  el('clips').replaceChildren()
  const visible = displays.find(d => d.model.id === model.id)
  if (visible?.asset.clips.length) {
    const asset = visible.asset
    const label = document.createElement('label')
    label.textContent = 'Animation'
    const select = document.createElement('select')
    for (const clip of asset.clips) select.add(new Option(clip.name, clip.name))
    select.value = asset.clip
    select.onchange = () => {
      asset.mixer.stopAllAction()
      asset.clip = select.value
      asset.mixer.clipAction(asset.clips.find(c => c.name === asset.clip)).reset().play()
    }
    label.append(select)
    el('clips').append(label)
  }
}

async function draw() {
  const version = ++generation
  for (const d of displays) { scene.remove(d.slot); d.label.remove() }
  displays = []
  updateDetails()
  if (!renderer) return
  status.textContent = 'Loading models…'
  const models = inspect ? [selected] : catalog.filter(m => m.role === role)
  const results = await Promise.allSettled(models.map(loadAsset))
  if (generation !== version) return
  const failed = []
  results.forEach((result, index) => {
    const model = models[index]
    if (result.status === 'rejected') { failed.push(model.name); console.error(model.file, result.reason); return }
    const asset = result.value
    const slot = new THREE.Group()
    slot.position.x = (index - (models.length - 1) / 2) * 2.55
    const base = new THREE.Mesh(plinth, stone)
    base.position.y = -0.07
    slot.add(asset.root, base)
    scene.add(slot)
    const label = button(model.name, () => choose(model))
    el('markers').append(label)
    const markerPoint = new THREE.Vector3(slot.position.x, -0.10, 1.03)
    displays.push({ model, asset, slot, base, label, markerPoint })
  })
  frameModels()
  updateDetails()
  status.textContent = failed.length ? 'Could not load ' + failed.join(', ') : displays.length + (displays.length === 1 ? ' model' : ' models') + ' in view'
}

function showMode(mode) {
  composition = mode
  el('assembly-details').hidden = !mode
  el('model-details').hidden = Boolean(mode)
  el('focus').hidden = Boolean(mode)
  el('flip').hidden = mode !== 'table'
  el('table-view').classList.toggle('current', mode === 'table')
  el('tier-view').classList.toggle('current', mode === 'tiers')
  if (compositionMesh) { scene.remove(compositionMesh); compositionMesh = null }
  for (const marker of compositionMarkers.splice(0)) marker.label.remove()
}

function selectedParts(mode) {
  const slots = mode === 'tiers' ? ['Bumper', 'Cannon Tier 1', 'Cannon Tier 2', 'Cannon Tier 3'] : ['Playfield', 'Rail', 'Corner', 'Flipper', 'Bastion Gate', 'Bumper']
  return slots.map(slot => {
    const candidates = catalog.filter(m => m.role === (slot.startsWith('Cannon') ? 'Cannon' : slot))
    const model = candidates.find(m => m.id === assemblySelections[slot]) || candidates.find(m => m.id === picks[slot]) ||
      candidates.find(m => m.id === defaults[slot]) || candidates[0]
    return { slot, candidates, model }
  }).filter(part => part.model)
}

async function showBuild(mode, resetCamera = true) {
  const version = ++generation
  showMode(mode)
  role = undefined
  for (const d of displays) { scene.remove(d.slot); d.label.remove() }
  displays = []
  const parts = selectedParts(mode)
  const surface = parts.find(part => part.slot === 'Playfield')?.model
  const url = new URL(location.href)
  if (surface) url.searchParams.set('surface', surface.id)
  else url.searchParams.delete('surface')
  url.searchParams.delete('model')
  url.searchParams.set('view', mode)
  history.replaceState(null, '', url)
  el('role-name').textContent = mode === 'table' ? 'Aligned table assembly' : 'Fortress Bumper upgrades'
  el('assembly-note').textContent = mode === 'table'
    ? 'Swap individual parts around the Aligned playfield. The frame, Drain and rebound bands are custom geometry.'
    : 'One round base at every tier. Your choices mount the Tower Cannon at Tier 1, the Armored turret at Tier 2 and the Three-way Cannon at Tier 3.'
  el('saved').textContent = ''
  el('save-parts').disabled = true
  el('count').textContent = Object.keys(picks).length
  for (const b of el('roles').children) b.classList.remove('current')
  el('part-controls').replaceChildren(...parts.map(({ slot, candidates, model }) => {
    const field = document.createElement('label')
    const title = document.createElement('span')
    title.textContent = slot === 'Playfield' ? 'Playfield surface' : slot
    const select = document.createElement('select')
    select.name = slot
    for (const m of candidates) select.add(new Option(m.name, m.id))
    select.value = model.id
    select.onchange = () => { assemblySelections[slot] = select.value; showBuild(mode, false) }
    const source = link(model.creator.split(' · ')[0] + ' · ' + model.license + ' ↗', model.source)
    field.append(title, select, source)
    return field
  }))
  if (!renderer) return
  status.textContent = 'Assembling parts…'
  try {
    const assets = Object.fromEntries(await Promise.all(parts.map(async ({ slot, model }) => [slot, await loadAsset(model)])))
    if (version !== generation) return
    const build = mode === 'table' ? previewTable(assets, raised) : previewTiers(assets)
    compositionMesh = build.root
    scene.add(compositionMesh)
    for (const marker of build.labels) {
      const label = document.createElement('span')
      label.className = 'tier-marker'
      label.textContent = marker.name
      el('markers').append(label)
      compositionMarkers.push({ label, markerPoint: marker.point })
    }
    if (resetCamera) frameModels()
    status.textContent = mode === 'table' ? 'Aligned table · ' + (surface?.name || 'Plain surface') : '4 tiers · shared rebound radius'
    el('save-parts').disabled = false
  } catch (error) {
    if (version === generation) status.textContent = 'Could not assemble the selected parts.'
    console.error(error)
  }
}

function openBuild(mode, surfaceId) {
  assemblySelections = mode === 'table' && surfaceId ? { Playfield: surfaceId } : {}
  steep = mode === 'table'
  el('angle').setAttribute('aria-pressed', String(steep))
  showBuild(mode)
}
el('table-view').onclick = () => openBuild('table')
el('tier-view').onclick = () => openBuild('tiers')
el('save-parts').onclick = () => {
  for (const { slot, model } of selectedParts(composition)) picks[slot] = model.id
  storePicks()
  el('count').textContent = Object.keys(picks).length
  el('saved').textContent = 'Saved to your picks.'
}
el('flip').onclick = () => {
  raised = !raised
  el('flip').setAttribute('aria-pressed', String(raised))
  showBuild('table', false)
}

function choose(model) {
  showMode(null)
  const changedRole = role !== model.role
  selected = model
  role = model.role
  const url = new URL(location.href)
  url.searchParams.delete('view')
  url.searchParams.delete('surface')
  url.searchParams.set('model', model.id)
  history.replaceState(null, '', url)
  if (changedRole || inspect) draw()
  else updateDetails()
}

el('focus').onclick = () => {
  inspect = !inspect
  el('focus').setAttribute('aria-pressed', String(inspect))
  draw()
}
el('angle').onclick = () => {
  steep = !steep
  el('angle').setAttribute('aria-pressed', String(steep))
  if (renderer) frameModels()
}
function storePicks() {
  try { localStorage.setItem(storageKey, JSON.stringify(picks)) } catch { /* Session picks still work. */ }
}
el('tier').onchange = updateDetails
el('pick').onclick = () => {
  if (picks[slotFor(role)] === selected.id) delete picks[slotFor(role)]
  else picks[slotFor(role)] = selected.id
  storePicks()
  updateDetails()
}
el('review').onclick = () => {
  const rows = pickSlots.flatMap(r => {
    const m = catalog.find(item => picks[r] === item.id)
    return m ? [r + ' — ' + m.name + ' (' + m.creator + ') [' + m.id + ']'] : []
  })
  el('selection').value = rows.join('\n')
  el('selection').placeholder = 'Use “Choose for…” on a model to add it here.'
  el('copy').disabled = !rows.length
  el('copy-status').textContent = ''
  el('shortlist').showModal()
}
el('close').onclick = () => el('shortlist').close()
el('copy').onclick = async () => {
  try {
    await navigator.clipboard.writeText(el('selection').value)
    el('copy-status').textContent = 'Copied'
  } catch {
    el('selection').select()
    el('copy-status').textContent = 'Press Ctrl+C or ⌘C to copy.'
  }
}

async function start() {
  try { setupRenderer() } catch (error) {
    status.textContent = '3D rendering needs WebGL 2. Enable hardware acceleration and reload.'
    console.error(error)
  }
  const groups = await Promise.allSettled(['table', 'cannon', 'monsters', 'modular'].map(async group => {
    const base = new URL('/prototype-models/' + group + '/', location.origin)
    const response = await fetch(new URL('catalog.json', base))
    if (!response.ok) throw new Error('Could not load the ' + group + ' catalog.')
    return (await response.json()).map(m => ({ ...m, url: new URL(m.file, base).href }))
  }))
  for (const result of groups) {
    if (result.status === 'fulfilled') catalog.push(...result.value)
  }
  if (!catalog.length) throw new Error('The model catalog is unavailable. Reload to try again.')
  // Seed the confirmed shortlist once. Subsequent local changes remain editable.
  try {
    if (!localStorage.getItem('fortress-confirmed-picks-v1')) {
      picks = { ...confirmedPicks, ...picks }
      storePicks()
      localStorage.setItem('fortress-confirmed-picks-v1', 'true')
    }
  } catch { picks = { ...confirmedPicks, ...picks } }
  for (const key of Object.keys(picks)) {
    if (!pickSlots.includes(key) || !catalog.some(m => m.id === picks[key])) delete picks[key]
  }
  for (const r of roles.filter(r => catalog.some(m => m.role === r))) {
    el('roles').append(button(r, () => choose(catalog.find(m => m.role === r && picks[slotFor(r)] === m.id) || catalog.find(m => m.role === r))))
  }
  const requested = catalog.find(m => m.id === params.get('model') && roles.includes(m.role))
  if (requested) choose(requested)
  else openBuild(params.get('view') === 'tiers' ? 'tiers' : 'table', params.get('surface'))
}
start().catch(error => { status.textContent = error.message; console.error(error) })
