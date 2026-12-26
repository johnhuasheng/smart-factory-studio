import { create } from 'zustand'
import { set, get, keys } from 'idb-keyval'
import { example, validate } from './core/projects'
import { device, meta } from './core/catalog'
import {
  at,
  radians,
  blankFrame,
  type Device,
  type Project,
  type Frame,
  type Run,
  type V3,
} from './core/types'
import { compile } from './core/plc'
type S = {
  project: Project
  sel: string[]
  frame: Frame
  run: Run
  speed: number
  rev: number
  history: Project[]
  future: Project[]
  tool: string
  view: string
  viewRev: number
  grid: boolean
  snap: boolean
  walls: boolean
  roof: boolean
  fences: boolean
  quality: string
  en: boolean
  light: boolean
  dirty: boolean
  ready: boolean
  note: string
  fps: number
  panel: string
  focus: number
}
export const useStore = create<S>(() => ({
  project: example(1),
  sel: ['CV-001'],
  frame: blankFrame(),
  run: 'ready',
  speed: 1,
  rev: 0,
  history: [],
  future: [],
  tool: 'select',
  view: 'iso',
  viewRev: 0,
  grid: true,
  snap: true,
  walls: false,
  roof: false,
  fences: true,
  quality: 'high',
  en: false,
  light: false,
  dirty: false,
  ready: false,
  note: '',
  fps: 0,
  panel: 'io',
  focus: 0,
}))
export const read = useStore.getState,
  ui = useStore.setState
