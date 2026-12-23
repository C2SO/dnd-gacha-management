type Vec3 = [number, number, number]

function unit(v: Vec3): Vec3 {
  const length = Math.hypot(...v)
  return [v[0] / length, v[1] / length, v[2] / length]
}

/** Edges of an icosphere cut off at the arena floor: the Thunderdome's namesake. */
export function domeEdges(subdivisions = 2): { a: Vec3; b: Vec3 }[] {
  const t = (1 + Math.sqrt(5)) / 2
  const corners: Vec3[] = [
    [-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0],
    [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
    [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1],
  ]
  const points: Vec3[] = corners.map(unit)
  let faces: [number, number, number][] = [
    [0, 11, 5], [0, 5, 1], [0, 1, 7], [0, 7, 10], [0, 10, 11],
    [1, 5, 9], [5, 11, 4], [11, 10, 2], [10, 7, 6], [7, 1, 8],
    [3, 9, 4], [3, 4, 2], [3, 2, 6], [3, 6, 8], [3, 8, 9],
    [4, 9, 5], [2, 4, 11], [6, 2, 10], [8, 6, 7], [9, 8, 1],
  ]

  for (let s = 0; s < subdivisions; s++) {
    const seen = new Map<string, number>()
    const midpoint = (i: number, j: number) => {
      const key = i < j ? `${i}_${j}` : `${j}_${i}`
      const existing = seen.get(key)
      if (existing !== undefined) return existing
      const [p, q] = [points[i], points[j]]
      const index = points.push(unit([p[0] + q[0], p[1] + q[1], p[2] + q[2]])) - 1
      seen.set(key, index)
      return index
    }
    faces = faces.flatMap(([a, b, c]) => {
      const [ab, bc, ca] = [midpoint(a, b), midpoint(b, c), midpoint(c, a)]
      return [[a, ab, ca], [b, bc, ab], [c, ca, bc], [ab, bc, ca]] as [number, number, number][]
    })
  }

  const edges = new Map<string, { a: Vec3; b: Vec3 }>()
  for (const face of faces) {
    for (let k = 0; k < 3; k++) {
      const [i, j] = [face[k], face[(k + 1) % 3]].sort((x, y) => x - y)
      const [a, b] = [points[i], points[j]]
      if (a[1] < -0.02 || b[1] < -0.02) continue
      edges.set(`${i}_${j}`, { a, b })
    }
  }
  return [...edges.values()]
}
