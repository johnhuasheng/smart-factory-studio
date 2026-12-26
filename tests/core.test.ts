import test from 'node:test'
import assert from 'node:assert/strict'
import R from '@dimforge/rapier3d-compat'
import { PLC, compile } from '../src/core/plc'
import { Engine, DT } from '../src/core/engine'
import { device } from '../src/core/catalog'
import { example, validate } from '../src/core/projects'
import { fk, ik } from '../src/core/arm'
import type { Rung, Action, V3 } from '../src/core/types'
const rung = (op: Action['op'], a = 'Q0.0', preset = 2): Rung => ({
  name: op,
  when: [{ op: 'NO', a: 'I0.0' }],
  then: { op, a, preset },
})
test('ordered scan uses frozen inputs and newly written internal bits', () => {
  let p = new PLC(),
    r = rung('OUT', 'M0.0'),
    s = rung('OUT')
  s.when[0].a = 'M0.0'
  let i = { 'I0.0': 1 }
  assert.equal(p.scan([r, s], i, 0.1).signals['Q0.0'], 1)
  assert.deepEqual(i, { 'I0.0': 1 })
  assert.equal(p.scan([r, s], { 'I0.0': 0 }, 0.1).signals['Q0.0'], 0)
})
for (let [op, expected] of [
  ['TON', [0, 0, 1, 0, 0, 0]],
  ['TOF', [0, 1, 1, 1, 0, 0]],
  ['TP', [0, 1, 1, 0, 0, 0]],
] as const)
  test(op + ' timing', () => {
    let plc = new PLC(),
      r = rung(op, 'T1', 0.2)
    assert.deepEqual(
      [0, 1, 1, 0, 0, 0].map(
        (x) => plc.scan([r], { 'I0.0': x }, 0.1).signals.T1,
      ),
      expected,
    )
  })