let worker: Worker, noticeTimer: ReturnType<typeof setTimeout>
export function notice(s: string) {
  ui({ note: s })
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ui({ note: '' }), 3200)
}
export function init() {
  worker = new Worker(new URL('./core/simulation.worker.ts', import.meta.url), {
    type: 'module',
  })
  worker.onmessage = ({ data }) => {
    if (data.rev !== read().rev) return
    if (data.error) {
      notice(data.error)
      ui({ run: 'paused' })
      return
    }
    ui({ frame: data.frame, ready: true })
  }
  worker.onerror = (e) => notice(e.message)
  sync()
}
function sync() {
  let s = read()
  ui({ ready: false, run: 'ready', rev: s.rev + 1, frame: blankFrame() })
  worker.postMessage({ type: 'load', project: s.project, rev: s.rev + 1 })
}
export function edit(fn: (p: Project) => void) {
  let s = read(),
    p = structuredClone(s.project)
  fn(p)
  ui({
    project: p,
    history: [...s.history.slice(-49), s.project],
    future: [],
    dirty: true,
  })
  sync()
}
export function loadProject(p: Project) {
  ui({
    project: structuredClone(p),
    sel: p.devices[0] ? [p.devices[0].id] : [],
    history: [],
    future: [],
    dirty: false,
    view: 'iso',
    viewRev: read().viewRev + 1,
  })
  sync()
}
export function undo(redo = false) {
  let s = read(),
    stack = redo ? s.future : s.history
  if (!stack.length) return
  let p = stack.at(-1)!
  ui({
    project: p,
    history: redo ? [...s.history, s.project] : s.history.slice(0, -1),
    future: redo ? s.future.slice(0, -1) : [...s.future, s.project],
    sel: s.sel.filter((id) => p.devices.some((d) => d.id === id)),
    dirty: true,
  })
  sync()
}
export function select(id: string, multi = false) {
  let s = read(),
    d = s.project.devices.find((d) => d.id === id),
    ids = d?.group
      ? s.project.devices.filter((x) => x.group === d.group).map((x) => x.id)
      : [id]
  ui({
    sel: !id
      ? []
      : multi
        ? ids.every((x) => s.sel.includes(x))
          ? s.sel.filter((x) => !ids.includes(x))
          : [...new Set([...s.sel, ...ids])]
        : ids,
  })
}
export function change(id: string, patch: Partial<Device>) {
  let d = read().project.devices.find((x) => x.id === id)
  if (!d || (d.locked && patch.locked === undefined)) return
  edit((p) =>
    Object.assign(
      p.devices.find((d) => d.id === id)!,
      patch,
    ),
  )
}
export function selected(fn: (d: Device) => void, allowLocked = false) {
  let ids = read().sel
  if (!ids.length) return
  edit((p) =>
    p.devices
      .filter((d) => ids.includes(d.id) && (allowLocked || !d.locked))
      .forEach(fn),
  )
}
function next(p: Project, kind: string, pos: V3) {
  let n =
      Math.max(
        0,
        ...p.devices.map((d) => Number(d.id.split('-').at(-1)) || 0),
      ) + 1,
    d = device(kind, pos, n)
  while (
    p.devices.some(
      (x) => x.id === d.id || x.input === d.input || x.output === d.output,
    )
  )
    d = device(kind, pos, ++n)
  return d
}
export function add(kind: string, pos: V3) {
  let id = ''
  edit((p) => {
    let d = next(p, kind, pos)
    if (read().snap) d.pos = snapPosition(d, p)
    p.devices.push(d)
    id = d.id
    if (![2, 4].includes(meta(kind).cat))
      p.program.push({
        name: d.name + ' · ' + d.id,
        when: [{ op: 'NO', a: 'RUN' }],
        then: { op: 'OUT', a: d.output, preset: 0 },
      })
  })
  select(id)
}
export function snapPosition(d: Device, p: Project): V3 {
  let pos = d.pos.map((n) => Math.round(n * 4) / 4) as V3
  if (meta(d.kind).cat !== 0) return pos
  function ports(n: Device) {
    let curved = n.kind === 'curve',
      half = (meta(n.kind).length * n.scale[0]) / 2,
      h = 0.93 * n.scale[1]
    return [
      {
        point: at(n, curved ? 0 : -half, h, 0),
        direction: radians(n.yaw) + Math.PI,
      },
      {
        point: at(
          n,
          curved ? 1.15 * n.scale[0] : half,
          h,
          curved ? 1.15 * n.scale[2] : 0,
        ),
        direction: radians(n.yaw) - (curved ? Math.PI / 2 : 0),
      },
    ]
  }
  let best = 0.56,
    result = pos
  for (let other of p.devices.filter(
    (o) => o.id !== d.id && meta(o.kind).cat === 0,
  )) {
    for (let a of ports({ ...d, pos }))
      for (let b of ports(other)) {
        if (Math.cos(a.direction - b.direction) > -0.96) continue
        let dx = b.point[0] - a.point[0],
          dz = b.point[2] - a.point[2],
          distance = Math.hypot(dx, dz)
        if (distance < best && Math.abs(b.point[1] - a.point[1]) < 0.65) {
          best = distance
          result = [pos[0] + dx, pos[1] + b.point[1] - a.point[1], pos[2] + dz]
        }
      }
  }
  return result
}
export function duplicate() {
  let s = read(),
    ids: string[] = []
  edit((p) => {
    for (let d of s.project.devices.filter((d) => s.sel.includes(d.id))) {
      let n = next(p, d.kind, [d.pos[0] + 0.5, d.pos[1], d.pos[2] + 1.25])
      p.devices.push({
        ...structuredClone(d),
        id: n.id,
        input: n.input,
        output: n.output,
        pos: n.pos,
        locked: false,
        group: '',
      })
      ids.push(n.id)
      for (const r of s.project.program.filter((r) => r.then.a === d.output))
        p.program.push({
          ...structuredClone(r),
          name: d.name + ' · ' + n.id,
          then: { ...r.then, a: n.output },
        })
    }
  })
  ui({ sel: ids })
}
export function remove() {
  let s = read()
  edit((p) => {
    let gone = p.devices.filter((d) => s.sel.includes(d.id) && !d.locked)
    p.devices = p.devices.filter((d) => !gone.includes(d))
    p.program = p.program.filter(
      (r) => !gone.some((d) => d.output === r.then.a),
    )
  })
  ui({ sel: [] })
}
export function control(cmd: string) {
  if (cmd === 'reset' || cmd === 'stop') {
    sync()
    return
  }
  if (!read().ready) return
  if (cmd === 'run' || cmd === 'step') {
    let e = compile(read().project.program)
    if (e.length) {
      notice(e.join(' / '))
      return
    }
  }
  worker.postMessage({ type: cmd })
  ui({ run: cmd === 'run' ? 'running' : 'paused' })
}
export function rate(n: number) {
  ui({ speed: n })
  worker.postMessage({ type: 'speed', speed: n })
}
export function input(addr: string, v: number) {
  worker.postMessage({ type: 'input', addr, value: v })
}
export async function save(copy = false) {
  let original = read().project,
    p = structuredClone(original)
  if (copy || p.id.startsWith('demo-')) p.id = crypto.randomUUID()
  await set('sfs:' + p.id, p)
  if (read().project === original) ui({ project: p, dirty: false })
  notice(read().en ? 'Project saved locally' : '工程已保存到本机')
}
export async function library() {
  return Promise.all(
    (await keys())
      .filter((k) => String(k).startsWith('sfs:'))
      .map((k) => get<Project>(k)),
  ).then((a) => a.filter(validate))
}
export function download(name: string, data: Blob) {
  let url = URL.createObjectURL(data),
    a = document.createElement('a')
  a.download = name
  a.href = url
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1500)
}
export function view(v: string) {
  ui({ view: v, viewRev: read().viewRev + 1 })
}
