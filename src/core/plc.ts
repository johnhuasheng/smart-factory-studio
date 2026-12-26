import type { ScanController } from './controller'
import type { Signal, Rung } from './types'
const addr = /^(?:[IQM]\d+\.[0-7]|[A-Za-z_]\w*(?:\.Q|\.CV|\.ET)?)$/
const numeric = (s: string) => s.trim() !== '' && Number.isFinite(Number(s))
export const value = (s: string | undefined, m: Signal) =>
  s ? (numeric(s) ? Number(s) : (m[s] ?? 0)) : 0
export function compile(program: Rung[]) {
  let errors: string[] = []
  program.forEach((r, i) => {
    let fail = (s: string) => errors.push('R' + (i + 1) + ' · ' + s)
    if (!Array.isArray(r.when) || !r.then) {
      fail('Invalid network')
      return
    }
    for (let c of r.when) {
      if (
        !['NO', 'NC', 'RISE', 'FALL', 'GT', 'LT', 'EQ'].includes(c.op) ||
        !addr.test(c.a)
      )
        fail('Invalid contact ' + c.a)
      if (
        ['GT', 'LT', 'EQ'].includes(c.op) &&
        (!c.b || (!addr.test(c.b) && !numeric(c.b)))
      )
        fail('Invalid operand')
    }
    let a = r.then
    if (
      ![
        'OUT',
        'SET',
        'RST',
        'TON',
        'TOF',
        'TP',
        'CTU',
        'CTD',
        'CTUD',
        'MOVE',
      ].includes(a.op)
    )
      fail('Unknown instruction')
    if (!addr.test(a.a) || /^I\d+\./.test(a.a))
      fail('Invalid destination ' + a.a)
    if (!Number.isFinite(a.preset) || a.preset < 0) fail('Invalid preset')
    for (let operand of [a.source, a.down, a.reset])
      if (operand && !addr.test(operand) && !numeric(operand))
        fail('Invalid operand ' + operand)
  })
  return errors
}
export class PLC implements ScanController {
  memory: Signal = {}
  private edge = new Map<string, boolean>()
  private blocks = new Map<
    number,
    {
      elapsed: number
      count: number
      active: boolean
      last: boolean
      down: boolean
    }
  >()
  scan(program: Rung[], inputs: Signal, dt: number) {
    const m = { ...this.memory, ...inputs }
    const powered: boolean[] = []
    for (const [i, r] of program.entries()) {
      const tests = r.when.map((c, j) => {
        let v = value(c.a, m),
          prev = this.edge.get(i + '-' + j) ?? false
        this.edge.set(i + '-' + j, !!v)
        switch (c.op) {
          case 'NO':
            return !!v
          case 'NC':
            return !v
          case 'RISE':
            return !!v && !prev
          case 'FALL':
            return !v && prev
          case 'GT':
            return v > value(c.b, m)
          case 'LT':
            return v < value(c.b, m)
          case 'EQ':
            return v === value(c.b, m)
        }
      })
      const on = tests.every(Boolean)
      powered.push(on)
      let a = r.then
      const b = this.blocks.get(i) ?? {
        elapsed: 0,
        count: a.op === 'CTD' ? a.preset : 0,
        active: false,
        last: false,
        down: false,
      }
      const up = on && !b.last
      const down = !!value(a.down, m)
      switch (a.op) {
        case 'OUT':
          m[a.a] = +on
          break
        case 'SET':
          if (on) m[a.a] = 1
          break
        case 'RST':
          if (on) m[a.a] = 0
          break
        case 'MOVE':
          if (on) m[a.a] = value(a.source ?? String(a.preset), m)
          break
        case 'TON':
          b.elapsed = on ? Math.min(a.preset, b.elapsed + dt) : 0
          m[a.a] = +(on && b.elapsed + 1e-10 >= a.preset)
          break
        case 'TOF':
          if (on) {
            b.active = true
            b.elapsed = 0
          } else if (b.active) {
            b.elapsed = Math.min(a.preset, b.elapsed + dt)
            if (b.elapsed + 1e-10 >= a.preset) b.active = false
          }
          m[a.a] = +b.active
          break
        case 'TP':
          if (up && !b.active) {
            b.active = true
            b.elapsed = 0
          }
          m[a.a] = +(b.active && b.elapsed < a.preset)
          if (b.active) {
            b.elapsed += dt
            if (b.elapsed + 1e-10 >= a.preset) b.active = false
          }
          break
        default:
          if (value(a.reset, m)) b.count = a.op === 'CTD' ? a.preset : 0
          else if (a.op === 'CTUD')
            b.count = Math.max(
              0,
              b.count + Number(up) - Number(down && !b.down),
            )
          else if (up)
            b.count = Math.max(0, b.count + (a.op === 'CTU' ? 1 : -1))
          m[a.a + '.CV'] = b.count
          m[a.a] = +(a.op === 'CTD' ? b.count === 0 : b.count >= a.preset)
      }
      if (['TON', 'TOF', 'TP'].includes(a.op)) m[a.a + '.ET'] = b.elapsed
      b.last = on
      b.down = down
      this.blocks.set(i, b)
    }
    this.memory = m
    return { signals: { ...m }, powered }
  }
}
