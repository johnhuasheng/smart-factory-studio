export type V3 = [number, number, number]
export type Signal = Record<string, number>
export type Device = {
  id: string
  kind: string
  name: string
  pos: V3
  yaw: number
  scale: V3
  speed: number
  cycle: number
  range: number
  input: string
  output: string
  locked: boolean
  hidden: boolean
  group: string
  joints: number[]
  target: V3
  model?: string
  materialKind?: string
  colorCode?: number
}
export type Condition = {
  op: 'NO' | 'NC' | 'RISE' | 'FALL' | 'GT' | 'LT' | 'EQ'
  a: string
  b?: string
}
export type Action = {
  op:
    | 'OUT'
    | 'SET'
    | 'RST'
    | 'TON'
    | 'TOF'
    | 'TP'
    | 'CTU'
    | 'CTD'
    | 'CTUD'
    | 'MOVE'
  a: string
  preset: number
  source?: string
  down?: string
  reset?: string
}
export type Rung = { name: string; when: Condition[]; then: Action }
export type Project = {
  version: 1
  id: string
  name: string
  scenario: number
  devices: Device[]
  program: Rung[]
  guide: string
  fault: string
}
export type Part = {
  origin?: string
  id: number
  kind: string
  pos: V3
  rot: [number, number, number, number]
  color: number
  packed: boolean
}
export type Log = { time: number; message: string; severity: 'info' | 'alarm' }
export type Frame = {
  time: number
  scans: number
  parts: Part[]
  signals: Signal
  powered: boolean[]
  total: number
  good: number
  cycles: number[]
  history: number[]
  events: Log[]
  actions: Record<string, number>
  arms: Record<string, number[]>
  uptime: Record<string, number>
  faults: string[]
  heads: Record<string, V3>
}
export type Run = 'ready' | 'running' | 'paused'
export const blankFrame = (): Frame => ({
  time: 0,
  scans: 0,
  parts: [],
  signals: {},
  powered: [],
  total: 0,
  good: 0,
  cycles: [],
  history: [],
  events: [],
  actions: {},
  arms: {},
  uptime: {},
  faults: [],
  heads: {},
})
export const radians = (d: number) => (d * Math.PI) / 180
export function local(d: Device, x: number, z: number): [number, number] {
  let a = radians(d.yaw),
    dx = x - d.pos[0],
    dz = z - d.pos[2]
  return [
    dx * Math.cos(a) - dz * Math.sin(a),
    dx * Math.sin(a) + dz * Math.cos(a),
  ]
}
export function at(d: Device, x: number, y: number, z: number): V3 {
  let a = radians(d.yaw)
  return [
    d.pos[0] + x * Math.cos(a) + z * Math.sin(a),
    d.pos[1] + y,
    d.pos[2] - x * Math.sin(a) + z * Math.cos(a),
  ]
}
