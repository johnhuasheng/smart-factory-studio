import * as T from 'three'
import { upper, fore, shoulder } from '../core/arm'
import { radians } from '../core/types'
const cube = new T.BoxGeometry(),
  round = new T.CylinderGeometry(0.5, 0.5, 1, 24)
const mats = new Map<string, T.MeshStandardMaterial>()
export const steel = '#94a4ae',
  silver = '#cfdae0',
  dark = '#323c45',
  black = '#182127',
  amber = '#ff761f',
  yellow = '#e7b947',
  teal = '#45bdab'
export function mat(color: string) {
  if (!mats.has(color))
    mats.set(
      color,
      new T.MeshStandardMaterial({
        color,
        metalness: color === silver || color === steel ? 0.67 : 0.26,
        roughness: color === silver ? 0.29 : 0.53,
      }),
    )
  return mats.get(color)!
}
function mesh(
  g: T.Object3D,
  geo: T.BufferGeometry,
  color: string,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number,
) {
  let o = new T.Mesh(geo, mat(color))
  o.position.set(x, y, z)
  o.scale.set(sx, sy, sz)
  o.castShadow = true
  o.receiveShadow = true
  g.add(o)
  return o
}
export function box(
  g: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  d: number,
) {
  return mesh(g, cube, c, x, y, z, w, h, d)
}
export function cyl(
  g: T.Object3D,
  c: string,
  x: number,
  y: number,
  z: number,
  d: number,
  h: number,
  axis = 'y',
) {
  let o = mesh(g, round, c, x, y, z, d, h, d)
  if (axis === 'z') o.rotation.x = Math.PI / 2
  if (axis === 'x') o.rotation.z = Math.PI / 2
  return o
}
export function bar(
  g: T.Object3D,
  c: string,
  a: number[],
  b: number[],
  width: number,
  depth = width,
) {
  let v = new T.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2])
  let o = box(
    g,
    c,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    width,
    v.length(),
    depth,
  )
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), v.normalize())
  return o
}
function wire(g: T.Object3D, c: string, pts: number[][], r = 0.035) {
  let path = new T.CatmullRomCurve3(
    pts.map((p) => new T.Vector3(...(p as [number, number, number]))),
  )
  return mesh(g, new T.TubeGeometry(path, 16, r, 7, false), c, 0, 0, 0, 1, 1, 1)
}
// Instance repeated profiles, bolts and rollers within each rigid local assembly.
export function batch(g: T.Object3D) {
  let groups = new Map<string, T.Mesh[]>()
  for (let child of [...g.children]) {
    if (
      child instanceof T.Mesh &&
      !(child instanceof T.InstancedMesh) &&
      !child.name
    ) {
      let key = child.geometry.uuid + child.material.uuid
      let a = groups.get(key) ?? []
      a.push(child)
      groups.set(key, a)
    }
  }
  for (const a of groups.values()) {
    if (a.length < 2) continue
    let first = a[0],
      ins = new T.InstancedMesh(first.geometry, first.material, a.length)
    ins.castShadow = true
    ins.receiveShadow = true
    a.forEach((o, i) => {
      o.updateMatrix()
      ins.setMatrixAt(i, o.matrix)
      g.remove(o)
    })
    ins.computeBoundingSphere()
    g.add(ins)
  }
  return g
}
function foot(g: T.Object3D, x: number, z: number, h = 0.76) {
  box(g, black, x, 0.055, z, 0.24, 0.095, 0.22)
  cyl(g, silver, x, 0.14, z, 0.075, 0.17)
  box(g, steel, x, (h + 0.18) / 2, z, 0.1, h - 0.18, 0.1)
  box(g, dark, x, h - 0.08, z, 0.16, 0.16, 0.17)
}
function conveyor(g: T.Group, k: string, L = 4) {
  let w = 1.12
  for (let z of [-0.54, 0.54]) {
    box(g, steel, 0, 0.82, z, L, 0.19, 0.09)
    box(g, dark, 0, 0.82, z * 1.09, L - 0.06, 0.035, 0.018)
    box(g, silver, 0, 0.935, z, L, 0.035, 0.1)
    for (let x of [-L * 0.36, L * 0.36]) foot(g, x, z * 0.86)
    box(g, steel, 0, 0.34, z * 0.86, L * 0.72, 0.065, 0.07)
    for (let i = 0; i < 7; i++)
      cyl(
        g,
        black,
        (i / 6 - 0.5) * (L - 0.2),
        0.855,
        z * 1.1,
        0.046,
        0.018,
        'z',
      )
  }
  for (let x of [-L * 0.36, L * 0.36])
    box(g, dark, x, 0.4, 0, 0.085, 0.09, 1.04)
  if (k === 'roller') {
    for (let i = 0; i < Math.floor(L / 0.17); i++) {
      let x = -L / 2 + 0.1 + i * 0.17
      cyl(g, silver, x, 0.85, 0, 0.145, 1.01, 'z')
    }
  } else {
    box(g, '#35444a', 0, 0.86, 0, L - 0.1, 0.13, w - 0.13)
    for (let i = 0; i < L / 0.13; i++)
      box(g, '#48575c', -L / 2 + 0.08 + i * 0.13, 0.931, 0, 0.016, 0.008, 0.94)
    for (let x of [-L / 2 + 0.06, L / 2 - 0.06])
      cyl(g, dark, x, 0.85, 0, 0.17, 1, 'z')
  }
  cyl(g, black, L * 0.32, 0.72, 0.69, 0.29, 0.28, 'z')
  cyl(g, '#52788a', L * 0.32 - 0.23, 0.68, 0.72, 0.27, 0.46, 'x')
  for (let i = 0; i < 6; i++)
    cyl(g, dark, L * 0.32 - 0.4 + i * 0.056, 0.68, 0.72, 0.29, 0.016, 'x')
  box(g, yellow, -L * 0.15, 0.82, 0.597, 0.32, 0.074, 0.014)
}
function pivot(g: T.Object3D, y: number, size: number) {
  cyl(g, amber, 0, y, 0, size, 0.44, 'z')
  for (let z of [-0.24, 0.24]) {
    cyl(g, dark, 0, y, z, size * 0.74, 0.07, 'z')
    cyl(g, steel, 0, y, z * 1.19, size * 0.43, 0.045, 'z')
    for (let i = 0; i < 6; i++) {
      let a = (i * Math.PI) / 3
      cyl(
        g,
        black,
        Math.cos(a) * size * 0.26,
        y + Math.sin(a) * size * 0.26,
        z * 1.23,
        0.038,
        0.02,
        'z',
      )
    }
  }
}
function armLink(g: T.Group, len: number, w: number) {
  let pts = [
    [-w * 0.45, 0],
    [-w * 0.64, len * 0.16],
    [-w * 0.33, len * 0.93],
    [0, len],
    [w * 0.35, len * 0.93],
    [w * 0.51, len * 0.18],
    [w * 0.43, 0.03],
  ]
  let shape = new T.Shape()
  pts.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)))
  shape.closePath()
  let o = new T.Mesh(
    new T.ExtrudeGeometry(shape, {
      depth: w * 0.65,
      bevelEnabled: true,
      bevelSegments: 2,
      steps: 1,
      bevelSize: 0.045,
      bevelThickness: 0.045,
    }),
    mat(amber),
  )
  o.position.z = -w * 0.325
  o.castShadow = true
  g.add(o)
  wire(
    g,
    black,
    [
      [-w * 0.37, 0.08, -0.24],
      [-w * 0.68, len * 0.3, -0.25],
      [-w * 0.44, len * 0.84, -0.2],
      [-w * 0.14, len, -0.19],
    ],
    0.047,
  )
}
function robot(g: T.Group) {
  box(g, dark, 0, 0.08, 0, 1.33, 0.16, 1.18)
  box(g, amber, 0, 0.19, 0, 1.07, 0.12, 0.96)
  for (let x of [-0.5, 0.5])
    for (let z of [-0.4, 0.4]) cyl(g, silver, x, 0.18, z, 0.11, 0.08)
  cyl(g, dark, 0, 0.38, 0, 0.92, 0.29)
  cyl(g, amber, 0, 0.59, 0, 0.79, 0.29)
  let base = new T.Group(),
    a = new T.Group(),
    b = new T.Group(),
    w = new T.Group(),
    tilt = new T.Group(),
    tool = new T.Group()
  g.add(base)
  base.add(a)
  a.position.y = shoulder
  a.add(b)
  b.position.y = upper
  b.add(w)
  w.position.y = fore
  w.add(tilt)
  tilt.add(tool)
  armLink(a, upper, 0.54)
  pivot(a, 0, 0.71)
  bar(a, dark, [-0.38, 0.08, -0.03], [-0.53, 0.78, -0.03], 0.16)
  bar(a, silver, [-0.53, 0.78, -0.03], [-0.33, 1.36, -0.03], 0.09)
  box(a, amber, -0.32, 0.28, 0, 0.36, 0.43, 0.48)
  armLink(b, fore, 0.4)
  pivot(b, 0, 0.5)
  cyl(b, dark, 0, 0.05, -0.32, 0.38, 0.34, 'z')
  box(b, dark, 0, 0.68, 0.166, 0.21, 0.48, 0.018)
  for (let i = 0; i < 5; i++)
    box(b, steel, 0, 0.52 + i * 0.064, 0.18, 0.14, 0.022, 0.016)
  wire(
    b,
    black,
    [
      [0, -0.11, -0.37],
      [-0.3, 0.14, -0.4],
      [-0.25, 0.72, -0.3],
      [-0.18, 1.38, -0.18],
    ],
    0.06,
  )
  cyl(w, black, 0, 0, 0, 0.31, 0.25)
  cyl(tilt, steel, 0, 0.08, 0, 0.25, 0.18)
  box(tool, dark, 0, 0.19, 0, 0.36, 0.11, 0.2)
  for (let x of [-0.14, 0.14]) box(tool, steel, x, 0.28, 0, 0.07, 0.19, 0.11)
  ;[a, b, w, tilt, tool].forEach(batch)
  ;[base, a, b, w, tilt, tool].forEach((node, i) => (node.name = 'joint-' + i))
  pose(g, [18, 2, 65, 0, 113, 0])
}
export function pose(g: T.Object3D, j: number[]) {
  let n = Array.from({ length: 6 }, (_, i) => g.getObjectByName('joint-' + i)!)
  if (n[0]) {
    n[0].rotation.y = radians(j[0])
    n[1].rotation.z = -radians(j[1])
    n[2].rotation.z = -radians(j[2])
    n[3].rotation.y = radians(j[3])
    n[4].rotation.z = -radians(j[4])
    n[5].rotation.y = radians(j[5])
  }
}
export function parcel(g: T.Group, kind: string, color = 0, packed = false) {
  if (kind === 'pallet') {
    for (let x of [-0.48, 0, 0.48]) box(g, '#96714a', x, 0, 0, 0.15, 0.13, 0.87)
    for (let i = 0; i < 5; i++)
      box(g, '#c69e68', 0, 0.095, -0.4 + i * 0.2, 1.15, 0.06, 0.14)
  } else if (kind === 'drum') {
    cyl(g, steel, 0, 0, 0, 0.42, 0.4)
    cyl(g, silver, 0, 0.205, 0, 0.38, 0.015)
  } else {
    let c =
      kind === 'metal'
        ? steel
        : kind === 'item'
          ? ['#e77932', '#65a999', '#7c99c6'][color]
          : packed
            ? '#cda778'
            : ['#bc9264', '#d1ab78', '#af865e'][color]
    box(g, c, 0, 0, 0, 0.48, 0.41, 0.41)
    box(g, '#e3c190', 0, 0.208, 0, 0.085, 0.008, 0.41)
    box(g, '#d7b78b', 0, 0, 0.207, 0.085, 0.41, 0.008)
    box(g, '#e6ddca', 0.135, 0.095, 0.21, 0.13, 0.12, 0.008)
    for (let i = 0; i < 5; i++)
      box(g, black, 0.085 + i * 0.018, 0.09, 0.216, 0.008, 0.073, 0.004)
    box(
      g,
      [amber, teal, '#82a6cd'][color],
      -0.15,
      0.21,
      0.09,
      0.095,
      0.006,
      0.095,
    )
  }
}
function tower(g: T.Group, x: number, z: number, y = 0) {
  cyl(g, black, x, y + 0.07, z, 0.25, 0.14)
  cyl(g, steel, x, y + 0.54, z, 0.09, 0.9)
  for (let i = 0; i < 3; i++) {
    cyl(
      g,
      ['#35be86', '#f8b044', '#e5634c'][i],
      x,
      y + 1.1 + i * 0.16,
      z,
      0.185,
      0.135,
    )
    cyl(g, black, x, y + 1.18 + i * 0.16, z, 0.19, 0.028)
  }
}
function cabinet(g: T.Group) {
  box(g, dark, 0, 0.12, 0, 1.45, 0.24, 0.78)
  box(g, '#9baab4', 0, 1.08, 0, 1.37, 1.82, 0.68)
  for (let x of [-0.34, 0.34]) {
    box(g, '#b7c1c5', x, 1.07, 0.357, 0.63, 1.72, 0.034)
    box(g, dark, x + 0.19, 1.06, 0.39, 0.034, 0.26, 0.06)
    for (let i = 0; i < 5; i++)
      box(g, '#56636b', x, 0.44 + i * 0.044, 0.382, 0.34, 0.014, 0.01)
  }
  box(g, dark, -0.28, 1.54, 0.39, 0.4, 0.24, 0.035)
  box(g, '#4f9398', -0.28, 1.54, 0.414, 0.32, 0.16, 0.01)
  box(g, yellow, 0.32, 1.42, 0.39, 0.17, 0.18, 0.012)
  tower(g, 0.45, 0, 1.98)
}
function portal(g: T.Group, k: string) {
  for (let z of [-0.78, 0.78]) {
    box(g, dark, 0, 0.08, z, 1.14, 0.16, 0.34)
    for (let x of [-0.41, 0.41]) {
      box(g, steel, x, 1.05, z, 0.12, 2, 0.13)
      box(g, dark, x, 1.08, z + 0.072, 0.035, 1.85, 0.015)
    }
    box(g, amber, 0, 1.87, z, 0.93, 0.36, 0.17)
  }
  box(g, k === 'source' ? '#76848d' : amber, 0, 2.04, 0, 1.02, 0.22, 1.7)
  for (let x of [-0.36, 0.36]) box(g, black, x, 1.9, 0, 0.07, 0.08, 1.48)
  if (k === 'source') {
    for (let z of [-0.45, 0.45]) {
      box(g, steel, 0, 1.46, z, 0.85, 0.68, 0.05)
      for (let x of [-0.31, 0.31]) box(g, dark, x, 1.52, z, 0.065, 0.77, 0.08)
    }
  } else {
    let ram = new T.Group()
    ram.name = 'ram'
    g.add(ram)
    box(ram, dark, 0, 1.76, 0, 0.51, 0.27, 0.65)
    cyl(ram, silver, 0, 1.56, 0, 0.15, 0.28)
    box(ram, amber, 0, 1.4, 0, 0.38, 0.09, 0.4)
    batch(ram)
  }
  box(g, dark, 0.16, 1.47, 0.89, 0.46, 0.36, 0.1)
  box(g, '#3c9caa', 0.16, 1.49, 0.951, 0.34, 0.22, 0.02)
  tower(g, 0.38, -0.71, 2.14)
}
export function model(kind: string): T.Group {
  let g = new T.Group()
  if (kind === 'belt' || kind === 'roller') conveyor(g, kind)
  else if (kind === 'lift') {
    conveyor(g, 'roller', 2)
    for (let z of [-0.32, 0.32]) {
      bar(g, amber, [-0.74, 0.15, z], [0.74, 0.79, z], 0.12)
      bar(g, amber, [0.74, 0.15, z], [-0.74, 0.79, z], 0.12)
    }
  } else if (kind === 'curve') {
    for (let i = 0; i < 15; i++) {
      let a = ((i + 0.5) * Math.PI) / 30
      let t = new T.Group()
      t.position.set(1.15 * Math.sin(a), 0, 1.15 * (1 - Math.cos(a)))
      t.rotation.y = -a
      g.add(t)
      cyl(t, silver, 0, 0.85, 0, 0.12, 1.03, 'z')
      for (let z of [-0.55, 0.55]) box(t, steel, 0, 0.82, z, 0.2, 0.18, 0.08)
      if (i % 6 === 0) foot(t, 0, 0.44)
      batch(t)
    }
  } else if (kind === 'robot') robot(g)
  else if (['box', 'item', 'metal', 'pallet', 'drum'].includes(kind))
    parcel(g, kind)
  else if (kind === 'cabinet') cabinet(g)
  else if (kind === 'lamp') {
    tower(g, 0, 0)
    let lens = new T.Mesh(
      round,
      new T.MeshStandardMaterial({
        color: 0x337c61,
        emissive: 0x32e593,
        emissiveIntensity: 0,
      }),
    )
    lens.position.y = 1.1
    lens.scale.set(0.19, 0.14, 0.19)
    lens.name = 'signal-lens'
    g.add(lens)
  } else if (['source', 'station', 'packer'].includes(kind)) portal(g, kind)
  else if (kind === 'stacker') {
    for (let z of [-0.86, 0.86]) {
      box(g, dark, 0.45, 0.08, z, 1.85, 0.16, 0.22)
      box(g, steel, 0.12, 1.12, z, 0.16, 2.13, 0.17)
      box(g, amber, 0.12, 1.33, z + 0.09, 0.22, 0.88, 0.06)
    }
    box(g, amber, 0.12, 2.16, 0, 0.31, 0.22, 1.88)
    let head = new T.Group()
    head.name = 'head'
    head.position.set(0.13, 1.55, 0)
    g.add(head)
    box(head, dark, 0, 0.18, 0, 0.28, 0.37, 0.37)
    for (let z of [-0.22, 0.22])
      box(head, steel, 0.1, -0.02, z, 0.55, 0.07, 0.09)
    batch(head)
    let pal = new T.Group()
    parcel(pal, 'pallet')
    pal.position.set(1.22, 0.15, 0)
    g.add(pal)
    batch(pal)
  } else if (kind === 'weight') {
    box(g, dark, 0, 0.08, 0, 0.84, 0.16, 0.65)
    for (let x of [-0.3, 0.3]) {
      cyl(g, steel, x, 0.46, 0, 0.14, 0.6)
      box(g, amber, x, 0.77, 0, 0.2, 0.12, 0.21)
    }
    box(g, silver, 0, 0.87, 0, 0.89, 0.08, 0.68)
    box(g, dark, 0, 0.72, 0.34, 0.43, 0.17, 0.09)
    box(g, teal, 0, 0.73, 0.391, 0.32, 0.1, 0.012)
  } else if (kind === 'limit' || kind === 'prox') {
    box(g, dark, 0, 0.04, 0, 0.31, 0.08, 0.25)
    bar(g, steel, [0, 0.09, 0], [0, 1.05, 0], 0.07)
    if (kind === 'limit') {
      box(g, '#55798a', 0, 1.04, 0, 0.22, 0.25, 0.16)
      bar(g, silver, [0, 1.1, 0.1], [0.14, 1.3, 0.1], 0.035)
      cyl(g, dark, 0.14, 1.3, 0.1, 0.1, 0.09, 'z')
    } else {
      cyl(g, steel, 0, 1.12, 0, 0.13, 0.32, 'z')
      cyl(g, amber, 0, 1.12, 0.17, 0.12, 0.035, 'z')
      for (let i = 0; i < 5; i++)
        cyl(g, dark, 0, 1.12, -0.1 + i * 0.038, 0.14, 0.01, 'z')
    }
  } else if (['photo', 'color'].includes(kind)) {
    box(g, dark, 0, 0.05, 0, 0.35, 0.1, 0.3)
    cyl(g, silver, 0, 0.57, 0, 0.074, 1)
    box(g, steel, 0, 1.04, 0, 0.21, 0.1, 0.18)
    box(
      g,
      kind === 'color' ? '#40a393' : '#eaa938',
      0,
      1.17,
      0,
      0.24,
      0.25,
      0.21,
    )
    cyl(g, black, 0, 1.17, 0.124, 0.14, 0.06, 'z')
    cyl(g, '#ee7551', 0, 1.17, 0.161, 0.083, 0.02, 'z')
    wire(
      g,
      black,
      [
        [0, 1.12, -0.12],
        [0.06, 0.79, -0.16],
        [0.06, 0.2, -0.12],
        [0.14, 0.04, -0.23],
      ],
      0.021,
    )
  } else if (kind === 'hmi') {
    box(g, dark, 0, 0.06, 0, 0.7, 0.12, 0.56)
    box(g, steel, 0, 0.77, 0, 0.16, 1.44, 0.16)
    let h = new T.Group()
    h.position.y = 1.47
    h.rotation.x = -0.18
    g.add(h)
    box(h, dark, 0, 0, 0, 0.87, 0.59, 0.13)
    box(h, '#448d9a', -0.05, 0.02, 0.072, 0.62, 0.4, 0.016)
    for (let i = 0; i < 4; i++)
      box(
        h,
        '#8bcbc4',
        -0.19 + i * 0.1,
        -0.06,
        0.084,
        0.065,
        0.12 + i * 0.043,
        0.005,
      )
    cyl(h, amber, 0.345, -0.07, 0.09, 0.073, 0.033, 'z')
    batch(h)
  } else if (kind === 'estop' || kind === 'button') {
    box(g, dark, 0, 0.05, 0, 0.38, 0.1, 0.34)
    cyl(g, steel, 0, 0.5, 0, 0.08, 0.92)
    box(g, yellow, 0, 1.02, 0, 0.35, 0.16, 0.27)
    cyl(g, black, 0, 1.13, 0, 0.17, 0.06)
    cyl(g, kind === 'estop' ? '#d94432' : teal, 0, 1.2, 0, 0.2, 0.09)
  } else if (kind === 'turntable') {
    cyl(g, dark, 0, 0.24, 0, 1.15, 0.48)
    cyl(g, amber, 0, 0.61, 0, 1.5, 0.25)
    cyl(g, steel, 0, 0.84, 0, 1.6, 0.18)
    let disc = box(g, black, 0, 0.94, 0, 1.42, 0.015, 0.06)
    disc.name = 'disc'
  } else if (kind === 'motor') {
    box(g, steel, 0, 0.08, 0, 0.89, 0.16, 0.57)
    cyl(g, '#537b89', 0, 0.38, 0, 0.56, 0.7, 'x')
    for (let i = 0; i < 9; i++)
      cyl(g, dark, -0.32 + i * 0.075, 0.38, 0, 0.59, 0.02, 'x')
    let shaft = new T.Group()
    shaft.position.set(0.46, 0.38, 0)
    shaft.name = 'shaft'
    g.add(shaft)
    cyl(shaft, silver, 0, 0, 0, 0.15, 0.28, 'x')
    box(shaft, black, 0.14, 0.061, 0, 0.07, 0.029, 0.041)
    box(g, dark, 0, 0.7, 0, 0.37, 0.19, 0.3)
  } else if (kind === 'gripper') {
    foot(g, 0, 0, 0.92)
    box(g, dark, 0, 1.04, 0, 0.56, 0.24, 0.37)
    for (let sign of [-1, 1]) {
      let jaw = new T.Group()
      jaw.name = sign === 1 ? 'jaw-r' : 'jaw-l'
      jaw.position.x = 0.21 * sign
      g.add(jaw)
      box(jaw, steel, 0, 1.05, 0.25, 0.09, 0.15, 0.35)
      box(jaw, black, 0, 1.04, 0.46, 0.13, 0.19, 0.13)
      batch(jaw)
    }
  } else if (kind === 'cylinder') {
    foot(g, 0, 0, 0.92)
    box(g, steel, 0, 0.94, 0, 0.41, 0.1, 0.66)
    cyl(g, '#9aaab2', 0, 1.12, 0, 0.3, 0.58, 'z')
    for (let z of [-0.31, 0.31]) box(g, dark, 0, 1.12, z, 0.36, 0.36, 0.08)
    for (let x of [-0.14, 0.14])
      for (let y of [0.99, 1.25]) cyl(g, silver, x, y, 0, 0.032, 0.67, 'z')
    let rod = new T.Group()
    rod.name = 'rod'
    g.add(rod)
    cyl(rod, silver, 0, 1.12, 0.4, 0.095, 0.34, 'z')
    cyl(rod, black, 0, 1.12, 0.57, 0.23, 0.06, 'z')
    batch(rod)
  } else {
    foot(g, -0.28, 0, 0.98)
    foot(g, 0.28, 0, 0.98)
    box(g, steel, 0, 0.92, 0, 0.88, 0.14, 0.45)
    box(g, kind === 'gripper' ? dark : amber, 0, 1.12, 0, 0.54, 0.28, 0.47)
    let rod = new T.Group()
    rod.name = 'rod'
    g.add(rod)
    for (let x of [-0.17, 0.17])
      cyl(rod, silver, x, 1.12, 0.32, 0.068, 0.46, 'z')
    box(rod, dark, 0, 1.14, 0.54, 0.55, 0.26, 0.08)
    batch(rod)
  }
  return batch(g) as T.Group
}
