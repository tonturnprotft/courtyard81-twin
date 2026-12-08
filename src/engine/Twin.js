import * as THREE from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { FAN_RPM, kindOf } from '../catalog.js'
import { skyColor, sunDirection } from './sun.js'

const BASE = import.meta.env.BASE_URL
const LERP = 0.08
const DRAG_GUARD = 5
const TAG_LIFT = 0.15
const ISO_POLAR = Math.acos(1 / Math.sqrt(3))
const ISO_START = -Math.PI / 4
const ISO_STEP = Math.PI / 2
const ISO_NUDGE = Math.PI / 18
const OVERVIEW_DIRECTION = new THREE.Vector3(-0.55, 0.5, 0.67).normalize()
const SUN_POWER = 3.5
const SUN_HIGH = new THREE.Color('#fff3dc')
const SUN_LOW = new THREE.Color('#ff9f5a')
const DAY_AMBIENT = 0.7
const NIGHT_AMBIENT = 0.12
const ZONES = {
  walkway: { node: 'Zone_Walkway', target: [0, 1.4, 0], camera: [0, 1.8, 9] },
  seatingLeft: { node: 'Zone_Seating_L', target: [0, 1.2, 0], camera: [5.9, 2, 6.5] },
  seatingRight: { node: 'Zone_Seating_R', target: [0, 1.2, 0], camera: [-5.9, 2, 6.5] },
}
const ZONE_RADIUS = 7
const FOCUS_MARGIN = 1.3
const UNDER_ROOF = 3.3
const WALKWAY_HALF_WIDTH = 2.1
const EYE_MIN = 1.4
const EYE_MAX = 2.4
const FLOOR_CLEARANCE = 0.3
const ROOF_LAYER = 1
const WALL_LAYER = 2
const ORBIT_POLAR = Math.PI * 0.62
const WALK_EYE = 1.6
const WALK_SPEED = 1.4
const RUN_SPEED = 3
const WALK_RADIUS = 0.3
const WALK_BAND = [0.25, 1.7]
const WALK_CELL = 0.1
const WALK_LOOK = 0.01
const WALK_TURN = 0.45
const WALK_POLAR = [Math.PI * 0.12, Math.PI * 0.88]
const WALK_START = 1.4
const WALK_KEYS = {
  KeyW: [0, 1],
  ArrowUp: [0, 1],
  KeyS: [0, -1],
  ArrowDown: [0, -1],
  KeyA: [-1, 0],
  ArrowLeft: [-1, 0],
  KeyD: [1, 0],
  ArrowRight: [1, 0],
}
const RUN_KEYS = ['ShiftLeft', 'ShiftRight']
const TYPING = 'input, select, textarea, [role="slider"]'
const CUTAWAY = ['Roof_L', 'Roof_R', 'SolarPanel_L', 'SolarPanel_R', 'ShadeSail', 'Building_81']
const TAU = Math.PI * 2
const FAN_EASE = 1.5
const WIND_EASE = 1
const WIND_DIRECTION = new THREE.Vector2(0.8, 0.6)
const LAMP_GLOW = 2
const LAMP_POWER = { LedRow: 6, GlobeLamp: 2 }
const LAMP_RANGE = 9
const HIGHLIGHT_COLOR = '#ffb020'
const HIGHLIGHT_OPACITY = 0.45
const TREE_PHASE = 2.3
const PUSH_CORE = 0.3
const CAMERA_MARGIN = 0.3
const ARM_TOLERANCE = 1e-6
const SOLID_GROUPS = ['Walls', 'Context']
const RAILING = 'Steel_Red'
const SWAY_UNIFORMS = `
uniform float uTime;
uniform float uWind;
uniform vec2 uWindDirection;
uniform float uHeight;
uniform float uPhase;
uniform vec2 uPushDirection;
uniform float uPushStart;
`
const SWAY_VERTEX = `
float swayBend = pow(clamp(position.y / uHeight, 0.0, 1.0), 2.0);
float swayTime = uTime + uPhase;
float swayGust = 0.55 + 0.3 * sin(swayTime * 0.5) + 0.15 * sin(swayTime * 1.3 + 1.7);
vec2 swayLean = uWindDirection * uWind * (0.5 * swayGust + 0.08 * sin(swayTime * 3.0));
float pushAge = max(uTime - uPushStart, 0.0);
swayLean += uPushDirection * 0.45 * exp(-1.2 * pushAge) * sin(3.6 * pushAge);
transformed.xz += swayLean * swayBend;
`

