import R from '@dimforge/rapier3d-compat'
import { Engine, DT } from './engine'
import type { Project } from './types'
let eng: Engine | undefined,
  running = false,
  speed = 1,
  last = performance.now(),
  carry = 0,
  rev = 0
const init = R.init()
function send() {
  if (eng) postMessage({ rev, frame: eng.snapshot() })
}
onmessage = async ({ data: m }) => {
  await init
  try {
    if (m.type === 'load') {
      eng?.close()
      eng = new Engine(m.project as Project)
      running = false
      carry = 0
      rev = m.rev
      send()
    }
    if (!eng) return
    if (m.type === 'run') {
      running = true
      last = performance.now()
      eng.log('运行开始')
      send()
    }
    if (m.type === 'pause') {
      running = false
      eng.log('仿真暂停')
      send()
    }
    if (m.type === 'step' && !running) {
      eng.tick()
      send()
    }
    if (m.type === 'speed') speed = m.speed
    if (m.type === 'input') {
      eng.manual[m.addr] = m.value
      send()
    }
  } catch (e) {
    running = false
    postMessage({ rev, error: String(e) })
  }
}
setInterval(() => {
  let now = performance.now()
  if (running && eng) {
    carry += Math.min((now - last) / 1000, 0.25) * speed
    let n = 0
    while (carry >= DT && n++ < 60) {
      eng.tick()
      carry -= DT
    }
    send()
  }
  last = now
}, 1000 / 30)
