import { reducedMotion } from '../utils/motion'
import { domeEdges } from './geodesic'
import { MOODS, type Mood, type Rgb } from './moods'
import { DOME_FRAG, DOME_VERT, SCENE_FRAG, SCENE_VERT, SPRITE_FRAG, SPRITE_VERT } from './shaders'

/**
 * The live backdrop: a neon grid under a wireframe Thunderdome. Scenes describe the mood they
 * want and the arena eases into it; nothing here knows about draws or sessions.
 *
 * It degrades in steps. Slow machines lose resolution first and frame rate second, reduced
 * motion gets a single still frame per mood, and no WebGL2 at all falls back to a CSS grid.
 */

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  life: number
  span: number
  size: number
  drag: number
  gravity: number
  color: Rgb
}

interface Trail {
  /** Corner points in grid cells, newest last. */
  points: { x: number; z: number }[]
  dx: number
  dz: number
  color: Rgb
  red: boolean
  length: number
}

const MAX_PARTICLES = 700
const FLOATS = 8
const TRAIL_RED: Rgb = [1, 0.1, 0.22]

function program(gl: WebGL2RenderingContext, vert: string, frag: string) {
  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)!
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(shader) ?? 'shader failed to compile')
    }
    return shader
  }
  const handle = gl.createProgram()!
  gl.attachShader(handle, compile(gl.VERTEX_SHADER, vert))
  gl.attachShader(handle, compile(gl.FRAGMENT_SHADER, frag))
  gl.linkProgram(handle)
  if (!gl.getProgramParameter(handle, gl.LINK_STATUS)) {
    throw new Error(gl.getProgramInfoLog(handle) ?? 'program failed to link')
  }
  const cache = new Map<string, WebGLUniformLocation | null>()
  return {
    handle,
    at(name: string) {
      if (!cache.has(name)) cache.set(name, gl.getUniformLocation(handle, name))
      return cache.get(name)!
    },
  }
}

export class Arena {
  private gl: WebGL2RenderingContext
  private scene
  private dome
  private sprite
  private sceneVao: WebGLVertexArrayObject
  private domeVao: WebGLVertexArrayObject
  private spriteVao: WebGLVertexArrayObject
  private spriteBuffer: WebGLBuffer
  private domeVertices: number
  private vertices = new Float32Array((MAX_PARTICLES + 400) * 6 * FLOATS)
  private used = 0

  private mood: Mood = { ...MOODS.stage, dim: 0 }
  private target: Mood = MOODS.stage
  private rate = 3
  private particles: Particle[] = []
  private trails: Trail[] = []
  private scroll = 0
  private angle = 0.5
  private clock = 12
  private ring = 0
  private ringColor: Rgb = [1, 1, 1]

  private width = 1
  private height = 1
  private scale = 1
  private quality = 1
  private slowFrames = 0
  private skip = false
  private last = 0
  private frame = 0
  private stopped = false
  private readonly onResize = () => this.resize()
  private readonly onVisibility = () => {
    this.last = 0
    this.schedule()
  }

  constructor(private canvas: HTMLCanvasElement) {
    const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' })
    if (!gl) throw new Error('WebGL2 unavailable')
    this.gl = gl

    this.scene = program(gl, SCENE_VERT, SCENE_FRAG)
    this.dome = program(gl, DOME_VERT, DOME_FRAG)
    this.sprite = program(gl, SPRITE_VERT, SPRITE_FRAG)

    this.sceneVao = this.buildVao(this.scene.handle, new Float32Array([-1, -1, 3, -1, -1, 3]), [['p', 2]]).vao

    const strut: number[] = []
    const corners = [[0, -1], [1, -1], [0, 1], [0, 1], [1, -1], [1, 1]]
    for (const { a, b } of domeEdges()) {
      const seed = Math.random()
      for (const [along, side] of corners) strut.push(...a, ...b, along, side, seed)
    }
    this.domeVao = this.buildVao(this.dome.handle, new Float32Array(strut), [['a', 3], ['b', 3], ['info', 3]]).vao
    this.domeVertices = strut.length / 9

    const sprites = this.buildVao(this.sprite.handle, this.vertices, [['pos', 2], ['uv', 2], ['tint', 4]], gl.DYNAMIC_DRAW)
    this.spriteVao = sprites.vao
    this.spriteBuffer = sprites.buffer

    gl.enable(gl.BLEND)
    gl.blendFunc(gl.ONE, gl.ONE)

    this.trails = [
      this.spawnTrail([0.37, 0.89, 1], false),
      this.spawnTrail([0.37, 0.89, 1], false),
      this.spawnTrail(TRAIL_RED, true),
    ]

    addEventListener('resize', this.onResize)
    document.addEventListener('visibilitychange', this.onVisibility)
    this.resize()
  }