export class Twin {
  constructor(container, store) {
    this.container = container
    this.store = store
    this.disposed = false
    this.bounds = new THREE.Box3()
    this.sphere = new THREE.Sphere(new THREE.Vector3(), 15)
    this.flight = null
    this.nodes = new Set()
    this.raycaster = new THREE.Raycaster()
    this.blocker = new THREE.Raycaster()
    this.solids = []
    this.arm = null
    this.held = 0
    this.isoAngle = ISO_START
    this.isoGoal = null
    this.isoFrom = ISO_START
    this.isoGrab = ISO_START
    this.pointer = new THREE.Vector2()
    this.press = null
    this.anchor = null
    this.tag = null
    this.projected = new THREE.Vector3()
    this.width = 1
    this.height = 1
    this.fans = new Map()
    this.lamps = new Map()
    this.trees = new Map()
    this.overlays = []
    this.keys = new Set()
    this.orbitPose = null
    this.obstacles = null
    this.walkStart = new THREE.Vector3()
    this.weather = {
      uTime: { value: 0 },
      uWind: { value: store.get().wind },
      uWindDirection: { value: WIND_DIRECTION },
    }

    this.renderer = new THREE.WebGLRenderer({ antialias: true })
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping
    this.renderer.outputColorSpace = THREE.SRGBColorSpace
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = THREE.PCFShadowMap
    container.appendChild(this.renderer.domElement)

    this.scene = new THREE.Scene()
    this.scene.background = skyColor(90, new THREE.Color())
    const pmrem = new THREE.PMREMGenerator(this.renderer)
    const room = new RoomEnvironment()
    this.envMap = pmrem.fromScene(room, 0.04).texture
    room.dispose()
    pmrem.dispose()
    this.scene.environment = this.envMap

    this.perspective = new THREE.PerspectiveCamera(45, 1, 0.1, 200)
    this.isometric = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 200)
    this.camera = this.perspective
    this.perspective.layers.enable(ROOF_LAYER)
    this.perspective.layers.enable(WALL_LAYER)
    this.isometric.layers.enable(WALL_LAYER)
    this.perspective.position.copy(OVERVIEW_DIRECTION).multiplyScalar(40)

    this.controls = new OrbitControls(this.camera, this.renderer.domElement)
    this.controls.enableDamping = true
    this.controls.maxPolarAngle = ORBIT_POLAR
    this.controls.addEventListener('start', () => {
      this.flight = null
      this.isoFrom = this.isoGoal ?? this.isoAngle
      this.isoGrab = this.isoAngle
      this.isoGoal = null
      if (this.store.get().focus) this.store.set({ focus: null })
    })
    this.controls.addEventListener('end', () => {
      if (this.camera !== this.isometric) return
      const offset = this.isometric.position.clone().sub(this.controls.target)
      const drag = THREE.MathUtils.euclideanModulo(Math.atan2(offset.x, offset.z) - this.isoGrab + Math.PI, TAU) - Math.PI
      const steps = Math.abs(drag) < ISO_NUDGE ? 0 : Math.sign(drag) * Math.max(1, Math.round(Math.abs(drag) / ISO_STEP))
      this.isoAngle = this.isoGrab + drag
      this.isoGoal = this.isoFrom + steps * ISO_STEP
    })

    this.sun = new THREE.DirectionalLight(SUN_HIGH, SUN_POWER)
    this.sunAim = new THREE.Vector3()
    this.sun.castShadow = true
    this.sun.shadow.mapSize.set(2048, 2048)
    this.sun.shadow.bias = -0.0005
    this.sun.shadow.radius = 3
    this.sun.shadow.camera.layers.enable(ROOF_LAYER)
    this.sun.shadow.camera.layers.enable(WALL_LAYER)
    this.scene.add(this.sun, this.sun.target)

    this.timer = new THREE.Timer()
    this.timer.connect(document)

    this.unsubscribe = store.subscribe((state, previous) => this.apply(state, previous))

    const canvas = this.renderer.domElement
    this.onPointerDown = (event) => {
      this.press = event.isPrimary ? { x: event.clientX, y: event.clientY } : null
    }
    this.onPointerUp = (event) => {
      if (!this.press || !event.isPrimary) return
      const moved = Math.hypot(event.clientX - this.press.x, event.clientY - this.press.y)
      this.press = null
      if (moved < DRAG_GUARD) this.pick(event)
    }
    canvas.addEventListener('pointerdown', this.onPointerDown)
    canvas.addEventListener('pointerup', this.onPointerUp)

