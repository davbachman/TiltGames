import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { END, HALF, PIECE_SCALE, RADIUS, GUTTER, FULL_RACK } from './physics.js'
import { glow, maple, resin } from './textures.js'

const lit = (color, shininess = 30, specular = 0x38313f) =>
  new T.MeshPhongMaterial({color, shininess, specular})
const neon = color => new T.MeshBasicMaterial({color})
const BASE_ASPECT = .45
const BASE_FOV = 33
// Half-length of the board model before fitting it to the screen.
const BOARD_END = 2.75

function pinGeometry() {
  const profile = [
    [0,0],[.055,0],[.061,.006],[.065,.023],[.078,.055],[.098,.094],[.11,.131],
    [.112,.156],[.109,.187],[.102,.213],[.089,.243],[.073,.272],[.063,.292],
    [.057,.306],[.052,.326],[.05,.339],[.05,.355],[.051,.363],[.054,.38],
    [.058,.393],[.067,.416],[.072,.437],[.072,.461],[.067,.483],[.056,.502],
    [.041,.516],[.024,.524],[0,.528]
  ]
  const geometry = new T.LatheGeometry(profile.map(pair => new T.Vector2(...pair)), 40)
  const colors = []
  for (let i = 0; i <= 40; i++) {
    for (const [,y] of profile) {
      const stripe = (y >= .292 && y <= .326) || (y >= .355 && y <= .38)
      const c = new T.Color(stripe ? 0xf50b32 : 0xfffbf5)
      colors.push(c.r, c.g, c.b)
    }
  }
  geometry.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return geometry
}

