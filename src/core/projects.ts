import { device, meta } from './catalog'
import type { Device, Project, Rung, V3 } from './types'
export const titles = [
  '输送带自动运输线',
  '颜色分拣工作站',
  '机械臂搬运工作站',
  '自动包装码垛线',
  '多工位智能工厂',
]
export const enTitles = [
  'Automatic transport line',
  'Color sorting cell',
  'Robotic transfer cell',
  'Packaging & palletizing',
  'Multi-station factory',
]
const guides = [
  '生成器定时投料，光电开关检测通过的工件，末端工位收件。',
  '颜色传感器识别橙色工件，分拣机将其推入侧线。其余工件沿主线进入收料工位。',
  '物料停在取料位后，机械臂抓取工件并转移至独立出料线。',
  '纸箱沿输送线通过包装门架，封箱后由码垛机堆放到托盘。',
  '工件依次完成加工、检测、封装和码垛。PLC 的各工位输出独立控制。',
]
export function example(s: number): Project {
  let devices: Device[] = [],
    program: Rung[] = []
  function add(k: string, x: number, z: number, yaw = 0) {
    let d = device(k, [x, 0, z], devices.length + 1, yaw)
    devices.push(d)
    return d
  }
  add('belt', -3.8, 0)
  const b = add('roller', 0.2, 0),
    c = add('belt', 4.2, 0),
    src = add('source', -5.3, 0)
  src.cycle = s === 2 ? 7 : 4.2
  let sensor = add(s === 1 ? 'color' : 'photo', s === 1 ? 0.1 : -1.6, -0.72)
  sensor.range = 1.02
  if (s === 1) {
    add('sorter', 0.15, -0.85)
    add('roller', 0.2, 2.52, -90)
    add('stacker', 0.2, 4.59, -90)
    let r = add('robot', 1.7, -1.6)
    r.range = 1.7
    r.target = [1.65, 1.18, 1.6]
    r.joints = [15, -25, 105, 0, 100, 0]
    r.cycle = 2.5
  }
  if (s === 2) {
    b.scale[0] = 0.75
    b.pos[0] = -0.3
    c.pos = [4.1, 0, 1.2]
    let r = add('robot', 1.45, -0.35)
    r.range = 1.5
    r.target = [1.04, 1.4, 1.55]
    add('photo', 1, -0.68)
  }
  if (s === 3 || s === 4) add('packer', 2.3, 0)
  if (s === 4) add('station', -2.2, 0)
  add('stacker', 6.15, s === 2 ? 1.2 : 0)
  add('cabinet', -3.65, -2.25)
  add('hmi', 2.6, -2.35, 15)
  add('lamp', 5.65, -0.9)
  let estop = add('estop', -4.8, 1.3)
  for (let d of devices.filter(
    (d) =>
      ![2, 4].includes(meta(d.kind).cat) &&
      !['cabinet', 'hmi', 'estop'].includes(d.kind),
  )) {
    let when: Rung['when'] = [
      { op: 'NO', a: 'RUN' },
      { op: 'NC', a: estop.input },
    ]
    if (d.kind === 'sorter') when.push({ op: 'NO', a: sensor.input })
    program.push({
      name: d.name + ' · ' + d.id,
      when,
      then: { op: 'OUT', a: d.output, preset: 0 },
    })
  }
  program.push({
    name: '检测计数',
    when: [{ op: 'NO', a: sensor.input }],
    then: { op: 'CTU', a: 'PARTS', preset: 100 },
  })
  return {
    version: 1,
    id: 'demo-' + s,
    name: titles[s],
    scenario: s,
    devices,
    program,
    guide: guides[s],
    fault:
      '检查急停、I/O 映射、传送带连接和下游工位。释放急停后继续运行，复位将清空在制品和 PLC 状态。',
  }
}
export function validate(p: unknown): p is Project {
  if (!p || typeof p !== 'object') return false
  let v = p as Project
  const vec = (v: V3) =>
    Array.isArray(v) && v.length === 3 && v.every(Number.isFinite)
  return (
    v.version === 1 &&
    typeof v.name === 'string' &&
    typeof v.id === 'string' &&
    Number.isInteger(v.scenario) &&
    v.scenario >= -1 &&
    v.scenario < 5 &&
    typeof v.guide === 'string' &&
    typeof v.fault === 'string' &&
    Array.isArray(v.devices) &&
    v.devices.length <= 500 &&
    new Set(v.devices.map((d) => d.id)).size === v.devices.length &&
    v.devices.every(
      (d) =>
        d &&
        meta(d.kind) &&
        typeof d.id === 'string' &&
        typeof d.name === 'string' &&
        vec(d.pos) &&
        vec(d.scale) &&
        d.scale.every((x) => x > 0) &&
        vec(d.target) &&
        Array.isArray(d.joints) &&
        d.joints.length === 6 &&
        d.joints.every(Number.isFinite) &&
        [d.yaw, d.speed, d.cycle, d.range].every(Number.isFinite) &&
        d.speed >= 0 &&
        d.cycle > 0 &&
        d.range >= 0 &&
        typeof d.group === 'string' &&
        typeof d.hidden === 'boolean' &&
        typeof d.locked === 'boolean' &&
        (!d.materialKind ||
          ['box', 'metal', 'drum', 'pallet', 'item'].includes(
            d.materialKind,
          )) &&
        (d.colorCode === undefined || [0, 1, 2].includes(d.colorCode)) &&
        /^I[0-9]+[.][0-7]$/.test(d.input) &&
        /^Q[0-9]+[.][0-7]$/.test(d.output) &&
        (!d.model ||
          /^data:(?:model\/gltf-binary|application\/octet-stream);base64,/.test(
            d.model,
          )),
    ) &&
    Array.isArray(v.program) &&
    v.program.every(
      (r) =>
        r &&
        Array.isArray(r.when) &&
        r.when.every((c) => c && typeof c.a === 'string') &&
        r.then &&
        typeof r.then.a === 'string',
    )
  )
}
