import R from '@dimforge/rapier3d-compat'
import { PLC } from './plc'
import { meta } from './catalog'
import {
  at,
  local,
  radians,
  blankFrame,
  type Project,
  type Frame,
  type Part,
  type Device,
  type V3,
  type Signal,
} from './types'
import { ik, fk } from './arm'
export const DT = 1 / 60
type Work = {
  origin?: string
  diverter?: Device
  handled?: string
  id: number
  kind: string
  color: number
  body: R.RigidBody
  packed: boolean
  worked: boolean
  sorted: boolean
  stored: boolean
  held: string
}
type Arm = { part: Work; time: number; from: V3; start: V3; grasped: boolean }
export class Engine {
  world: R.World
  plc = new PLC()
  frame: Frame = blankFrame()
  work: Work[] = []
  seq = 0
  manual: Signal = {}
  ages: Record<string, number> = {}
  arms = new Map<string, Arm>()
  lastOut = 0
  lastBucket = 0
  jobs = new Map<string, { part: Work; elapsed: number; from: V3; to: V3 }>()
  beds: Device[]
  inputs: Device[]
  machines: Device[]
  floors = new Map<string, R.RigidBody>()
  pistons = new Map<string, R.RigidBody>()
  counts: Record<string, number> = {}
  constructor(public p: Project) {
    this.world = new R.World({ x: 0, y: -9.81, z: 0 })
    this.world.timestep = DT
    this.beds = p.devices.filter(
      (d) => meta(d.kind).cat === 0 || d.kind === 'turntable',
    )
    this.inputs = p.devices.filter((d) => [2, 5].includes(meta(d.kind).cat))
    this.machines = p.devices.filter((d) => [1, 3].includes(meta(d.kind).cat))
    this.solid([0, -0.12, 0], [200, 0.24, 200], 0)
    for (const d of p.devices) {
      let c = meta(d.kind)
      if (['pusher', 'sorter', 'cylinder'].includes(d.kind)) {
        const point = at(d, 0, 1.12 * d.scale[1], 0.53 * d.scale[2])
        this.pistons.set(
          d.id,
          this.solid(
            point,
            [0.42 * d.scale[0], 0.23 * d.scale[1], 0.07 * d.scale[2]],
            d.yaw,
            true,
          ),
        )
      }
      if (d.kind === 'curve') {
        for (let i = 0; i < 12; i++) {
          let a = ((i + 0.5) * Math.PI) / 24
          let q = at(
            d,
            1.15 * Math.sin(a) * d.scale[0],
            0.85 * d.scale[1],
            1.15 * (1 - Math.cos(a)) * d.scale[2],
          )
          this.solid(
            q,
            [0.23 * d.scale[0], 0.16 * d.scale[1], 1.05 * d.scale[2]],
            d.yaw - (a * 180) / Math.PI,
          )
        }
      } else if (this.beds.includes(d)) {
        this.floors.set(
          d.id,
          this.solid(
            at(d, 0, 0.85 * d.scale[1], 0),
            [c.length * d.scale[0], 0.16 * d.scale[1], c.width * d.scale[2]],
            d.yaw,
            d.kind === 'lift',
          ),
        )
      } else if (c.cat === 4) {
        this.spawn(
          d.kind,
          at(d, 0, (d.kind === 'pallet' ? 0.09 : 0.205) * d.scale[1], 0),
          d,
        )
      } else if (
        [
          'cabinet',
          'robot',
          'hmi',
          'button',
          'estop',
          'lamp',
          'motor',
          'gripper',
          'pusher',
          'cylinder',
          'photo',
          'prox',
          'color',
          'limit',
          'sorter',
          'weight',
        ].includes(d.kind)
      ) {
        this.solid(
          at(d, 0, 0.3 * d.scale[1], 0),
          [
            Math.min(c.length, 0.65) * d.scale[0],
            0.6 * d.scale[1],
            Math.min(c.width, 0.45) * d.scale[2],
          ],
          d.yaw,
        )
      } else if (c.cat === 3) {
        for (let z of [-0.8, 0.8])
          this.solid(
            at(d, 0, 0.5 * d.scale[1], z * d.scale[2]),
            [0.12 * d.scale[0], d.scale[1], 0.12 * d.scale[2]],
            d.yaw,
          )
      }
    }
    if (p.scenario >= 0) {
      let belt = this.beds[0]
      if (belt) {
        this.spawn('box', at(belt, -0.9, 1.18, 0))
        this.spawn('box', at(belt, 1, 1.18, 0))
      }
    }
    this.log('仿真内核就绪')
    this.snapshot()
  }
  solid(pos: V3, dims: V3, yaw: number, moving = false) {
    let a = radians(yaw) / 2
    let desc = moving
      ? R.RigidBodyDesc.kinematicPositionBased()
      : R.RigidBodyDesc.fixed()
    let b = this.world.createRigidBody(
      desc
        .setTranslation(...pos)
        .setRotation({ x: 0, y: Math.sin(a), z: 0, w: Math.cos(a) }),
    )
    this.world.createCollider(
      R.ColliderDesc.cuboid(dims[0] / 2, dims[1] / 2, dims[2] / 2).setFriction(
        0.65,
      ),
      b,
    )
    return b
  }
  log(message: string, severity: 'info' | 'alarm' = 'info') {
    this.frame.events = [
      { time: this.frame.time, message, severity },
      ...this.frame.events,
    ].slice(0, 100)
  }
  spawn(kind: string, pos: V3, origin?: Device) {
    let size = origin?.scale ?? [1, 1, 1],
      yaw = radians(origin?.yaw ?? 0) / 2
    let b = this.world.createRigidBody(
      R.RigidBodyDesc.dynamic()
        .setTranslation(...pos)
        .setRotation({ x: 0, y: Math.sin(yaw), z: 0, w: Math.cos(yaw) })
        .setLinearDamping(0.12)
        .setAngularDamping(1.8)
        .setCcdEnabled(true),
    )
    let c =
      kind === 'drum'
        ? R.ColliderDesc.cylinder(
            0.2 * size[1],
            0.21 * Math.max(size[0], size[2]),
          )
        : kind === 'pallet'
          ? R.ColliderDesc.cuboid(
              0.55 * size[0],
              0.09 * size[1],
              0.43 * size[2],
            )
          : R.ColliderDesc.cuboid(
              0.24 * size[0],
              0.205 * size[1],
              0.205 * size[2],
            )
    this.world.createCollider(
      c
        .setDensity(kind === 'metal' ? 4 : 1)
        .setFriction(0.55)
        .setRestitution(0.015),
      b,
    )
    let id = ++this.seq
    this.work.push({
      id,
      origin: origin?.id,
      kind,
      color: origin ? (origin.colorCode ?? 0) : (id - 1) % 3,
      body: b,
      packed: false,
      worked: false,
      sorted: false,
      stored: false,
      held: '',
    })
  }
  close() {
    this.world.free()
  }
  snapshot() {
    this.frame.parts = this.work.map((w) => {
      let q = w.body.translation(),
        r = w.body.rotation()
      return {
        origin: w.origin,
        id: w.id,
        kind: w.kind,
        pos: [q.x, q.y, q.z],
        rot: [r.x, r.y, r.z, r.w],
        color: w.color,
        packed: w.packed,
      } as Part
    })
    return this.frame
  }
  tick() {
    let f = this.frame
    f.scans++
    f.time = f.scans * DT
    let live = this.work.filter((w) => !w.stored)
    let inputs: Signal = { RUN: 1, ...this.manual }
    for (let d of this.inputs) {
      if (meta(d.kind).cat !== 2) continue
      let hits = live.filter((w) => {
        let v = w.body.translation(),
          [x, z] = local(d, v.x, v.z)
        const reach = d.range * d.scale[2],
          height = Math.abs(v.y - d.pos[1] - 1.1 * d.scale[1])
        if (d.kind === 'prox')
          return (
            (w.kind === 'metal' || w.kind === 'drum') &&
            Math.hypot(x, z) < reach &&
            height < 0.4
          )
        if (d.kind === 'limit')
          return (
            Math.abs(x) < 0.23 * d.scale[0] &&
            Math.abs(z) < Math.min(reach, 0.32 * d.scale[2]) &&
            height < 0.26
          )
        return (
          Math.abs(x) < (d.kind === 'weight' ? 0.4 : 0.27) * d.scale[0] &&
          z >= -0.11 &&
          z <= reach &&
          height < 0.65
        )
      })
      let w = hits[0]
      inputs[d.input] = +(!!w && (d.kind !== 'color' || w.color === 0))
      inputs[d.id.replace('-', '_') + '_VALUE'] = w
        ? d.kind === 'weight'
          ? w.body.mass()
          : d.kind === 'color'
            ? w.color + 1
            : 1
        : 0
    }
    for (let d of this.p.devices) {
      if (meta(d.kind).cat === 2 || ['button', 'estop'].includes(d.kind))
        continue
      if (this.beds.includes(d)) {
        let m = meta(d.kind)
        inputs[d.input] = +live.some((w) => {
          let q = w.body.translation(),
            [x, z] = local(d, q.x, q.z)
          return (
            Math.abs(x) < (m.length * d.scale[0]) / 2 &&
            Math.abs(z) < (m.width * d.scale[2]) / 2 &&
            Math.abs(q.y - d.pos[1] - 0.93 * d.scale[1]) < 0.5
          )
        })
      } else if (['cabinet', 'hmi'].includes(d.kind)) inputs[d.input] = 1
      else
        inputs[d.input] = +(
          this.jobs.has(d.id) ||
          this.arms.has(d.id) ||
          !!this.plc.memory[d.output]
        )
    }
    for (let sensor of this.inputs) {
      if (
        meta(sensor.kind).cat === 2 &&
        Boolean(inputs[sensor.input]) !== Boolean(f.signals[sensor.input])
      )
        this.log(
          sensor.id +
            ' ' +
            sensor.input +
            (inputs[sensor.input] ? ' ON' : ' OFF'),
        )
    }
    let state = this.plc.scan(this.p.program, inputs, DT)
    f.signals = state.signals
    f.powered = state.powered
    for (let d of this.p.devices) {
      if (f.signals[d.output]) f.uptime[d.id] = (f.uptime[d.id] ?? 0) + DT
    }
    let alarms = this.p.devices
      .filter((d) => d.kind === 'estop' && inputs[d.input])
      .map((d) => d.id + ' 急停')
    if (alarms.length && !f.faults.length) this.log(alarms[0], 'alarm')
    f.faults = alarms
    for (const d of this.beds) {
      let on = !!f.signals[d.output]
      if (d.kind === 'lift') {
        let h = on
          ? (0.5 -
              0.5 *
                Math.cos(
                  ((f.uptime[d.id] ?? 0) * 2 * Math.PI) /
                    Math.max(0.4, d.cycle),
                )) *
            d.range
          : 0
        f.actions[d.id] = h
        this.floors
          .get(d.id)
          ?.setNextKinematicTranslation({
            x: d.pos[0],
            y: d.pos[1] + 0.85 * d.scale[1] + h,
            z: d.pos[2],
          })
      }
      let c = meta(d.kind)
      for (const w of live) {
        if (w.held || w.stored) continue
        let b = w.body,
          q = b.translation(),
          [x, z] = local(d, q.x, q.z),
          a = radians(d.yaw)
        let angle = 0
        if (d.kind === 'curve') {
          let xx = x / d.scale[0],
            zz = z / d.scale[2]
          angle = Math.atan2(xx, 1.15 - zz)
          if (
            angle < -0.06 ||
            angle > Math.PI / 2 + 0.06 ||
            Math.abs(Math.hypot(xx, 1.15 - zz) - 1.15) > 0.54
          )
            continue
        } else if (
          Math.abs(x) > (c.length * d.scale[0]) / 2 + 0.03 ||
          Math.abs(z) > (c.width * d.scale[2]) / 2 + 0.02
        )
          continue
        let top =
          d.pos[1] +
          0.93 * d.scale[1] +
          (d.kind === 'lift' ? (f.actions[d.id] ?? 0) : 0)
        if (q.y < top - 0.04 || q.y > top + 0.32) continue
        let vx = Math.cos(a - angle) * d.speed,
          vz = -Math.sin(a - angle) * d.speed
        if (d.kind === 'turntable') {
          vx = (q.z - d.pos[2]) * d.speed
          vz = -(q.x - d.pos[0]) * d.speed
        }
        if (w.diverter) {
          const diverter = w.diverter,
            [along, across] = local(diverter, q.x, q.z),
            end = diverter.range + 0.22
          if (Math.abs(along) < 0.65 && across < end) {
            let dir = radians(diverter.yaw)
            vx = Math.sin(dir) * 1.3
            vz = Math.cos(dir) * 1.3
          } else w.diverter = undefined
        }
        let v = b.linvel(),
          gain = b.mass() * 0.36
        b.applyImpulse(
          {
            x: ((on ? vx : 0) - v.x) * gain,
            y: 0,
            z: ((on ? vz : 0) - v.z) * gain,
          },
          true,
        )
      }
    }
    for (let d of this.machines) {
      let on = !!f.signals[d.output]
      if (d.kind === 'source') {
        if (on) {
          this.ages[d.id] = (this.ages[d.id] ?? 0) + DT
          if (this.ages[d.id] >= Math.max(0.35, d.cycle) && live.length < 90) {
            this.spawn(d.materialKind ?? 'box', at(d, 0, 1.45 * d.scale[1], 0))
            this.ages[d.id] = 0
          }
        }
        continue
      }
      if (d.kind === 'robot') {
        if (on) this.arm(d, live)
        continue
      }
      if (['packer', 'station', 'stacker'].includes(d.kind)) {
        if (on) this.process(d, live)
        continue
      }
      let ext = f.actions[d.id] ?? 0
      f.actions[d.id] = Math.min(
        1,
        Math.max(
          0,
          ext + ((on ? 1 : -1) * DT * 4) / Math.max(0.25, d.cycle / 3),
        ),
      )
      let piston = this.pistons.get(d.id)
      if (piston) {
        let end = at(
          d,
          0,
          1.12 * d.scale[1],
          (0.53 + f.actions[d.id] * 0.65) * d.scale[2],
        )
        piston.setNextKinematicTranslation({ x: end[0], y: end[1], z: end[2] })
      }
      if (d.kind === 'gripper' && !on) {
        let held = live.find((w) => w.held === d.id)
        if (held) {
          held.body.setBodyType(R.RigidBodyType.Dynamic, true)
          held.held = ''
          this.log(d.id + ' 放置 #' + held.id)
        }
      }
      if (!on) continue
      for (let w of live) {
        if (w.held || w.stored) continue
        let q = w.body.translation(),
          [x, z] = local(d, q.x, q.z)
        if (
          Math.abs(q.y - d.pos[1] - 1.15) > 0.8 ||
          Math.abs(x) > 0.48 * d.scale[0] ||
          Math.abs(z) > d.range * d.scale[2]
        )
          continue
        if (['sorter', 'pusher', 'cylinder'].includes(d.kind)) {
          w.sorted = true
          w.diverter = d
          let a = radians(d.yaw)
          w.body.setLinvel(
            { x: Math.sin(a) * 1.55, y: 0, z: Math.cos(a) * 1.55 },
            true,
          )
        }

        if (d.kind === 'gripper' && !live.some((p) => p.held === d.id)) {
          w.held = d.id
          w.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true)
          let dest = at(d, 0, 1.14, 0.46)
          w.body.setNextKinematicTranslation({
            x: dest[0],
            y: dest[1],
            z: dest[2],
          })
          this.log(d.id + ' 抓取 #' + w.id)
        }
      }
    }
    this.world.step()
    for (let w of this.work.slice()) {
      if (w.stored) continue
      if (w.body.translation().y < -4) {
        this.world.removeRigidBody(w.body)
        this.work.splice(this.work.indexOf(w), 1)
      }
    }
    if (f.scans % 60 === 0) {
      f.history = [...f.history, f.total - this.lastBucket].slice(-60)
      this.lastBucket = f.total
    }
  }
  process(d: Device, live: Work[]) {
    let f = this.frame,
      job = this.jobs.get(d.id),
      n = this.counts[d.id] ?? 0
    if (!job) {
      let part = live.find((w) => {
        if (
          w.held ||
          w.stored ||
          (d.kind === 'packer' && w.packed) ||
          (d.kind === 'station' && w.worked)
        )
          return false
        let q = w.body.translation(),
          [x, z] = local(d, q.x, q.z)
        return (
          Math.abs(x) < 0.46 * d.scale[0] &&
          Math.abs(z) < 0.58 * d.scale[2] &&
          Math.abs(q.y - d.pos[1] - 1.15) < 0.55
        )
      })
      if (!part) {
        f.actions[d.id] = 0
        return
      }
      let q = part.body.translation(),
        from: V3 = [q.x, q.y, q.z]
      let to =
        d.kind === 'stacker'
          ? at(
              d,
              (1 + (n % 2) * 0.5) * d.scale[0],
              (0.43 + Math.floor((n % 12) / 4) * 0.415) * d.scale[1],
              ((Math.floor(n / 2) % 2) - 0.5) * 0.46 * d.scale[2],
            )
          : from
      if (d.kind === 'stacker' && n > 0 && n % 12 === 0) {
        for (let old of this.work.filter((w) => w.stored && w.held === d.id)) {
          this.world.removeRigidBody(old.body)
          this.work.splice(this.work.indexOf(old), 1)
        }
        this.log(d.id + ' 满托盘移出')
      }
      job = { part, elapsed: 0, from, to }
      this.jobs.set(d.id, job)
      part.held = d.id
      part.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true)
    }
    job.elapsed += DT
    let u = Math.min(1, job.elapsed / Math.max(0.15, d.cycle))
    let t = u * u * (3 - 2 * u)
    f.actions[d.id] = Math.sin(u * Math.PI)
    let v = job.from.map((a, i) => a + (job!.to[i] - a) * t) as V3
    if (d.kind === 'stacker') v[1] += 0.48 * Math.sin(u * Math.PI)
    job.part.body.setNextKinematicTranslation({ x: v[0], y: v[1], z: v[2] })
    let [x, z] = local(d, v[0], v[2])
    f.heads[d.id] = [
      x / d.scale[0],
      (v[1] - d.pos[1]) / d.scale[1],
      z / d.scale[2],
    ]
    if (u < 1) return
    let w = job.part
    this.jobs.delete(d.id)
    this.counts[d.id] = n + 1
    w.body.setTranslation({ x: v[0], y: v[1], z: v[2] }, true)
    w.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
    if (d.kind === 'stacker') {
      w.stored = true
      w.body.setBodyType(R.RigidBodyType.Fixed, true)
      f.total++
      if (
        (!this.machines.some((d) => d.kind === 'packer') || w.packed) &&
        (!this.machines.some((d) => d.kind === 'station') || w.worked)
      )
        f.good++
      if (this.lastOut > 0)
        f.cycles = [...f.cycles, f.time - this.lastOut].slice(-60)
      this.lastOut = f.time
      this.log(d.id + ' 收件 #' + w.id)
    } else {
      w.held = ''
      w.body.setBodyType(R.RigidBodyType.Dynamic, true)
      if (d.kind === 'station') w.worked = true
      else w.packed = true
      this.log(d.id + (d.kind === 'station' ? ' 加工 #' : ' 封箱 #') + w.id)
    }
  }
  arm(d: Device, live: Work[]) {
    let st = this.arms.get(d.id)
    if (!st) {
      let w = live.find((w) => {
        let q = w.body.translation(),
          [x, z] = local(d, q.x, q.z)
        return (
          !w.held &&
          !w.stored &&
          w.handled !== d.id &&
          Math.hypot(x, z) < d.range &&
          q.y > 0.65
        )
      })
      if (!w) return
      let q = w.body.translation(),
        [x, z] = local(d, q.x, q.z)
      st = {
        part: w,
        time: 0,
        from: [x, q.y - d.pos[1], z],
        start: fk(this.frame.arms[d.id] ?? d.joints),
        grasped: false,
      }
      this.arms.set(d.id, st)
    }
    st.time += DT
    let phase = st.time / Math.max(0.5, d.cycle)
    if (!st.grasped) {
      let q = st.part.body.translation(),
        [x, z] = local(d, q.x, q.z)
      st.from = [x / d.scale[0], (q.y - d.pos[1]) / d.scale[1], z / d.scale[2]]
      let reach = Math.min(1, phase / 0.24),
        blend = reach * reach * (3 - 2 * reach)
      this.frame.arms[d.id] = ik(
        st.start.map((v, i) => v + (st!.from[i] - v) * blend) as V3,
      )
      if (reach < 1) return
      if (st.part.stored || st.part.held) {
        this.arms.delete(d.id)
        return
      }
      st.grasped = true
      st.part.held = d.id
      st.part.body.setBodyType(R.RigidBodyType.KinematicPositionBased, true)
      this.log(d.id + ' 抓取 #' + st.part.id)
    }
    let u = Math.min(1, (phase - 0.24) / 0.76),
      t = u * u * (3 - 2 * u)
    let target = st.from.map((a, i) => a + (d.target[i] - a) * t) as V3
    target[1] += 0.5 * Math.sin(u * Math.PI)
    let joints = ik(target)
    this.frame.arms[d.id] = joints
    let tip = fk(joints)
    let v = at(d, tip[0] * d.scale[0], tip[1] * d.scale[1], tip[2] * d.scale[2])
    st.part.body.setNextKinematicTranslation({ x: v[0], y: v[1], z: v[2] })
    if (u >= 1) {
      st.part.body.setTranslation({ x: v[0], y: v[1], z: v[2] }, true)
      st.part.body.setBodyType(R.RigidBodyType.Dynamic, true)
      st.part.body.setLinvel({ x: 0, y: 0, z: 0 }, true)
      st.part.held = ''
      st.part.handled = d.id
      this.arms.delete(d.id)
      this.log(d.id + ' 放置 #' + st.part.id)
    }
  }
}
