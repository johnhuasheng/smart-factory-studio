import type { Device, V3 } from './types'
export const categories = [
  '输送设备',
  '执行设备',
  '传感器',
  '生产设备',
  '物料',
  '控制设备',
]
export const catEn = [
  'Conveyors',
  'Actuators',
  'Sensors',
  'Production',
  'Materials',
  'Controls',
]
const rows = [
  ['belt', '直线传送带', 'Belt conveyor', 0, 4, 1.1],
  ['roller', '滚筒输送线', 'Roller conveyor', 0, 4, 1.1],
  ['curve', '转弯输送带', 'Curved conveyor', 0, 2.6, 2.6],
  ['lift', '升降输送机', 'Lift conveyor', 0, 2, 1.1],
  ['robot', '六轴机械臂', 'Industrial robot', 1, 1.2, 1.2],
  ['cylinder', '气缸', 'Air cylinder', 1, 1, 0.4],
  ['pusher', '推杆', 'Pusher', 1, 1.1, 0.5],
  ['turntable', '旋转平台', 'Turntable', 1, 1.6, 1.6],
  ['gripper', '夹爪', 'Gripper', 1, 0.6, 0.4],
  ['motor', '电机', 'Motor', 1, 0.8, 0.6],
  ['photo', '光电传感器', 'Photoelectric sensor', 2, 0.25, 0.25],
  ['prox', '接近开关', 'Proximity sensor', 2, 0.25, 0.25],
  ['limit', '限位开关', 'Limit switch', 2, 0.25, 0.25],
  ['color', '颜色传感器', 'Color sensor', 2, 0.3, 0.3],
  ['weight', '重量传感器', 'Load cell', 2, 0.8, 0.6],
  ['sorter', '分拣机', 'Sorter', 3, 1, 0.7],
  ['station', '加工工作站', 'Machining station', 3, 1.8, 2],
  ['packer', '包装机', 'Packing station', 3, 1.6, 2],
  ['stacker', '码垛机', 'Palletizer', 3, 1.5, 1.6],
  ['source', '物料生成器', 'Part feeder', 3, 1.4, 1.3],
  ['box', '纸箱', 'Carton', 4, 0.5, 0.42],
  ['metal', '金属工件', 'Steel part', 4, 0.42, 0.42],
  ['drum', '圆柱体', 'Cylinder blank', 4, 0.42, 0.42],
  ['pallet', '托盘', 'Pallet', 4, 1.2, 1],
  ['item', '彩色工件', 'Colored part', 4, 0.45, 0.4],
  ['button', '按钮', 'Push button', 5, 0.35, 0.3],
  ['estop', '急停按钮', 'Emergency stop', 5, 0.35, 0.3],
  ['lamp', '指示灯', 'Stack light', 5, 0.3, 0.3],
  ['cabinet', '控制柜', 'Control cabinet', 5, 1.3, 0.6],
  ['hmi', '触摸屏', 'HMI panel', 5, 0.65, 0.5],
] as const
export const catalog = rows.map(([kind, name, en, cat, length, width]) => ({
  kind,
  name,
  en,
  cat,
  length,
  width,
}))
export const meta = (kind: string) => catalog.find((d) => d.kind === kind)!
export const prefix = ['CV', 'AC', 'SN', 'WS', 'MT', 'IO']
export function device(kind: string, pos: V3, index: number, yaw = 0): Device {
  let c = meta(kind),
    n = index - 1
  return {
    id: prefix[c.cat] + '-' + String(index).padStart(3, '0'),
    kind,
    name: c.name,
    pos,
    yaw,
    scale: [1, 1, 1],
    speed: 1,
    cycle: 3,
    range: c.cat === 2 ? 1 : 1.3,
    input: 'I' + Math.floor(n / 8) + '.' + (n % 8),
    output: 'Q' + Math.floor(n / 8) + '.' + (n % 8),
    locked: false,
    hidden: false,
    group: '',
    joints: [0, 30, 70, 0, -10, 0],
    target: [1.25, 1.12, 0],
  }
}