export class View {
  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({canvas, alpha:true, antialias:true, powerPreference:'high-performance'})
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFSoftShadowMap
    this.scene = new T.Scene()
    this.camera = new T.PerspectiveCamera(BASE_FOV, BASE_ASPECT, 0.2, 40)
    this.halo = glow()
    this.scene.add(new T.HemisphereLight(0xfff6ff, 0xcca4df, 1.57))
    const sun = new T.DirectionalLight(0xfff6ea, 2.03)
    sun.position.set(-4,7,-3)
    sun.castShadow = true
    Object.assign(sun.shadow.camera, {left:-2.7,right:2.7,top:3.8,bottom:-3.8,near:1,far:17})
    sun.shadow.normalBias = .007
    sun.shadow.bias = -.00024
    sun.shadow.mapSize.set(1024,1024)
    this.scene.add(sun)
    const rim = new T.DirectionalLight(0xacbaff,1.05)
    rim.position.set(4,1,-3)
    this.scene.add(rim)
    this.board = new T.Group()
    this.scene.add(this.board)
    this.makeLane()
    const pin = pinGeometry()
    pin.scale(PIECE_SCALE, 1, PIECE_SCALE)
    const plastic = lit(0xffffff, 54, 0xbab8ff)
    plastic.vertexColors = true
    this.pins = FULL_RACK.map(() => this.piece(pin, plastic, 0.345))
    this.ball = this.piece(new T.SphereGeometry(RADIUS, 64, 40), resin(), .52)
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
  }

  mesh(shape, material, x=0, y=0, z=0, parent=this.board) {
    const mesh = new T.Mesh(shape, material)
    mesh.position.set(x,y,z)
    parent.add(mesh)
    return mesh
  }

  spot(x, y, z, w, h, color, opacity, additive, parent = this.board) {
    const mat = new T.MeshBasicMaterial({map:this.halo, color, transparent:true, opacity,
      depthWrite:false, blending:additive ? T.AdditiveBlending : T.NormalBlending})
    const mesh = this.mesh(new T.PlaneGeometry(w,h), mat, x,y,z, parent)
    mesh.rotation.x = -Math.PI / 2
    return mesh
  }

  piece(geometry, mat, width) {
    const obj = this.mesh(geometry,mat,0,0,0,this.scene)
    obj.castShadow = true
    const shade = this.spot(0,.003,0,width,width,0x310f33,.6,false,this.scene)
    shade.scale.setScalar(PIECE_SCALE)
    return {obj, shade}
  }

  makeLane() {
    const casing = lit(0x29224a,30,0x54439b)
    const edge = lit(0x6647aa)
    const lilac = neon(0xf2c6ff)
    const pink = neon(0xff58cd)
    const box = (w,h,l,x,y,z,mat,r = 0) => this.mesh(
      r ? new RoundedBoxGeometry(w,h,l,2,r) : new T.BoxGeometry(w,h,l), mat,x,y,z)
    box(2.32,.18,5.84,0,-.275,0,casing,.085)
    const floor = this.mesh(new T.PlaneGeometry(HALF*2,BOARD_END*2),
      new T.MeshPhongMaterial({map:maple(),shininess:48,specular:0x442b1e}))
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    box(HALF*2,.115,BOARD_END*2,0,-.061,0,lit(0x883d21))
    for (const side of [-1,1]) {
      // Recessed, semi-cylindrical metal troughs.
      const pipe = new T.CylinderGeometry(.161,.161,BOARD_END*2,40,1,true,Math.PI/2,Math.PI)
      pipe.rotateX(-Math.PI/2)
      const metal = lit(0xffffff,64,0x443368)
      const colors = []
      for (let i=0; i<pipe.attributes.position.count; i++) {
        const t = pipe.attributes.position.getX(i) * side / .161
        const c = new T.Color(0x141028)
        c.lerp(new T.Color(0x644c98), Math.pow(Math.abs(t),5))
        c.lerp(new T.Color(0x9281bc), .6 * Math.exp(-(((t+.53)/.115)**2)))
        c.lerp(new T.Color(0xaa50ff), .5 * Math.exp(-(((t-.68)/.19)**2)))
        colors.push(c.r,c.g,c.b)
      }
      pipe.setAttribute('color',new T.Float32BufferAttribute(colors,3))
      metal.vertexColors = true
      metal.side = T.DoubleSide
      this.mesh(pipe,metal,GUTTER * side,-.003)
      box(.024,.032,BOARD_END*2,side*(HALF+.009),-.014,0,edge)
      box(.106,.206,5.64,side*1.119,-.028,0,casing,.036)
      box(.018,.024,5.5,side*1.067,.036,0,edge,.007)
      box(.045,.018,5.49,side*1.121,.076,0,neon(0xa43dff),.009)
      box(.016,.018,5.46,side*1.121,.084,0,lilac,.006)
      for (const z of [-1.8,0,1.8])
        this.spot(side*1.121,.1,z,.2,4.6,0xa026ff,.74,true)
      for (const z of [-2.49,-2.28,2.28,2.49]) {
        box(.047,.025,.14,side*1.121,.086,z,pink,.009)
        this.spot(side*1.121,.11,z,.335,.43,0xfe1f9d,.65,true)
      }
    }
    for (const s of [-1,1]) {
      box(2.345,.17,.154,0,-.035,s*2.818,casing,.047)
      box(1.98,.014,.018,0,.052,s*2.818,edge,.007)
      for (const x of [-.27,0,.27]) box(.19,.02,.025,x,.058,s*2.818,lilac,.01)
    }
  }

  resize() {
    const canvas = this.renderer.domElement
    const w = canvas.clientWidth, h = canvas.clientHeight
    if (!w || !h) return
    this.renderer.setPixelRatio(Math.min(2.75, Math.max(1.5, window.devicePixelRatio)))
    this.renderer.setSize(w,h,false)
    // Keep the horizontal field of view fixed. Extra vertical space extends
    // the wood and rails without shrinking or stretching the rolling pieces.
    const stretch = BASE_ASPECT * h / w
    this.board.scale.z = stretch
    this.camera.aspect = w / h
    const halfFov = T.MathUtils.degToRad(BASE_FOV / 2)
    this.camera.fov = T.MathUtils.radToDeg(2 * Math.atan(Math.tan(halfFov) * stretch))
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  draw(lane, tilt) {
    // Off-axis projection: the lane stays registered to the glass, while
    // features above and below it shift as the player's viewpoint changes.
    const camera = this.camera
    const height = 9.85
    const x = -3.65 * Math.tanh(tilt.x * 2.3)
    const z = 1.55 - 3.7 * Math.tanh(tilt.z * 1.84)
    camera.position.set(x, height, z)
    camera.rotation.x = -Math.PI/2
    const m = camera.projectionMatrix.elements
    m[8] = -x * m[0] / height
    m[9] = z * m[5] / height
    camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
    // Fit the full track even on short screens. Preserve the geometry of
    // the pin deck and the starting area, fitting only the open lane between.
    const displayEnd = BOARD_END * this.board.scale.z
    const deck = 1.7
    const approach = .75
    const displayZ = z => {
      const distance = END + z
      const fraction = T.MathUtils.smoothstep(distance, deck, 2 * END - approach)
      return z + (2 * fraction - 1) * (displayEnd - END)
    }
    const sync = (piece, body) => {
      const {obj, shade} = piece
      const p = body?.translation()
      obj.visible = Boolean(p && p.y > -.29 && Math.abs(p.z) < END+.13 && Math.abs(p.x) < 1.23)
      shade.visible = obj.visible && Math.abs(p.x) < HALF && Math.abs(p.z) < END
      if (!obj.visible) return
      const screenZ = displayZ(p.z)
      obj.position.set(p.x, p.y, screenZ)
      obj.quaternion.copy(body.rotation())
      shade.position.set(p.x+.015,.004,screenZ+.015)
    }
    for (const pin of this.pins) pin.obj.visible = pin.shade.visible = false
    for (const {id,body} of lane.pins) sync(this.pins[id-1],body)
    sync(this.ball,lane.ball)
    this.renderer.render(this.scene,camera)
    this.dirty = false
  }
}
