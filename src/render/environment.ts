import * as T from 'three'
import { box, bar, batch, dark, steel, black, yellow } from './models'
export function marking(
  parent: T.Group,
  text: string,
  x: number,
  z: number,
  w: number,
  h: number,
  color = '#b8bdad',
) {
  let canvas = document.createElement('canvas')
  canvas.width = 1024
  canvas.height = 128
  let ctx = canvas.getContext('2d')!
  ctx.fillStyle = color
  ctx.font = '800 89px "Arial",sans-serif'
  ctx.textAlign = 'center'
  ctx.fillText(text, 512, 97)
  let tx = new T.CanvasTexture(canvas)
  tx.colorSpace = T.SRGBColorSpace
  let m = new T.Mesh(
    new T.PlaneGeometry(w, h),
    new T.MeshBasicMaterial({
      map: tx,
      transparent: true,
      depthWrite: false,
      opacity: 0.72,
    }),
  )
  m.rotation.x = -Math.PI / 2
  m.position.set(x, 0.017, z)
  parent.add(m)
}
export function environment() {
  let base = new T.Group(),
    ground = new T.Group(),
    fence = new T.Group(),
    walls = new T.Group(),
    roof = new T.Group()
  box(ground, '#313d46', 0, -0.17, 0.5, 17, 0.28, 10.4)
  const slab = box(ground, '#505c64', 0, -0.045, 0.5, 16.9, 0.07, 10.3)
  const rough = document.createElement('canvas')
  rough.width = rough.height = 256
  const ctx = rough.getContext('2d')!,
    grain = ctx.createImageData(256, 256)
  let seed = 39479
  for (let i = 0; i < grain.data.length; i += 4) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    let v = 208 + (seed >>> 27)
    grain.data[i] = grain.data[i + 1] = grain.data[i + 2] = v
    grain.data[i + 3] = 255
  }
  ctx.putImageData(grain, 0, 0)
  let map = new T.CanvasTexture(rough)
  map.wrapS = map.wrapT = T.RepeatWrapping
  map.repeat.set(8, 5)
  map.colorSpace = T.SRGBColorSpace
  slab.material = slab.material.clone()
  slab.material.map = map
  slab.material.roughness = 0.88
  for (let i = -8; i <= 8; i += 2)
    box(ground, '#454f56', i, -0.004, 0.5, 0.016, 0.01, 10.2)
  for (let z = -4; z <= 5; z += 2)
    box(ground, '#454f56', 0, -0.004, z, 16.8, 0.01, 0.016)
  const stripe = '#d3ae50'
  for (let x of [-7.35, 7.55])
    box(ground, stripe, x, 0.004, 0.56, 0.064, 0.014, 8.45)
  for (let z of [-3.64, 4.78])
    box(ground, stripe, 0.1, 0.004, z, 14.95, 0.014, 0.064)
  for (let i = 0; i < 20; i++) {
    let m = box(
      ground,
      stripe,
      -6.9 + i * 0.72,
      0.004,
      -3.92,
      0.065,
      0.013,
      0.39,
    )
    m.rotation.y = -0.58
  }
  for (let x of [-6.6, 6.67])
    for (let z of [-2.9, 4.18]) {
      for (let i = 0; i < 5; i++) {
        let o = box(ground, yellow, x + i * 0.12, 0.009, z, 0.062, 0.012, 0.38)
        o.rotation.y = -0.5
      }
    }
  let marks = new T.Group()
  base.add(marks)
  function setMarking(index: number) {
    for (let m of marks.children) {
      if (m instanceof T.Mesh) {
        m.material.map?.dispose()
        m.material.dispose()
        m.geometry.dispose()
      }
    }
    marks.clear()
    const names = [
      'TRANSPORT LINE',
      'SORTING CELL',
      'ROBOT CELL',
      'PACKING LINE',
      'FACTORY LINE',
    ]
    marking(marks, names[index] ?? 'ASSEMBLY AREA', -3.4, 2.2, 3.1, 0.43)
    if (index >= 0)
      marking(marks, String(index + 1).padStart(2, '0'), 5.55, 3.55, 1.02, 0.79)
  }
  function fencing(x1: number, z1: number, x2: number, z2: number, n: number) {
    let dx = (x2 - x1) / n,
      dz = (z2 - z1) / n
    for (let i = 0; i <= n; i++) {
      let x = x1 + dx * i,
        z = z1 + dz * i
      box(fence, black, x, 0.055, z, 0.24, 0.11, 0.24)
      box(fence, yellow, x, 0.7, z, 0.1, 1.33, 0.1)
      box(fence, black, x, 1.38, z, 0.12, 0.06, 0.12)
      if (i === n) break
      for (let y of [0.26, 1.3])
        bar(fence, dark, [x, y, z], [x + dx, y, z + dz], 0.06)
      for (let j = 1; j < 10; j++)
        bar(
          fence,
          '#566066',
          [x + (dx * j) / 10, 0.28, z + (dz * j) / 10],
          [x + (dx * j) / 10, 1.28, z + (dz * j) / 10],
          0.017,
        )
      for (let y = 0.45; y < 1.3; y += 0.21)
        bar(fence, '#566066', [x, y, z], [x + dx, y, z + dz], 0.017)
    }
  }
  fencing(-7.55, -3.95, 7.68, -3.95, 8)
  fencing(-7.55, -3.95, -7.55, 2.5, 4)
  fencing(7.7, -3.95, 7.7, 0.2, 2)
  fencing(3.7, 5.05, 7.7, 5.05, 2)
  for (let x of [-8.15, -2.7, 2.7, 8.15]) {
    box(walls, steel, x, 2.65, -4.53, 0.16, 5.3, 0.3)
    box(walls, dark, x, 5.33, 0.3, 0.15, 0.23, 9.7)
    for (let z of [-4.5, 5.14]) box(roof, steel, x, 5.42, z, 0.32, 0.19, 0.28)
    box(roof, '#b1b9b8', x, 5.32, 0.3, 0.19, 0.18, 9.8)
    for (let z of [-2, 2]) box(roof, '#fff2c3', x, 5.18, z, 1.4, 0.08, 0.34)
  }
  box(walls, '#65808b', 0, 2.62, -4.66, 16.7, 5.24, 0.12)
  for (let y = 0.25; y < 5.2; y += 0.38)
    box(walls, '#455a66', 0, y, -4.58, 16.7, 0.027, 0.025)
  box(roof, '#81919a', 0, 5.56, 0.4, 16.9, 0.1, 10)
  ;[ground, fence, walls, roof].forEach(batch)
  base.add(ground, fence, walls, roof)
  return { base, fence, walls, roof, setMarking }
}