    this.onKeyDown = (event) => {
      if (this.store.get().camera !== 'walk' || event.metaKey || event.ctrlKey || event.altKey) return
      if (!WALK_KEYS[event.code] && !RUN_KEYS.includes(event.code)) return
      if (event.target.closest?.(TYPING)) return
      event.preventDefault()
      this.keys.add(event.code)
    }
    this.onKeyUp = (event) => this.keys.delete(event.code)
    this.onBlur = () => this.keys.clear()
    window.addEventListener('keydown', this.onKeyDown)
    window.addEventListener('keyup', this.onKeyUp)
    window.addEventListener('blur', this.onBlur)

    this.resizeObserver = new ResizeObserver(() => this.resize())
    this.resizeObserver.observe(container)
    this.resize()

    this.load()
    this.renderer.setAnimationLoop((time) => this.frame(time))
  }

  load() {
    const draco = new DRACOLoader()
    draco.setDecoderPath(`${BASE}draco/`)
    const loader = new GLTFLoader()
    loader.setDRACOLoader(draco)
    loader.load(`${BASE}models/courtyard_81.glb`, (gltf) => {
      draco.dispose()
      if (this.disposed) return
      this.model = gltf.scene
      for (const [object, reference] of gltf.parser.associations) {
        if (object.isObject3D && reference.nodes !== undefined) this.nodes.add(object)
      }
      this.model.traverse((object) => {
        if (!object.isMesh) return
        object.castShadow = true
        object.receiveShadow = true
      })
      for (const name of CUTAWAY) this.model.getObjectByName(name)?.traverse((object) => object.layers.set(ROOF_LAYER))
      this.model.getObjectByName('Walls').traverse((object) => object.layers.set(WALL_LAYER))
      for (const name of SOLID_GROUPS) {
        this.model.getObjectByName(name).traverse((object) => {
          if (object.isMesh && object.material.name !== RAILING) this.solids.push(object)
        })
      }
      this.setupDevices()
      this.scene.add(this.model)
      this.calibrate()
    })
  }

  setupDevices() {
    for (const node of this.nodes) {
      const { kind } = kindOf(node.name)
      if (kind === 'fan') this.fans.set(node.name, { joint: this.hang(node), spin: 0 })
      if (kind === 'lamp') this.lamps.set(node.name, this.wire(node))
      if (kind === 'tree') this.trees.set(node.name, this.sway(node, this.trees.size * TREE_PHASE))
    }
  }

  hang(fan) {
    const joint = new THREE.Group()
    joint.name = `${fan.name}_Joint`
    joint.position.copy(fan.position)
    fan.parent.add(joint)
    joint.add(fan)
    fan.position.set(0, 0, 0)
    return joint
  }

  wire(lamp) {
    const glow = lamp.children.find((child) => child.material?.name === 'Lamp_Glow')
    glow.material = glow.material.clone()
    const light = new THREE.PointLight(glow.material.emissive, 0, LAMP_RANGE)
    glow.geometry.computeBoundingBox()
    glow.geometry.boundingBox.getCenter(light.position)
    lamp.add(light)
    return { glow, light, power: LAMP_POWER[lamp.name.split('_')[0]] }
  }

  sway(tree, phase) {
    tree.geometry.computeBoundingBox()
    const uniforms = {
      ...this.weather,
      uHeight: { value: tree.geometry.boundingBox.max.y },
      uPhase: { value: phase },
      uPushDirection: { value: new THREE.Vector2() },
      uPushStart: { value: -100 },
    }
    const patch = (shader) => {
      Object.assign(shader.uniforms, uniforms)
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', `#include <common>${SWAY_UNIFORMS}`)
        .replace('#include <begin_vertex>', `#include <begin_vertex>${SWAY_VERTEX}`)
    }
    tree.material.onBeforeCompile = patch
    tree.customDepthMaterial = new THREE.MeshDepthMaterial()
    tree.customDepthMaterial.onBeforeCompile = patch
    return { uniforms, patch }
  }

  push(tree, point) {
    const { uniforms } = this.trees.get(tree.name)
    const local = tree.worldToLocal(point.clone())
    const direction = uniforms.uPushDirection.value.set(-local.x, -local.z)
    if (direction.length() < PUSH_CORE) {
      const forward = this.camera.getWorldDirection(new THREE.Vector3())
      direction.set(forward.x, forward.z)
    }
    direction.normalize()
    uniforms.uPushStart.value = this.weather.uTime.value
  }

  calibrate() {
    const center = new THREE.Box3().setFromObject(this.model).getCenter(new THREE.Vector3())
    this.model.position.x -= center.x
    this.model.position.z -= center.z
    this.model.updateMatrixWorld(true)
    this.bounds.setFromObject(this.model)
    this.bounds.getBoundingSphere(this.sphere)

    const radius = this.sphere.radius
    for (const camera of [this.perspective, this.isometric]) camera.far = radius * 8
    this.controls.maxDistance = radius * 4

    Object.assign(this.sun.shadow.camera, { left: -radius, right: radius, top: radius, bottom: -radius, near: 0.5, far: radius * 4 })
    this.sun.shadow.camera.updateProjectionMatrix()
    this.sun.target.position.copy(this.sphere.center)
    this.applyTime(this.store.get().time)

    this.obstacles = this.mapObstacles()
    const walkway = this.model.getObjectByName('Zone_Walkway').getWorldPosition(new THREE.Vector3())
    this.walkStart.set(walkway.x, WALK_EYE, this.obstacles.area.max.z - WALK_START)

    this.resize()
    const goal = this.focusGoal('overview')
    this.controls.target.copy(goal.target)
    this.perspective.position.copy(goal.position)
    this.arm = null
    this.store.set({
      ready: true,
      focus: 'overview',
      fans: Object.fromEntries([...this.fans.keys()].map((name) => [name, 2])),
      lamps: Object.fromEntries([...this.lamps.keys()].map((name) => [name, { on: false, level: 1 }])),
    })
  }

  mapObstacles() {
    const area = new THREE.Box3().setFromObject(this.model.getObjectByName('Floor_Walkway'))
    const columns = Math.ceil((area.max.x - area.min.x) / WALK_CELL)
    const rows = Math.ceil((area.max.z - area.min.z) / WALK_CELL)
    const cells = new Uint8Array(columns * rows)
    const corners = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]
    const cell = (value, min, count) => THREE.MathUtils.clamp(Math.floor((value - min) / WALK_CELL), 0, count - 1)
    this.model.traverse((mesh) => {
      if (!mesh.isMesh) return
      const { position } = mesh.geometry.attributes
      const { index } = mesh.geometry
      const count = index ? index.count : position.count
      for (let first = 0; first < count; first += 3) {
        corners.forEach((corner, k) => corner.fromBufferAttribute(position, index ? index.getX(first + k) : first + k).applyMatrix4(mesh.matrixWorld))
        const xs = corners.map((corner) => corner.x)
        const ys = corners.map((corner) => corner.y)
        const zs = corners.map((corner) => corner.z)
        if (Math.max(...ys) < WALK_BAND[0] || Math.min(...ys) > WALK_BAND[1]) continue
        if (Math.max(...xs) < area.min.x || Math.min(...xs) > area.max.x || Math.max(...zs) < area.min.z || Math.min(...zs) > area.max.z) continue
        const left = cell(Math.min(...xs), area.min.x, columns)
        const right = cell(Math.max(...xs), area.min.x, columns)
        for (let row = cell(Math.min(...zs), area.min.z, rows); row <= cell(Math.max(...zs), area.min.z, rows); row++) {
          cells.fill(1, row * columns + left, row * columns + right + 1)
        }
      }
    })
    return { area, columns, rows, cells }
  }

  blockedAt(x, z) {
    const { area, columns, rows, cells } = this.obstacles
    const left = Math.floor((x - WALK_RADIUS - area.min.x) / WALK_CELL)
    const right = Math.floor((x + WALK_RADIUS - area.min.x) / WALK_CELL)
    const back = Math.floor((z - WALK_RADIUS - area.min.z) / WALK_CELL)
    const front = Math.floor((z + WALK_RADIUS - area.min.z) / WALK_CELL)
    if (left < 0 || back < 0 || right >= columns || front >= rows) return true
    for (let row = back; row <= front; row++) {
      for (let column = left; column <= right; column++) if (cells[row * columns + column]) return true
    }
    return false
  }

  apply(state, previous) {
    if (state.camera !== previous.camera) this.useCamera(state.camera, previous.camera)
    if (state.selected !== previous.selected) {
      this.anchor = this.anchorOf(state.selected)
      this.highlight(state.selected)
    }
    if (state.lamps !== previous.lamps) this.applyLamps(state.lamps)
    if (state.time !== previous.time) this.applyTime(state.time)
    if (state.walls !== previous.walls) {
      for (const camera of [this.perspective, this.isometric]) {
        if (state.walls) camera.layers.enable(WALL_LAYER)
        else camera.layers.disable(WALL_LAYER)
      }
    }
  }

  applyTime(hours) {
    const direction = sunDirection(new Date(), hours, this.sunAim)
    this.sun.position.copy(this.sphere.center).addScaledVector(direction, this.sphere.radius * 2)
    const altitude = THREE.MathUtils.radToDeg(Math.asin(direction.y))
    const rise = (from, to) => THREE.MathUtils.smoothstep(altitude, from, to)
    this.sun.intensity = SUN_POWER * rise(-1, 6)
    this.sun.color.copy(SUN_LOW).lerp(SUN_HIGH, rise(2, 20))
    this.scene.environmentIntensity = THREE.MathUtils.lerp(NIGHT_AMBIENT, DAY_AMBIENT, rise(-8, 8))
    skyColor(altitude, this.scene.background)
  }

  applyLamps(lamps) {
    for (const [name, lamp] of this.lamps) {
      const { on, level } = lamps[name]
      lamp.glow.material.emissiveIntensity = on ? level * LAMP_GLOW : 0
      lamp.light.intensity = on ? level * lamp.power : 0
    }
  }

  highlight(name) {
    for (const overlay of this.overlays) {
      overlay.removeFromParent()
      overlay.material.dispose()
    }
    this.overlays = []
    const node = name && this.model?.getObjectByName(name)
    if (!node) return
    for (const mesh of this.meshesOf(node)) {
      const material = new THREE.MeshBasicMaterial({
        color: HIGHLIGHT_COLOR,
        transparent: true,
        opacity: HIGHLIGHT_OPACITY,
        depthWrite: false,
        toneMapped: false,
        side: [].concat(mesh.material)[0].side,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      })
      const tree = this.trees.get(mesh.name)
      if (tree) material.onBeforeCompile = tree.patch
      const overlay = new THREE.Mesh(mesh.geometry, material)
      overlay.layers.mask = mesh.layers.mask
      overlay.raycast = () => {}
      mesh.add(overlay)
      this.overlays.push(overlay)
    }
  }

  pick(event) {
    if (!this.model) return
    const rect = this.renderer.domElement.getBoundingClientRect()
    this.pointer.set(((event.clientX - rect.left) / rect.width) * 2 - 1, -((event.clientY - rect.top) / rect.height) * 2 + 1)
    this.raycaster.setFromCamera(this.pointer, this.camera)
    this.raycaster.layers.mask = this.camera.layers.mask
    const hit = this.raycaster.intersectObject(this.model, true)[0]
    const node = hit ? this.nodeOf(hit.object) : null
    if (node && this.trees.has(node.name)) this.push(node, hit.point)
    this.store.set({ selected: node ? node.name : null })
    if (node && this.store.get().camera !== 'walk') this.focus(node.name)
  }

  nodeOf(object) {
    while (object && !this.nodes.has(object)) object = object.parent
    return object
  }

  meshesOf(node) {
    const meshes = node.isMesh ? [node] : []
    for (const child of node.children) if (child.isMesh && !this.nodes.has(child) && !this.overlays.includes(child)) meshes.push(child)
    return meshes
  }

  ownBox(node, frame = new THREE.Matrix4()) {
    const box = new THREE.Box3()
    const part = new THREE.Box3()
    const matrix = new THREE.Matrix4()
    for (const mesh of this.meshesOf(node)) {
      if (!mesh.geometry.boundingBox) mesh.geometry.computeBoundingBox()
      box.union(part.copy(mesh.geometry.boundingBox).applyMatrix4(matrix.multiplyMatrices(frame, mesh.matrixWorld)))
    }
    return box.isEmpty() ? box.setFromObject(node) : box
  }

  describe(name) {
    const node = this.model?.getObjectByName(name)
    return node ? this.ownBox(node, node.matrixWorld.clone().invert()).getSize(new THREE.Vector3()) : null
  }

  plan() {
    const area = (name) => {
      const box = new THREE.Box3().setFromObject(this.model.getObjectByName(name))
      return { x: box.min.x, z: box.min.z, width: box.max.x - box.min.x, depth: box.max.z - box.min.z }
    }
    const place = (name) => {
      const origin = this.model.getObjectByName(name).getWorldPosition(new THREE.Vector3())
      return { name, kind: kindOf(name).kind, x: origin.x, z: origin.z, area: area(name) }
    }
    return {
      floors: ['Floor_Seating_L', 'Floor_Seating_R'].map(area),
      walls: ['Wall_L', 'Wall_R'].map(area),
      devices: [...this.trees.keys(), ...this.lamps.keys(), ...this.fans.keys()].map(place),
    }
  }

  anchorOf(name) {
    const node = name && this.model?.getObjectByName(name)
    if (!node) return null
    const box = this.ownBox(node)
    return new THREE.Vector3((box.min.x + box.max.x) / 2, box.max.y + TAG_LIFT, (box.min.z + box.max.z) / 2)
  }

  updateTag() {
    if (!this.tag) return
    const point = this.anchor ? this.projected.copy(this.anchor).project(this.camera) : null
    const visible = point && Math.abs(point.z) < 1 && Math.abs(point.x) <= 1 && Math.abs(point.y) <= 1
    this.tag.style.visibility = visible ? 'visible' : 'hidden'
    if (!visible) return
    const x = ((point.x + 1) / 2) * this.width
    const y = ((1 - point.y) / 2) * this.height
    this.tag.style.transform = `translate(${x}px, ${y}px) translate(-50%, -100%)`
  }

  useCamera(mode, previous) {
    const target = this.controls.target
    this.controls.enableDamping = false
    this.controls.update()
    this.arm = null
    if (previous === 'walk') this.leaveWalk()
    if (this.isoGoal !== null) this.isoAngle = this.isoGoal
    this.isoGoal = null
    const iso = mode === 'isometric'
    Object.assign(this.controls, { enableDamping: !iso, minPolarAngle: iso ? ISO_POLAR : 0, maxPolarAngle: iso ? ISO_POLAR : ORBIT_POLAR })
    if (iso) {
      this.perspectiveOffset = this.perspective.position.clone().sub(target)
      this.camera = this.isometric
      this.placeIsometric()
    } else {
      this.camera = this.perspective
      if (previous === 'isometric' && this.perspectiveOffset) this.perspective.position.copy(target).add(this.perspectiveOffset)
    }
    if (mode === 'walk') this.enterWalk()
    this.controls.object = this.camera
    this.resize()
  }

  enterWalk() {
    this.orbitPose = { target: this.controls.target.clone(), position: this.perspective.position.clone() }
    this.flight = null
    this.perspective.position.copy(this.walkStart)
    this.controls.target.copy(this.walkStart).add(new THREE.Vector3(0, 0, -WALK_LOOK))
    this.perspective.lookAt(this.controls.target)
    Object.assign(this.controls, {
      enableZoom: false,
      enablePan: false,
      rotateSpeed: WALK_TURN,
      minPolarAngle: WALK_POLAR[0],
      maxPolarAngle: WALK_POLAR[1],
    })
  }

  leaveWalk() {
    this.keys.clear()
    this.flight = null
    this.controls.target.copy(this.orbitPose.target)
    this.perspective.position.copy(this.orbitPose.position)
    Object.assign(this.controls, { enableZoom: true, enablePan: true, rotateSpeed: 1, minPolarAngle: 0, maxPolarAngle: ORBIT_POLAR })
  }

  walk(delta) {
    const position = this.perspective.position
    const look = this.perspective.getWorldDirection(new THREE.Vector3())
    const ahead = new THREE.Vector3(look.x, 0, look.z).normalize()
    const side = new THREE.Vector3(-ahead.z, 0, ahead.x)
    const move = new THREE.Vector3()
    for (const code of this.keys) {
      const step = WALK_KEYS[code]
      if (step) move.addScaledVector(side, step[0]).addScaledVector(ahead, step[1])
    }
    if (move.lengthSq() > 0) {
      const run = RUN_KEYS.some((code) => this.keys.has(code))
      move.normalize().multiplyScalar((run ? RUN_SPEED : WALK_SPEED) * delta)
      const stuck = this.blockedAt(position.x, position.z)
      if (stuck || !this.blockedAt(position.x + move.x, position.z)) position.x += move.x
      if (stuck || !this.blockedAt(position.x, position.z + move.z)) position.z += move.z
    }
    const { area } = this.obstacles
    position.x = THREE.MathUtils.clamp(position.x, area.min.x + WALK_RADIUS, area.max.x - WALK_RADIUS)
    position.z = THREE.MathUtils.clamp(position.z, area.min.z + WALK_RADIUS, area.max.z - WALK_RADIUS)
    position.y = WALK_EYE
    this.controls.target.copy(position).addScaledVector(look, WALK_LOOK)
  }

  placeIsometric() {
    this.isometric.position.setFromSphericalCoords(this.sphere.radius * 3, ISO_POLAR, this.isoAngle).add(this.controls.target)
    this.isometric.lookAt(this.controls.target)
  }

  turnIsometric(delta) {
    this.isoAngle += (this.isoGoal - this.isoAngle) * (1 - Math.pow(1 - LERP, delta * 60))
    if (Math.abs(this.isoGoal - this.isoAngle) < 0.001) {
      this.isoAngle = this.isoGoal
      this.isoGoal = null
    }
    this.placeIsometric()
  }

  focus(key) {
    if (!this.model) return
    if (key === 'overview' && this.store.get().camera === 'walk') this.store.set({ camera: 'perspective' })
    const goal = this.focusGoal(key)
    if (!goal) return
    if (this.store.get().camera === 'walk') {
      const { area } = this.obstacles
      goal.position.x = THREE.MathUtils.clamp(goal.position.x, area.min.x + WALK_RADIUS, area.max.x - WALK_RADIUS)
      goal.position.z = THREE.MathUtils.clamp(goal.position.z, area.min.z + WALK_RADIUS, area.max.z - WALK_RADIUS)
      goal.position.y = WALK_EYE
    } else if (this.camera === this.perspective) {
      this.reach(goal.position, goal.target, this.clearance(goal.target, goal.position))
    }
    this.flight = goal
    this.store.set({ focus: key })
  }

  focusGoal(key) {
    if (key === 'overview') {
      const radius = this.sphere.radius * 0.8
      return this.goal(this.sphere.center, OVERVIEW_DIRECTION.clone().multiplyScalar(this.fitDistance(radius)), radius)
    }
    const zone = ZONES[key]
    if (zone) {
      const anchor = this.model.getObjectByName(zone.node).getWorldPosition(new THREE.Vector3())
      const target = anchor.clone().add(new THREE.Vector3(...zone.target))
      const camera = anchor.clone().add(new THREE.Vector3(...zone.camera))
      return this.goal(target, camera.sub(target), ZONE_RADIUS)
    }
    const node = this.model.getObjectByName(key)
    if (!node) return null
    const box = new THREE.Box3().setFromObject(node)
    const sphere = box.getBoundingSphere(new THREE.Sphere())
    const radius = Math.max(sphere.radius, 0.6)
    const frame = radius * FOCUS_MARGIN
    const distance = Math.max(this.fitDistance(frame), 2.5)
    if (box.max.y >= UNDER_ROOF || radius > ZONE_RADIUS) return this.goal(sphere.center, this.viewDirection().multiplyScalar(distance), frame)
    const walkwayX = this.model.getObjectByName('Zone_Walkway').getWorldPosition(new THREE.Vector3()).x
    const away = walkwayX - sphere.center.x
    const side = Math.abs(away) < WALKWAY_HALF_WIDTH ? 0 : Math.sign(away)
    const offset = new THREE.Vector3(side * 0.8, 0, 0.6).normalize().multiplyScalar(distance)
    offset.y = THREE.MathUtils.clamp(sphere.center.y + 0.4, EYE_MIN, EYE_MAX) - sphere.center.y
    return this.goal(sphere.center, offset, frame)
  }

  goal(target, offset, radius) {
    return {
      target: target.clone(),
      position: target.clone().add(offset),
      zoom: this.sphere.radius / radius,
    }
  }

  viewDirection() {
    const direction = this.perspective.position.clone().sub(this.controls.target).normalize()
    direction.y = Math.max(direction.y, 0.35)
    return direction.normalize()
  }

  fitDistance(radius) {
    const vertical = THREE.MathUtils.degToRad(this.perspective.fov) / 2
    const horizontal = Math.atan(Math.tan(vertical) * this.perspective.aspect)
    return radius / Math.sin(Math.min(vertical, horizontal))
  }

  fly(delta) {
    const k = 1 - Math.pow(1 - LERP, delta * 60)
    const { target, position, zoom } = this.flight
    this.controls.target.lerp(target, k)
    let done = this.controls.target.distanceTo(target) < 0.005
    if (this.camera === this.perspective) {
      this.perspective.position.lerp(position, k)
      done = done && this.perspective.position.distanceTo(position) < 0.005
    } else {
      this.isometric.zoom += (zoom - this.isometric.zoom) * k
      this.isometric.updateProjectionMatrix()
      this.placeIsometric()
      done = done && Math.abs(zoom - this.isometric.zoom) < 0.001
    }
    if (done) this.flight = null
  }

  resize() {
    const width = this.container.clientWidth
    const height = this.container.clientHeight
    if (!width || !height) return
    const aspect = width / height
    this.width = width
    this.height = height
    this.renderer.setSize(width, height)
    this.perspective.aspect = aspect
    this.perspective.updateProjectionMatrix()
    const half = this.sphere.radius / Math.min(aspect, 1)
    Object.assign(this.isometric, { left: -half * aspect, right: half * aspect, top: half, bottom: -half })
    this.isometric.updateProjectionMatrix()
  }

  keepClear() {
    const target = this.controls.target
    this.arm = this.camera.position.distanceTo(target)
    this.reach(this.camera.position, target, this.clearance(target, this.camera.position))
    this.held = this.camera.position.distanceTo(target)
  }

  restoreArm() {
    const target = this.controls.target
    const distance = this.camera.position.distanceTo(target)
    if (Math.abs(distance - this.held) > this.held * ARM_TOLERANCE) this.arm = distance
    this.reach(this.camera.position, target, this.arm)
  }

  clearance(target, position) {
    const direction = position.clone().sub(target)
    const length = direction.length()
    this.blocker.set(target, direction.divideScalar(length))
    this.blocker.far = length
    this.blocker.layers.mask = this.camera.layers.mask
    const hit = this.blocker.intersectObjects(this.solids, false)[0]
    return hit ? Math.max(hit.distance - CAMERA_MARGIN, hit.distance / 2) : length
  }

  reach(position, target, distance) {
    position.sub(target).setLength(distance).add(target)
  }

  frame(time) {
    this.timer.update(time)
    const delta = THREE.MathUtils.clamp(this.timer.getDelta(), 0, 0.1)
    const mode = this.store.get().camera
    if (this.flight) this.fly(delta)
    else if (mode === 'walk') this.walk(delta)
    else if (this.arm) this.restoreArm()
    if (this.isoGoal !== null) this.turnIsometric(delta)
    this.animate(delta)
    this.controls.update()
    if (mode === 'perspective') this.keepClear()
    if (this.camera.position.y < FLOOR_CLEARANCE) this.camera.position.y = FLOOR_CLEARANCE
    this.renderer.render(this.scene, this.camera)
    this.updateTag()
  }

  animate(delta) {
    const state = this.store.get()
    this.weather.uTime.value = this.timer.getElapsed()
    this.weather.uWind.value += (state.wind - this.weather.uWind.value) * (1 - Math.exp(-delta / WIND_EASE))
    for (const [name, fan] of this.fans) {
      const goal = (FAN_RPM[state.fans[name]] * TAU) / 60
      fan.spin += (goal - fan.spin) * (1 - Math.exp(-delta / FAN_EASE))
      fan.joint.rotation.y = (fan.joint.rotation.y - fan.spin * delta) % TAU
    }
  }

  dispose() {
    this.disposed = true
    this.renderer.setAnimationLoop(null)
    this.unsubscribe()
    this.resizeObserver.disconnect()
    this.renderer.domElement.removeEventListener('pointerdown', this.onPointerDown)
    this.renderer.domElement.removeEventListener('pointerup', this.onPointerUp)
    window.removeEventListener('keydown', this.onKeyDown)
    window.removeEventListener('keyup', this.onKeyUp)
    window.removeEventListener('blur', this.onBlur)
    this.controls.dispose()
    this.timer.dispose()
    this.scene.traverse((object) => {
      if (!object.isMesh) return
      object.geometry.dispose()
      object.customDepthMaterial?.dispose()
      for (const material of [].concat(object.material)) {
        for (const value of Object.values(material)) if (value?.isTexture) value.dispose()
        material.dispose()
      }
    })
    this.envMap.dispose()
    this.renderer.dispose()
    this.renderer.domElement.remove()
  }
}
