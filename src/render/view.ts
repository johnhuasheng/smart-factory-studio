import * as T from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import { TransformControls } from 'three/examples/jsm/controls/TransformControls.js'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { model, parcel, pose, batch } from './models'
import { environment } from './environment'
import { read, ui, select, edit, snapPosition, notice } from '../state'
import { radians, type Device, type V3 } from '../core/types'
import { meta } from '../core/catalog'
const prototypes = new Map<string, T.Group>()
function deviceModel(kind: string) {
  let original = prototypes.get(kind)
  if (!original) {
    original = model(kind)
    prototypes.set(kind, original)
  }
  let g = original.clone(true)
  if (kind === 'lamp') {
    let lens = g.getObjectByName('signal-lens') as T.Mesh<
      T.BufferGeometry,
      T.MeshStandardMaterial
    >
    lens.material = lens.material.clone()
  }
  if (kind === 'belt' || kind === 'roller') {
    const lod = new T.LOD(),
      root = new T.Group(),
      coarse = new T.Group()
    lod.addLevel(g, 0)
    // Remove individual roller grooves and bolt sets when the device occupies few pixels.
    for (const child of g.children) {
      if (child instanceof T.InstancedMesh && child.count >= 6) continue
      coarse.add(child.clone())
    }
    if (kind === 'roller') {
      const top = new T.Mesh(
        new T.BoxGeometry(3.98, 0.13, 1),
        new T.MeshStandardMaterial({
          color: 0x88949a,
          metalness: 0.55,
          roughness: 0.5,
        }),
      )
      top.position.y = 0.85
      coarse.add(top)
    }
    lod.addLevel(coarse, 41, 0.12)
    root.add(lod)
    return root
  }
  return g
}
const loaded = new Map<string, Promise<T.Object3D>>()
export const thumbnails = new Map<string, string>()
let thumbs: T.WebGLRenderer | undefined, ts: T.Scene, tc: T.OrthographicCamera
export function thumb(kind: string) {
  if (thumbnails.has(kind)) return thumbnails.get(kind)!
  if (!thumbs) {
    thumbs = new T.WebGLRenderer({
      antialias: true,
      alpha: true,
      preserveDrawingBuffer: true,
    })
    thumbs.setSize(210, 112)
    thumbs.setClearColor(0, 0)
    ts = new T.Scene()
    ts.add(new T.HemisphereLight(0xf2f7ff, 0x8695a3, 2.5))
    let l = new T.DirectionalLight(0xffe9d4, 3)
    l.position.set(-3, 6, 4)
    ts.add(l)
    tc = new T.OrthographicCamera(-2, 2, 1, -1, 0.01, 100)
  }
  let o = model(kind)
  ts.add(o)
  o.updateMatrixWorld(true)
  let bounds = new T.Box3().setFromObject(o),
    mid = bounds.getCenter(new T.Vector3())
  let size = bounds.getSize(new T.Vector3())
  let r = Math.max(
    size.y * 0.62 + size.z * 0.19 + size.x * 0.14,
    (size.x * 0.81 + size.z * 0.66) * 0.31,
    0.18,
  )
  tc.left = (-r * 210) / 112
  tc.right = -tc.left
  tc.top = r
  tc.bottom = -r
  tc.position.copy(mid).add(new T.Vector3(4.2, 3.2, 5.8))
  tc.lookAt(mid)
  tc.updateProjectionMatrix()
  thumbs.render(ts, tc)
  let url = thumbs.domElement.toDataURL()
  ts.remove(o)
  thumbnails.set(kind, url)
  return url
}
export class Viewport {
  r: T.WebGLRenderer
  s = new T.Scene()
  cam: T.OrthographicCamera
  persp = new T.PerspectiveCamera(68, 1, 0.05, 300)
  orbit: OrbitControls
  gizmo: TransformControls
  env = environment()
  grid: T.GridHelper
  sun = new T.DirectionalLight(0xffeed6, 2.8)
  world = new T.Group()
  objects = new Map<string, T.Group>()
  parts = new Map<number, T.Group>()
  highlights = new T.Group()
  labels: HTMLDivElement[] = []
  ray = new T.Raycaster()
  pointer = new T.Vector2()
  rev = -1
  lastSel = ''
  lastView = -1
  lastFocus = -1
  lastQ = ''
  lastLight: boolean | undefined
  raf = 0
  observer: ResizeObserver
  keys = new Set<string>()
  stamp = performance.now()
  count = 0
  last = performance.now()
  moved = false
  start = [0, 0]
  dragStart: Device | undefined
  room: T.WebGLRenderTarget
  dirty = true
  off: () => void
  lost = false
  lastFrameRef: unknown
  constructor(public host: HTMLDivElement) {
    this.r = new T.WebGLRenderer({
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    })
    host.append(this.r.domElement)
    this.r.domElement.tabIndex = 0
    this.r.domElement.setAttribute('aria-label', '3D 工厂场景')
    this.r.shadowMap.enabled = true
    this.r.shadowMap.type = T.PCFShadowMap
    this.r.toneMapping = T.ACESFilmicToneMapping
    this.r.toneMappingExposure = 0.94
    this.cam = new T.OrthographicCamera(-10, 10, 8, -8, 0.05, 300)
    this.orbit = new OrbitControls(this.cam, this.r.domElement)
    this.orbit.enableDamping = true
    this.orbit.dampingFactor = 0.15
    this.orbit.maxPolarAngle = Math.PI * 0.488
    this.orbit.minZoom = 0.35
    this.orbit.maxZoom = 9
    this.orbit.addEventListener('change', () => {
      this.dirty = true
    })
    this.gizmo = new TransformControls(this.cam, this.r.domElement)
    this.gizmo.setSize(0.72)
    this.s.add(this.gizmo.getHelper())
    this.gizmo.addEventListener('dragging-changed', (e) => {
      this.orbit.enabled = !e.value && read().view !== 'walk'
      this.moved = true
      if (e.value)
        this.dragStart = structuredClone(
          read().project.devices.find((d) => d.id === read().sel[0]),
        )
      else this.commit()
    })
    this.gizmo.addEventListener('change', () => (this.dirty = true))
    let pm = new T.PMREMGenerator(this.r),
      room = new RoomEnvironment()
    this.room = pm.fromScene(room, 0.045)
    this.s.environment = this.room.texture
    this.s.environmentIntensity = 0.44
    room.dispose()
    pm.dispose()
    this.s.add(new T.HemisphereLight(0xe4f0ff, 0x687781, 1.18), this.sun)
    this.sun.position.set(-8, 17, 9)
    this.sun.castShadow = true
    Object.assign(this.sun.shadow.camera, {
      left: -14,
      right: 14,
      top: 13,
      bottom: -13,
      far: 65,
    })
    this.sun.shadow.bias = -0.00025
    this.sun.shadow.normalBias = 0.015
    let floor = new T.Mesh(
      new T.PlaneGeometry(300, 300),
      new T.MeshStandardMaterial({ color: 0x202a34, roughness: 0.95 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.position.y = -0.326
    floor.receiveShadow = true
    this.s.add(floor)
    this.grid = new T.GridHelper(220, 220, 0x58636e, 0x404c57)
    this.grid.position.y = -0.321
    this.s.add(this.grid, this.env.base, this.world, this.highlights)
    this.r.domElement.addEventListener('pointerdown', this.down)
    this.r.domElement.addEventListener('pointerup', this.up)
    this.r.domElement.addEventListener('pointermove', this.look)
    this.r.domElement.addEventListener('dblclick', this.dbl)
    this.r.domElement.addEventListener('keydown', this.keydown)
    window.addEventListener('keyup', this.keyup)
    this.r.domElement.addEventListener('webglcontextlost', this.contextLost)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(host)
    this.off = readStoreChanges(() => (this.dirty = true))
    this.resize()
    this.loop()
  }
  get camera() {
    return read().view === 'walk' ? this.persp : this.cam
  }
  resize() {
    let w = this.host.clientWidth,
      h = this.host.clientHeight
    if (!w || !h) return
    this.r.setSize(w, h)
    let aspect = w / h,
      half = Math.max(5.55, 10.1 / aspect)
    this.cam.left = -half * aspect
    this.cam.right = half * aspect
    this.cam.top = half
    this.cam.bottom = -half
    this.cam.updateProjectionMatrix()
    this.persp.aspect = aspect
    this.persp.updateProjectionMatrix()
    this.dirty = true
  }
  point(clientX: number, clientY: number) {
    let rect = this.r.domElement.getBoundingClientRect()
    this.pointer.set(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      (-(clientY - rect.top) / rect.height) * 2 + 1,
    )
    this.ray.setFromCamera(this.pointer, this.camera)
  }
  ground(x: number, y: number): V3 {
    this.point(x, y)
    let v = new T.Vector3()
    this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), v)
    return v.toArray() as V3
  }
  down = (e: PointerEvent) => {
    this.start = [e.clientX, e.clientY]
    this.moved = !!this.gizmo.axis
    this.r.domElement.focus({ preventScroll: true })
  }
  look = (e: PointerEvent) => {
    if (read().view !== 'walk' || (e.buttons & 1) === 0) return
    let rotation = new T.Euler().setFromQuaternion(this.persp.quaternion, 'YXZ')
    rotation.y -= e.movementX * 0.004
    rotation.x = T.MathUtils.clamp(rotation.x - e.movementY * 0.004, -1.4, 1.4)
    this.persp.quaternion.setFromEuler(rotation)
    let dir = this.persp.getWorldDirection(new T.Vector3())
    this.orbit.target.copy(this.persp.position).addScaledVector(dir, 4)
    this.dirty = true
  }
  up = (e: PointerEvent) => {
    if (
      e.button !== 0 ||
      this.moved ||
      Math.hypot(e.clientX - this.start[0], e.clientY - this.start[1]) > 4
    )
      return
    this.point(e.clientX, e.clientY)
    let hit = this.ray.intersectObjects(
      [...this.objects.values(), ...this.parts.values()].filter(
        (o) => o.visible,
      ),
      true,
    )[0]
    let o: T.Object3D | null = hit?.object
    while (o && !o.userData.device) o = o.parent
    select(o?.userData.device ?? '', e.shiftKey || e.ctrlKey)
  }
  dbl = () => {
    if (read().sel.length) ui({ focus: read().focus + 1 })
  }
  keydown = (e: KeyboardEvent) => {
    if (
      read().view === 'walk' &&
      [
        'w',
        's',
        'a',
        'd',
        'arrowup',
        'arrowdown',
        'arrowleft',
        'arrowright',
      ].includes(e.key.toLowerCase())
    ) {
      e.preventDefault()
      this.keys.add(e.key.toLowerCase())
    }
  }
  keyup = (e: KeyboardEvent) => {
    this.keys.delete(e.key.toLowerCase())
  }
  contextLost = (e: Event) => {
    e.preventDefault()
    this.lost = true
    notice('WebGL context lost · 请重新加载场景')
  }
  commit() {
    let d = this.dragStart,
      o = this.gizmo.object,
      s = read()
    if (!d || !o) return
    let pos = o.position.toArray() as V3,
      yaw = (o.rotation.y * 180) / Math.PI,
      scale = o.scale.toArray() as V3
    if (s.snap && s.tool === 'translate')
      pos = snapPosition({ ...d, pos, yaw }, s.project)
    edit((p) => {
      for (let n of p.devices.filter(
        (n) => s.sel.includes(n.id) && !n.locked,
      )) {
        let offset = n.pos.map(
          (v, i) => ((v - d.pos[i]) * scale[i]) / d.scale[i],
        )
        let a = radians(yaw - d.yaw)
        n.pos = [
          pos[0] + offset[0] * Math.cos(a) + offset[2] * Math.sin(a),
          pos[1] + offset[1],
          pos[2] - offset[0] * Math.sin(a) + offset[2] * Math.cos(a),
        ]
        n.yaw += yaw - d.yaw
        n.scale = n.scale.map((v, i) =>
          Math.max(0.1, (v * scale[i]) / d.scale[i]),
        ) as V3
      }
    })
    this.dragStart = undefined
  }
  resetCamera() {
    let s = read(),
      v = s.view,
      origin = new T.Vector3(0, 0.64, 0.58)
    this.orbit.enabled = v !== 'walk'
    if (v === 'walk') {
      this.persp.position.set(0, 1.72, 6.8)
      this.persp.lookAt(0, 1.4, -2)
      this.orbit.object = this.persp
      this.orbit.target.set(0, 1.4, -2)
      this.r.domElement.focus()
    } else {
      this.orbit.object = this.cam
      this.orbit.target.copy(origin)
      this.cam.zoom = 1
      let vec =
        v === 'top'
          ? [0, 22, 0.001]
          : v === 'front'
            ? [0, 3, 22]
            : [12.5, 12.5, 18]
      this.cam.position.copy(origin).add(new T.Vector3(...(vec as V3)))
      this.cam.lookAt(origin)
      this.cam.updateProjectionMatrix()
    }
    this.orbit.update()
    this.gizmo.camera = this.camera
    this.dirty = true
  }
  build() {
    let s = read()
    this.env.setMarking(s.project.scenario)
    this.gizmo.detach()
    for (let o of this.world.children)
      o.traverse((child) => {
        if (child instanceof T.InstancedMesh) child.dispose()
      })
    this.world.clear()
    this.objects.clear()
    this.parts.clear()
    for (let d of s.project.devices) {
      let o = meta(d.kind).cat === 4 ? new T.Group() : deviceModel(d.kind)
      o.userData.device = d.id
      o.position.fromArray(d.pos)
      o.rotation.y = radians(d.yaw)
      o.scale.fromArray(d.scale)
      o.visible = !d.hidden
      this.objects.set(d.id, o)
      this.world.add(o)
      let assetUrl =
        d.model ||
        (d.kind === 'cabinet'
          ? import.meta.env.BASE_URL + 'models/control-cabinet.glb'
          : '')
      if (assetUrl) {
        let asset = loaded.get(assetUrl)
        if (!asset) {
          asset = new GLTFLoader().loadAsync(assetUrl).then((r) => r.scene)
          loaded.set(assetUrl, asset)
        }
        asset
          .then((a) => {
            if (this.objects.get(d.id) !== o) return
            o.clear()
            o.add(a.clone(true))
            this.dirty = true
          })
          .catch(() => notice('GLB load failed'))
      }
      if (d.kind === 'robot') pose(o, d.joints)
    }
    this.lastSel = '!'
    this.lastFrameRef = null
    this.dirty = true
  }
  selection() {
    let s = read()
    this.gizmo.detach()
    for (let line of this.highlights.children) {
      if (line instanceof T.Line) {
        line.geometry.dispose()
        line.material.dispose()
      }
    }
    this.highlights.clear()
    this.labels.forEach((e) => e.remove())
    this.labels = []
    for (let id of s.sel) {
      let d = s.project.devices.find((d) => d.id === id),
        o = this.objects.get(id)
      if (!d || !o || !o.visible) continue
      let c = meta(d.kind),
        w = (c.length * d.scale[0]) / 2 + 0.12,
        h = (c.width * d.scale[2]) / 2 + 0.14
      let points = [
        [-w, -h],
        [w, -h],
        [w, h],
        [-w, h],
        [-w, -h],
      ].map(([x, z]) => new T.Vector3(x, 0.036, z))
      let geo = new T.BufferGeometry().setFromPoints(points),
        line = new T.Line(geo, new T.LineBasicMaterial({ color: 0xffac5c }))
      line.position.fromArray(d.pos)
      line.rotation.y = radians(d.yaw)
      this.highlights.add(line)
      if (s.sel[0] === id) {
        let label = document.createElement('div')
        label.className = 'scene-label'
        label.textContent = d.id
        this.host.append(label)
        this.labels.push(label)
        if (
          !d.locked &&
          ['translate', 'rotate', 'scale'].includes(s.tool) &&
          s.run !== 'running'
        ) {
          this.gizmo.setMode(s.tool as 'translate' | 'rotate' | 'scale')
          this.gizmo.showX = s.tool !== 'rotate'
          this.gizmo.showY = true
          this.gizmo.showZ = s.tool !== 'rotate'
          this.gizmo.setTranslationSnap(s.snap ? 0.25 : null)
          this.gizmo.setRotationSnap(s.snap ? Math.PI / 12 : null)
          this.gizmo.attach(o)
        }
      }
    }
    this.dirty = true
  }
  loop = () => {
    this.raf = requestAnimationFrame(this.loop)
    if (this.lost) return
    let state = read(),
      now = performance.now(),
      dt = Math.min(0.08, (now - this.last) / 1000)
    this.last = now
    if (this.rev !== state.rev) {
      this.rev = state.rev
      this.build()
    }
    let key = [state.sel.join(), state.tool, state.snap, state.run].join('/')
    if (key !== this.lastSel) {
      this.lastSel = key
      this.selection()
    }
    if (this.lastView !== state.viewRev) {
      this.lastView = state.viewRev
      this.resetCamera()
    }
    if (this.lastFocus !== state.focus) {
      if (this.lastFocus >= 0) {
        let o = this.objects.get(state.sel[0])
        if (o) {
          let at = o.position.clone().add(new T.Vector3(0, 0.8, 0)),
            delta = at.clone().sub(this.orbit.target)
          this.camera.position.add(delta)
          this.orbit.target.copy(at)
          this.cam.zoom = 1.65
          this.cam.updateProjectionMatrix()
        }
      }
      this.lastFocus = state.focus
    }
    if (this.lastQ !== state.quality) {
      let q = ['low', 'medium', 'high', 'ultra'].indexOf(state.quality)
      this.r.setPixelRatio(Math.min(devicePixelRatio, [0.85, 1, 1.5, 2][q]))
      this.r.shadowMap.enabled = q > 0
      this.sun.shadow.mapSize.setScalar(q > 1 ? 2048 : 1024)
      this.sun.shadow.map?.dispose()
      this.sun.shadow.map = null
      this.lastQ = state.quality
      this.resize()
    }
    if (this.lastLight !== state.light) {
      this.lastLight = state.light
      this.s.background = new T.Color(state.light ? 0xa7b2bb : 0x252e38)
      this.s.fog = new T.FogExp2(state.light ? 0xa7b2bb : 0x252e38, 0.022)
    }
    this.grid.visible = state.grid
    this.env.fence.visible = state.fences
    this.env.walls.visible = state.walls
    this.env.roof.visible = state.roof
    if (state.view === 'walk' && this.keys.size) {
      let forward = new T.Vector3()
      this.persp.getWorldDirection(forward)
      forward.y = 0
      forward.normalize()
      let right = forward.clone().cross(new T.Vector3(0, 1, 0))
      let move = new T.Vector3()
      for (let k of this.keys) {
        if (['w', 'arrowup'].includes(k)) move.add(forward)
        if (['s', 'arrowdown'].includes(k)) move.sub(forward)
        if (['a', 'arrowleft'].includes(k)) move.sub(right)
        if (['d', 'arrowright'].includes(k)) move.add(right)
      }
      move.multiplyScalar(dt * 4)
      this.persp.position.add(move)
      this.orbit.target.add(move)
      this.dirty = true
    }
    if (state.view !== 'walk') this.orbit.update()
    let f = state.frame
    if (f !== this.lastFrameRef) {
      this.lastFrameRef = f
      let ids = new Set(f.parts.map((p) => p.id))
      for (let [id, o] of this.parts)
        if (!ids.has(id)) {
          this.world.remove(o)
          this.parts.delete(id)
        }
      for (let p of f.parts) {
        let o = this.parts.get(p.id)
        if (!o || o.userData.packed !== p.packed) {
          if (o) this.world.remove(o)
          o = new T.Group()
          parcel(o, p.kind, p.color, p.packed)
          batch(o)
          o.userData.packed = p.packed
          this.world.add(o)
          this.parts.set(p.id, o)
        }
        if (p.origin) {
          let device = state.project.devices.find((d) => d.id === p.origin)
          if (device) {
            o.visible = !device.hidden
            o.scale.fromArray(device.scale)
            o.userData.device = device.id
          }
        }
        o.position.fromArray(p.pos)
        o.quaternion.fromArray(p.rot)
      }
      for (let d of state.project.devices) {
        let o = this.objects.get(d.id)
        if (!o) continue
        if (d.kind === 'turntable') {
          let disc = o.getObjectByName('disc')
          if (disc) disc.rotation.y = (f.uptime[d.id] ?? 0) * d.speed
        }
        if (d.kind === 'lamp') {
          let lens = o.getObjectByName('signal-lens') as
            T.Mesh<T.BufferGeometry, T.MeshStandardMaterial> | undefined
          if (lens)
            lens.material.emissiveIntensity = f.signals[d.output] ? 2 : 0
        }
      }
      for (let [id, j] of Object.entries(f.arms)) {
        let o = this.objects.get(id)
        if (o) pose(o, j)
      }
      for (let [id, val] of Object.entries(f.actions)) {
        let o = this.objects.get(id)
        if (!o) continue
        let rod = o.getObjectByName('rod')
        if (rod) rod.position.z = val * 0.65
        let ram = o.getObjectByName('ram')
        if (ram) ram.position.y = -0.17 * val
        let jawL = o.getObjectByName('jaw-l'),
          jawR = o.getObjectByName('jaw-r')
        if (jawL && jawR) {
          jawL.position.x = -0.3 + 0.11 * val
          jawR.position.x = 0.3 - 0.11 * val
        }
        let shaft = o.getObjectByName('shaft')
        if (shaft) shaft.rotation.x = (f.uptime[id] ?? 0) * 10
        let h = f.heads[id],
          head = o.getObjectByName('head')
        if (h && head) head.position.set(h[0], h[1] + 0.24, h[2])
        if (state.project.devices.find((d) => d.id === id)?.kind === 'lift')
          o.position.y =
            (state.project.devices.find((d) => d.id === id)?.pos[1] ?? 0) + val
      }
      this.dirty = true
    }
    if (this.dirty) {
      this.dirty = false
      this.r.render(this.s, this.camera)
      this.count++
      this.host.dataset.drawCalls = String(this.r.info.render.calls)
      this.host.dataset.triangles = String(this.r.info.render.triangles)
      let o = this.objects.get(state.sel[0])
      if (this.labels[0] && o) {
        let pos = o.position
          .clone()
          .add(new T.Vector3(0, 1.5, 0))
          .project(this.camera)
        let el = this.labels[0]
        el.style.left = ((pos.x + 1) / 2) * 100 + '%'
        el.style.top = ((1 - pos.y) / 2) * 100 + '%'
        el.style.display =
          Math.abs(pos.x) < 0.97 && Math.abs(pos.y) < 0.94 ? '' : 'none'
      }
    }
    if (now - this.stamp > 1200) {
      ui({ fps: Math.round((this.count * 1000) / (now - this.stamp)) })
      this.stamp = now
      this.count = 0
    }
  }
  dispose() {
    cancelAnimationFrame(this.raf)
    this.off()
    this.observer.disconnect()
    this.orbit.dispose()
    this.gizmo.dispose()
    window.removeEventListener('keyup', this.keyup)
    this.room.dispose()
    this.r.dispose()
    this.host.replaceChildren()
  }
}
import { useStore } from '../state'
function readStoreChanges(fn: () => void) {
  return useStore.subscribe((s, p) => {
    if (
      s.project !== p.project ||
      s.light !== p.light ||
      s.quality !== p.quality ||
      s.grid !== p.grid ||
      s.walls !== p.walls ||
      s.roof !== p.roof ||
      s.fences !== p.fences ||
      s.focus !== p.focus
    )
      fn()
  })
}