  destroy() {
    this.stopped = true
    cancelAnimationFrame(this.frame)
    removeEventListener('resize', this.onResize)
    document.removeEventListener('visibilitychange', this.onVisibility)
  }

  /** Eases toward a mood; a higher rate arrives sooner. */
  setMood(mood: Mood, rate = 3) {
    this.target = mood
    this.rate = rate
    if (reducedMotion()) {
      this.mood = { ...mood, shatter: 0 }
      this.schedule()
    }
  }

  /** Particles from a point in CSS pixels, plus a ripple across the floor. */
  burst(x: number, y: number, color: Rgb, count: number, power = 1) {
    if (reducedMotion()) return
    const px = x * this.scale
    const py = this.height - y * this.scale
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      const angle = Math.random() * Math.PI * 2
      const speed = (0.15 + Math.random() ** 2) * 900 * power * this.scale
      this.particles.push({
        x: px,
        y: py,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        life: 0,
        span: 0.5 + Math.random() * 1.1,
        size: (2.5 + Math.random() * 6) * this.scale,
        drag: 2.6,
        gravity: 260 * this.scale,
        color,
      })
    }
    this.ripple(color)
  }

  /** Slow falling glitter across the whole width. */
  rain(colors: readonly Rgb[], count: number) {
    if (reducedMotion()) return
    for (let i = 0; i < count && this.particles.length < MAX_PARTICLES; i++) {
      this.particles.push({
        x: Math.random() * this.width,
        y: this.height * (1 + Math.random() * 0.9),
        vx: (Math.random() - 0.5) * 60 * this.scale,
        vy: -(120 + Math.random() * 240) * this.scale,
        life: 0,
        span: 4 + Math.random() * 2,
        size: (3 + Math.random() * 6) * this.scale,
        drag: 0,
        gravity: 0,
        color: colors[i % colors.length],
      })
    }
  }

  ripple(color: Rgb) {
    this.ring = 0.001
    this.ringColor = color
  }

  /** True when a point in CSS pixels is on top of the red light trail. */
  overRedTrail(x: number, y: number): boolean {
    const trail = this.trails.find((t) => t.red)
    if (!trail || this.target.dim < 0.9) return false
    const [px, py] = [x * this.scale, this.height - y * this.scale]
    const path = trail.points.map((p) => this.project(p.x, p.z - this.scroll))
    return path.some((b, i) => {
      if (!i) return false
      const a = path[i - 1]
      const [dx, dy] = [b.x - a.x, b.y - a.y]
      const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (py - a.y) * dy) / (dx * dx + dy * dy || 1)))
      return Math.hypot(px - a.x - dx * t, py - a.y - dy * t) < 20 * this.scale
    })
  }

  private buildVao(handle: WebGLProgram, data: Float32Array, layout: [string, number][], usage?: number) {
    const gl = this.gl
    const vao = gl.createVertexArray()!
    const buffer = gl.createBuffer()!
    gl.bindVertexArray(vao)
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer)
    gl.bufferData(gl.ARRAY_BUFFER, data, usage ?? gl.STATIC_DRAW)
    const stride = layout.reduce((sum, [, size]) => sum + size, 0) * 4
    let offset = 0
    for (const [name, size] of layout) {
      const location = gl.getAttribLocation(handle, name)
      gl.enableVertexAttribArray(location)
      gl.vertexAttribPointer(location, size, gl.FLOAT, false, stride, offset)
      offset += size * 4
    }
    return { vao, buffer }
  }

  private resize() {
    const phone = matchMedia('(pointer: coarse)').matches
    this.scale = Math.min(devicePixelRatio || 1, phone ? 1.25 : 1.5) * this.quality
    this.width = this.canvas.width = Math.max(1, Math.round(innerWidth * this.scale))
    this.height = this.canvas.height = Math.max(1, Math.round(innerHeight * this.scale))
    this.gl.viewport(0, 0, this.width, this.height)
    this.schedule()
  }

  private schedule() {
    if (this.stopped || document.hidden) return
    cancelAnimationFrame(this.frame)
    this.frame = requestAnimationFrame((now) => this.tick(now))
  }

  private tick(now: number) {
    if (this.stopped || document.hidden) return
    const still = reducedMotion()
    if (!still) this.schedule()

    // Text pages barely move, so half the frames are plenty; so are they on slow machines.
    const half = this.quality < 0.6 || (this.target.dim < 0.6 && this.mood.dim < 0.62)
    this.skip = half && !this.skip
    if (this.skip && !still) return

    const elapsed = this.last ? (now - this.last) / 1000 : 0.016
    this.last = now
    if (!half) this.watchSpeed(elapsed)
    const dt = still ? 0 : Math.min(elapsed, 0.05)
    this.update(dt)
    this.render()
  }

  /** Two seconds of consistently slow frames buys a cheaper picture. */
  private watchSpeed(elapsed: number) {
    this.slowFrames = elapsed > 0.026 && elapsed < 0.4 ? this.slowFrames + 1 : Math.max(0, this.slowFrames - 2)
    if (this.slowFrames > 60 && this.quality > 0.5) {
      this.quality -= 0.25
      this.slowFrames = 0
      this.resize()
    }
  }

  private update(dt: number) {
    const k = 1 - Math.exp(-dt * this.rate)
    const mix = (a: number, b: number) => a + (b - a) * k
    const mixRgb = (a: Rgb, b: Rgb): Rgb => [mix(a[0], b[0]), mix(a[1], b[1]), mix(a[2], b[2])]
    const [m, t] = [this.mood, this.target]
    if (dt) {
      this.mood = {
        line: mixRgb(m.line, t.line),
        hot: mixRgb(m.hot, t.hot),
        speed: mix(m.speed, t.speed),
        beam: mix(m.beam, t.beam),
        energy: mix(m.energy, t.energy),
        dim: mix(m.dim, t.dim),
        spin: mix(m.spin, t.spin),
        shatter: mix(m.shatter, t.shatter),
      }
    }

    this.clock += dt
    this.scroll += dt * this.mood.speed
    this.angle += dt * this.mood.spin
    if (this.ring) this.ring = this.ring > 1.6 ? 0 : this.ring + dt * 1.1

    for (const p of this.particles) {
      p.life += dt
      p.vx -= p.vx * p.drag * dt
      p.vy -= (p.vy * p.drag + p.gravity) * dt
      p.x += p.vx * dt
      p.y += p.vy * dt
    }
    this.particles = this.particles.filter((p) => p.life < p.span)
    this.trails = this.trails.map((trail) => this.moveTrail(trail, dt))
  }

  private spawnTrail(color: Rgb, red: boolean): Trail {
    const [minX, maxX] = this.redRange()
    const x = red ? (Math.random() < 0.5 ? minX : maxX) * 2 : Math.floor(Math.random() * 12) - 9
    const z = this.scroll + (red ? 2 : 2 + Math.floor(Math.random() * 5)) / 2
    const start = { x: x / 2, z: Math.round(z * 2) / 2 }
    return { points: [start, { ...start }], dx: red ? 0 : 1, dz: red ? 1 : 0, color, red, length: red ? 5 : 7 }
  }

  /** The red one is clickable, so it stays in the open patch of floor on the right. */
  private redRange(): [number, number] {
    const wide = this.width / this.height
    return [wide > 1 ? 1 : 0.5, Math.max(1, Math.round(wide * 1.8 * 2) / 2)]
  }

  /** Trails ride the grid lines and only ever turn at an intersection, like good citizens. */
  private moveTrail(trail: Trail, dt: number): Trail {
    const head = trail.points[trail.points.length - 1]
    const step = dt * (trail.red ? 1.7 : 2.4)
    const along = trail.dx ? head.x * trail.dx : head.z * trail.dz
    const node = Math.ceil(along * 2 + 1e-6) / 2

    if (along + step >= node) {
      if (trail.dx) head.x = node * trail.dx
      else head.z = node * trail.dz
      const depth = head.z - this.scroll
      const [minX, maxX, minZ, maxZ] = trail.red ? [...this.redRange(), 1.6, 4.5] : [-6, 1, 1, 6]
      const forced =
        (trail.dx > 0 && head.x >= maxX) || (trail.dx < 0 && head.x <= minX) ||
        (trail.dz > 0 && depth >= maxZ) || (trail.dz < 0 && depth <= minZ)
      if (forced || Math.random() < 0.3) {
        if (trail.dx) {
          trail.dz = depth <= minZ + 0.4 ? 1 : depth >= maxZ - 0.4 ? -1 : Math.random() < 0.5 ? 1 : -1
          trail.dx = 0
        } else {
          trail.dx = head.x <= minX ? 1 : head.x >= maxX ? -1 : Math.random() < 0.5 ? 1 : -1
          trail.dz = 0
        }
        trail.points.push({ ...head })
      }
    } else {
      head.x += trail.dx * step
      head.z += trail.dz * step
    }

    let spare = trail.length
    for (let i = trail.points.length - 1; i > 0; i--) {
      const [a, b] = [trail.points[i - 1], trail.points[i]]
      const length = Math.abs(a.x - b.x) + Math.abs(a.z - b.z)
      if (length > spare) {
        const t = spare / length
        trail.points[i - 1] = { x: b.x + (a.x - b.x) * t, z: b.z + (a.z - b.z) * t }
        trail.points.splice(0, i - 1)
        break
      }
      spare -= length
    }
    // The camera overtook it; start again somewhere visible.
    const lastHead = trail.points[trail.points.length - 1]
    return lastHead.z - this.scroll < 0.6 ? this.spawnTrail(trail.color, trail.red) : trail
  }

  /** Grid position to canvas pixels, matching the floor math in the scene shader. */
  private project(x: number, z: number) {
    const depth = Math.max(z, 0.5)
    return {
      x: this.width * 0.5 + (x * 0.807 * this.height) / depth,
      y: this.height * (this.horizon() - 0.3255 / depth),
      size: this.height / depth,
    }
  }

  private horizon(): number {
    return innerWidth < 861 ? 0.5 : 0.432
  }

  private quad(corners: number[][], color: Rgb, alpha: number) {
    if (this.used + 6 * FLOATS > this.vertices.length) return
    for (const i of [0, 1, 2, 2, 1, 3]) {
      const [x, y, u, v] = corners[i]
      this.vertices.set([x, y, u, v, color[0], color[1], color[2], alpha], this.used)
      this.used += FLOATS
    }
  }

  private render() {
    const { gl, mood } = this
    const horizon = this.horizon()

    gl.disable(gl.BLEND)
    gl.useProgram(this.scene.handle)
    gl.uniform2f(this.scene.at('uRes'), this.width, this.height)
    gl.uniform1f(this.scene.at('uTime'), this.clock)
    // Wrapped so the floor does not lose precision over a long session.
    gl.uniform1f(this.scene.at('uScroll'), (this.scroll * 2) % 512)
    gl.uniform1f(this.scene.at('uHorizon'), horizon)
    gl.uniform1f(this.scene.at('uVx'), 0.5)
    gl.uniform1f(this.scene.at('uEnergy'), mood.energy)
    gl.uniform1f(this.scene.at('uBeam'), mood.beam)
    gl.uniform1f(this.scene.at('uDim'), mood.dim)
    gl.uniform1f(this.scene.at('uRing'), this.ring)
    gl.uniform3f(this.scene.at('uLine'), ...mood.line)
    gl.uniform3f(this.scene.at('uHot'), ...mood.hot)
    gl.uniform3f(this.scene.at('uRingColor'), ...this.ringColor)
    gl.bindVertexArray(this.sceneVao)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    gl.enable(gl.BLEND)

    if (mood.shatter < 0.98) {
      gl.useProgram(this.dome.handle)
      gl.uniform2f(this.dome.at('uRes'), this.width, this.height)
      gl.uniform2f(this.dome.at('uCenter'), this.width / 2, this.height * horizon)
      gl.uniform1f(this.dome.at('uRadius'), Math.max(this.height * 0.8, Math.min(this.width * 0.45, this.height * 0.95)))
      gl.uniform1f(this.dome.at('uAngle'), this.angle)
      gl.uniform1f(this.dome.at('uWidth'), Math.max(3.2, this.scale * 3.8))
      gl.uniform1f(this.dome.at('uShatter'), mood.shatter)
      gl.uniform1f(this.dome.at('uTime'), this.clock)
      gl.uniform1f(this.dome.at('uEnergy'), mood.energy)
      gl.uniform1f(this.dome.at('uDim'), mood.dim)
      gl.uniform3f(this.dome.at('uLine'), ...mood.line)
      gl.uniform3f(this.dome.at('uHot'), ...mood.hot)
      gl.bindVertexArray(this.domeVao)
      gl.drawArrays(gl.TRIANGLES, 0, this.domeVertices)
    }

    this.used = 0
    for (const trail of this.trails) {
      for (let i = 1; i < trail.points.length; i++) {
        const a = this.project(trail.points[i - 1].x, trail.points[i - 1].z - this.scroll)
        const b = this.project(trail.points[i].x, trail.points[i].z - this.scroll)
        const length = Math.hypot(b.x - a.x, b.y - a.y) || 1
        const [nx, ny] = [-(b.y - a.y) / length, (b.x - a.x) / length]
        const [wa, wb] = [a, b].map((p) => Math.min(p.size * 0.022, 15 * this.scale))
        this.quad(
          [
            [a.x + nx * wa, a.y + ny * wa, 0, 1],
            [a.x - nx * wa, a.y - ny * wa, 0, -1],
            [b.x + nx * wb, b.y + ny * wb, 0, 1],
            [b.x - nx * wb, b.y - ny * wb, 0, -1],
          ],
          trail.red ? trail.color : mood.hot,
          mood.dim,
        )
      }
    }
    for (const p of this.particles) {
      const fade = 1 - p.life / p.span
      const s = p.size * 2
      this.quad(
        [
          [p.x - s, p.y - s, -1, -1],
          [p.x + s, p.y - s, 1, -1],
          [p.x - s, p.y + s, -1, 1],
          [p.x + s, p.y + s, 1, 1],
        ],
        p.color,
        fade,
      )
    }
    if (this.used) {
      gl.useProgram(this.sprite.handle)
      gl.uniform2f(this.sprite.at('uRes'), this.width, this.height)
      gl.bindVertexArray(this.spriteVao)
      gl.bindBuffer(gl.ARRAY_BUFFER, this.spriteBuffer)
      gl.bufferSubData(gl.ARRAY_BUFFER, 0, this.vertices.subarray(0, this.used))
      gl.drawArrays(gl.TRIANGLES, 0, this.used / FLOATS)
    }
  }
}
