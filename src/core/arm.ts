import { radians, type V3 } from './types'
export const upper = 1.55,
  fore = 1.55,
  shoulder = 0.8,
  tool = 0.32
// Angles are measured from the vertical. Joint 2 and joint 3 form a planar two-link chain.
export function ik([x, y, z]: V3): number[] {
  let r = Math.hypot(x, z),
    h = y + tool - shoulder
  let e = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        (r * r + h * h - upper * upper - fore * fore) / (2 * upper * fore),
      ),
    ),
  )
  let s =
    Math.atan2(r, h) -
    Math.atan2(fore * Math.sin(e), upper + fore * Math.cos(e))
  return [
    (-Math.atan2(z, x) * 180) / Math.PI,
    (s * 180) / Math.PI,
    (e * 180) / Math.PI,
    0,
    180 - ((s + e) * 180) / Math.PI,
    0,
  ]
}
export function fk(j: number[]): V3 {
  const [a, b, c, wrist, bend] = j.map(radians)
  let dx = tool * Math.sin(bend) * Math.cos(wrist),
    dy = tool * Math.cos(bend),
    dz = -tool * Math.sin(bend) * Math.sin(wrist)
  let reach =
    upper * Math.sin(b) +
    fore * Math.sin(b + c) +
    dx * Math.cos(b + c) +
    dy * Math.sin(b + c)
  let height =
    shoulder +
    upper * Math.cos(b) +
    fore * Math.cos(b + c) -
    dx * Math.sin(b + c) +
    dy * Math.cos(b + c)
  return [
    reach * Math.cos(a) + dz * Math.sin(a),
    height,
    -reach * Math.sin(a) + dz * Math.cos(a),
  ]
}
