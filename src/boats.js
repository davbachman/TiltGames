import * as T from 'three'
import {Model} from './cars.js'
import {MAX_SPEED} from './regatta.js'

export function speedboat(paint) {
  const boat = new Model()
  const white = 0xfffcf2, carbon = 0x181735
  // A pointed bow, flared chines, and a flat transom for twin outboards.
  const outline = [[0,-2.96],[.36,-2.56],[.72,-1.9],[.99,-1.1],[1.12,-.22],
    [1.08,1.93],[.92,2.15],[-.92,2.15],[-1.08,1.93],[-1.12,-.22],[-.99,-1.1],[-.72,-1.9],[-.36,-2.56]]
  function surface(vertices,color) {
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(vertices.flat(),3))
    geo.computeVertexNormals()
    boat.add(geo,color)
  }
  let lower
  for (const [height,scale,color] of [[-.26,.72],[.15,.95,carbon],[.27,1,white],
    [.55,1.03,paint],[.63,1.02,white],[.72,.94,paint]]) {
    const upper = outline.map(([x,z])=>[x*scale,height,z*scale])
    if (lower) {
      const faces = []
      for (let i=0;i<upper.length;i++) {
        const j = (i+1)%upper.length
        faces.push(lower[i],upper[i],upper[j],lower[i],upper[j],lower[j])
      }
      surface(faces,color)
    }
    lower = upper
  }
  const deck = []
  for (let i=2;i<lower.length;i++) deck.push(lower[0],lower[i],lower[i-1])
  surface(deck,paint)
  for (const s of [-1,1]) {
    const stripe = (x1,x2,y,color) => {
      const a = [x1*s*.3,y,-2.38], b = [x2*s*.3,y,-2.38]
      const c = [x1*s,y,-.49], d = [x2*s,y,-.49]
      surface([a,b,c,b,d,c],color)
    }
    stripe(.055,.46,.73,white)
    stripe(.13,.32,.745,0xff5b07)
    boat.box(white,.12,.1,2.8,s*.95,.75,.39,.04)
    boat.box(carbon,.42,.61,.85,s*.47,.46,2.19,.1)
    boat.box(0x485479,.32,.15,.52,s*.47,.77,2.21,.06)
    boat.box(white,.23,.06,.09,s*.47,.86,2.26)
    boat.box(white,.16,.04,.57,s*.37,.75,1.72)
  }
  boat.shell(0x192648,[[.73,-.97,1.28,.852,.35],[1.12,-.54,1.12,.71,.25],[1.29,-.22,.9,.58,.17]])
  boat.box(paint,1.24,.15,.84,0,1.29,.51,.075)
  boat.box(white,1.19,.09,.1,0,1.34,.86,.04)
  boat.box(0x8fcbec,.84,.055,.13,0,1.24,-.354,0,.45)
  return boat.geometry()
}

export function buoy(color) {
  const model = new Model()
  const ring = (top,base,height,y,paint) =>
    model.add(new T.CylinderGeometry(top,base,height,20),paint,0,y,0)
  ring(.86,.84,.21,.1,0x13254f)
  ring(.82,.88,.23,.28,color)
  ring(.63,.8,.14,.46,0xffffff)
  ring(.38,.61,.55,.8,color)
  ring(.31,.38,.2,1.16,0xffffff)
  ring(.19,.31,.43,1.47,color)
  model.add(new T.SphereGeometry(.18,10,8),0xffec87,0,1.8,0)
  return model.geometry()
}

export function star() {
  const shape = new T.Shape()
  for (let i=0;i<10;i++) {
    const a = i*Math.PI/5, r = i%2 ? .51 : 1.12
    shape[i ? 'lineTo' : 'moveTo'](Math.sin(a)*r,Math.cos(a)*r)
  }
  shape.closePath()
  return new T.ExtrudeGeometry(shape,{depth:.16,bevelThickness:.1,bevelSize:.08,bevelSegments:1}).rotateX(-Math.PI/2)
}

// Emit foam in world coordinates so the wake records the actual turn. The
// two edges spread out while the denser propeller wash stays in the middle.
export class Wake {
  history = []
  foam = new T.InstancedMesh(new T.CircleGeometry(1,7).rotateX(-Math.PI/2),
    new T.MeshBasicMaterial({color:0xf1ffff,transparent:true,opacity:.42,depthWrite:false}),720)
  matrix = new T.Matrix4()

  constructor(world) {
    this.foam.frustumCulled = false
    world.add(this.foam)
  }

  update(run) {
    const path = this.history
    if (!run.elapsed || run.elapsed < path.at(-1)?.t) path.length = 0
    while (path.length && run.elapsed-path[0].t>1.7) path.shift()
    const last = path.at(-1)
    if (run.speed > .35 && (!last || run.elapsed-last.t >= .024)) {
      path.push({x:run.x,z:run.z,t:run.elapsed,s:Math.sin(run.heading),
        c:Math.cos(run.heading),power:run.speed/MAX_SPEED,seed:Math.random()*100})
    }
    let count = 0
    for (const p of path) {
      const age = run.elapsed-p.t
      const intensity = (1-age/1.7)*Math.sqrt(p.power)
      for (let i=0;i<10;i++) {
        const side = i%2 ? 1 : -1
        const edge = i<6
        const angle = p.seed+2.4*i
        const spread = edge ? 1+age*3.5*p.power : .28
        const x = side*spread + Math.sin(angle)*(.22+age*.38)
        const z = (edge ? .4 : 2.45)+Math.cos(angle)*.55+age*1.1
        const spray = edge && age<.32 ? Math.sin(age*9.8)*Math.abs(Math.cos(angle))*p.power*.8 : 0
        const size = (edge ? .29 : .55)*intensity*(1+Math.sin(angle)*.48)
        this.matrix.makeScale(size,1,size).setPosition(p.x+x*p.c-z*p.s,.055+spray,p.z+x*p.s+z*p.c)
        this.foam.setMatrixAt(count++,this.matrix)
      }
    }
    this.foam.count = count
    this.foam.instanceMatrix.needsUpdate = true
  }
}