test('CTU / CTD / CTUD count edges; simultaneous up and down cancel; reset dominates', () => {
  for (let op of ['CTU', 'CTD', 'CTUD'] as const) {
    let p = new PLC(),
      r = rung(op, 'C1', 2)
    r.then.down = 'DN'
    r.then.reset = 'RES'
    let vals = [1, 1, 0, 1].map(
      (x) => p.scan([r], { 'I0.0': x }, 0.1).signals['C1.CV'],
    )
    assert.deepEqual(vals, op === 'CTD' ? [1, 1, 1, 0] : [1, 1, 1, 2])
    p.scan([r], { 'I0.0': 0 }, 0.1)
    if (op === 'CTUD')
      assert.equal(p.scan([r], { 'I0.0': 1, DN: 1 }, 0.1).signals['C1.CV'], 2)
    assert.equal(
      p.scan([r], { 'I0.0': 1, RES: 1 }, 0.1).signals['C1.CV'],
      op === 'CTD' ? 2 : 0,
    )
  }
})
test('edge contacts store previous scan independently', () => {
  for (let [op, out] of [
    ['RISE', [0, 1, 0, 0]],
    ['FALL', [0, 0, 0, 1]],
  ] as const) {
    let p = new PLC(),
      r = rung('OUT')
    r.when[0].op = op
    assert.deepEqual(
      [0, 1, 1, 0].map((x) => p.scan([r], { 'I0.0': x }, 0.1).signals['Q0.0']),
      out,
    )
  }
})
test('compare, MOVE, NC, set/reset, compile guards', () => {
  let p = new PLC(),
    r = rung('MOVE', 'SPEED', 3)
  r.when = [
    { op: 'GT', a: 'PRESS', b: '1' },
    { op: 'NC', a: 'TRIP' },
  ]
  assert.equal(p.scan([r], { PRESS: 2 }, 0.1).signals.SPEED, 3)
  assert.equal(p.scan([rung('SET')], { 'I0.0': 1 }, 0.1).signals['Q0.0'], 1)
  assert.equal(p.scan([rung('SET')], { 'I0.0': 0 }, 0.1).signals['Q0.0'], 1)
  assert.equal(p.scan([rung('RST')], { 'I0.0': 1 }, 0.1).signals['Q0.0'], 0)
  assert.ok(compile([rung('OUT', 'I0.0')]).length)
})
test('inverse/forward kinematics reaches work target', () => {
  for (let target of [
    [1.2, 1.4, 1.5],
    [-1.1, 1.2, 0.3],
  ] as V3[]) {
    let actual = fk(ik(target))
    actual.forEach((v, i) => assert.ok(Math.abs(v - target[i]) < 1e-7))
  }
})
const ready = R.init()
test('a rotated and translated sorting cell sends parts to both physical outlets', async () => {
  await ready
  let p = example(1)
  for (let d of p.devices) {
    let [x, y, z] = d.pos
    d.pos = [9 + z, y, 4 - x]
    d.yaw += 90
  }
  let e = new Engine(p)
  for (let i = 0; i < 60 * 70; i++) e.tick()
  let dest = p.devices.filter((d) => d.kind === 'stacker')
  assert.ok(dest.every((d) => e.counts[d.id] > 0))
  assert.equal(e.frame.good, e.frame.total)
  e.close()
})
test('gravity, contact stability, real occupancy and stopped conveyor', async () => {
  await ready
  let p = example(0),
    belt = device('belt', [0, 0, 0], 1),
    part = device('metal', [-1, 3, 0], 2),
    sensor = device('photo', [0, 0, -0.6], 3)
  p.scenario = -1
  p.devices = [belt, part, sensor]
  p.program = [
    {
      name: 'drive',
      when: [{ op: 'NO', a: 'DRIVE' }],
      then: { op: 'OUT', a: belt.output, preset: 0 },
    },
  ]
  let e = new Engine(p)
  for (let i = 0; i < 180; i++) e.tick()
  let q = e.work[0].body.translation()
  assert.ok(Math.abs(q.y - 1.135) < 0.035)
  assert.ok(Math.abs(q.x + 1) < 0.03)
  assert.equal(e.frame.signals[sensor.input], 0)
  e.manual.DRIVE = 1
  let seen = false
  for (let i = 0; i < 140; i++) {
    e.tick()
    seen ||= !!e.frame.signals[sensor.input]
  }
  assert.ok(seen)
  assert.ok(e.work[0].body.translation().x > 0)
  assert.equal(e.snapshot().parts[0].origin, part.id)
  e.close()
})
test('gripper holds until PLC output drops', async () => {
  await ready
  let p = example(0),
    grip = device('gripper', [0, 0, 0], 1),
    part = device('box', [0, 0.91, 0.4], 2)
  p.scenario = -1
  p.devices = [grip, part]
  p.program = [
    {
      name: 'Grip',
      when: [{ op: 'NO', a: 'GRIP' }],
      then: { op: 'OUT', a: grip.output, preset: 0 },
    },
  ]
  let e = new Engine(p)
  e.manual.GRIP = 1
  for (let i = 0; i < 120; i++) e.tick()
  assert.equal(e.work[0].held, grip.id)
  e.manual.GRIP = 0
  for (let i = 0; i < 75; i++) e.tick()
  assert.equal(e.work[0].held, '')
  assert.ok(e.work[0].body.translation().y < 0.5)
  e.close()
})
test('ten-minute simulated run keeps bodies finite and collection bounded', async () => {
  await ready
  let e = new Engine(example(4))
  for (let i = 0; i < 60 * 600; i++) {
    e.tick()
    if (i % 600 === 0)
      for (let w of e.work) {
        let q = w.body.translation()
        assert.ok([q.x, q.y, q.z].every(Number.isFinite))
        assert.ok(q.y > -0.5)
      }
  }
  assert.ok(e.frame.total > 80)
  assert.ok(e.work.length < 40)
  assert.equal(e.frame.good, e.frame.total)
  e.close()
})

for (let s = 0; s < 5; s++)
  test(
    'demo ' + s + ' completes production, maps sensors and resets',
    async () => {
      await ready
      let p = example(s)
      assert.ok(validate(p))
      assert.deepEqual(compile(p.program), [])
      let e = new Engine(p),
        detected = false,
        branch = false,
        arm = false
      let dest = new Set<string>()
      for (let i = 0; i < 60 * 45; i++) {
        e.tick()
        detected ||=
          !!e.frame.signals[
            p.devices.find((d) => ['color', 'photo'].includes(d.kind))!.input
          ]
        branch ||= e.work.some((w) => w.sorted && w.body.translation().z > 1.1)
        arm ||= Object.keys(e.frame.arms).length > 0
      }
      for (let [k, v] of Object.entries(e.counts)) if (v) dest.add(k)
      assert.ok(e.frame.total > 1, 'total ' + e.frame.total)
      assert.equal(e.frame.good, e.frame.total)
      assert.ok(detected)
      if (s === 1) {
        assert.ok(branch)
        assert.equal(dest.size, 2)
      }
      if (s === 2) assert.ok(arm)
      let stop = p.devices.find((d) => d.kind === 'estop')!
      e.manual[stop.input] = 1
      e.tick()
      assert.equal(e.frame.signals[p.devices[0].output], 0)
      assert.equal(e.frame.faults.length, 1)
      e.close()
      let fresh = new Engine(p)
      assert.equal(fresh.frame.total, 0)
      assert.equal(fresh.frame.scans, 0)
      fresh.close()
    },
  )
