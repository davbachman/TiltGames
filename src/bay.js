import * as T from 'three'
import {Model} from './cars.js'
import {palm,cluster} from './coast.js'
import {bridge,islands,piers,rocks} from './regatta.js'

const TAU = Math.PI*2
const matte = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})

function mesh(world,geometry,x,y,z,scale=1) {
  const obj = new T.Mesh(geometry,matte)
  obj.position.set(x,y,z)
  obj.scale.setScalar(scale)
  obj.castShadow = obj.receiveShadow = true
  world.add(obj)
  return obj
}

// Bake the reefs and shallow water once. The same contour defines the lip
// of each beach above the water and the surf immediately around it.
const contour = (a,seed) => 1 + .039*Math.sin(a*5+seed) + .028*Math.cos(a*9-seed)
const extent = 256
function seabed() {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = 2048
  const ctx = canvas.getContext('2d')
  ctx.scale(8,8)
  ctx.translate(extent/2-40,extent/2+12)
  ctx.fillStyle = '#035aac'
  ctx.fillRect(-90,-142,260,260)
  for (const {x,z,r} of [...islands,...rocks]) {
    const size = r*1.45+14
    const grad = ctx.createRadialGradient(x,z,r*.9,x,z,size)
    grad.addColorStop(0,'#68ffdc')
    grad.addColorStop(.13,'#17e4d9')
    grad.addColorStop(.44,'#00b9d6db')
    grad.addColorStop(.75,'#008cc881')
    grad.addColorStop(1,'#058bc900')
    ctx.fillStyle = grad
    ctx.fillRect(x-size,z-size,size*2,size*2)
  }
  for (const {x,z,r} of [...islands,...rocks]) {
    for (let k=0;k<4;k++) {
      ctx.beginPath()
      ctx.lineWidth = [.5,.13,.095,.18][k]
      ctx.strokeStyle = ['#efffffeb','#ecffffb0','#defff78a','#eaffff55'][k]
      for (let i=0;i<=300;i++) {
        const a = i/300*TAU
        const radius = r*contour(a,x)+k*.54*(1+Math.sin(a*7+z)*.24)+Math.random()*.19
        ctx.lineTo(x+Math.sin(a)*radius,z+Math.cos(a)*radius)
      }
      ctx.stroke()
    }
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  return map
}

export function ocean(world) {
  const time = {value:0}
  const random = new Uint8Array(256*256)
  for (let i=0;i<random.length;i++) random[i] = Math.random()*256
  const noise = new T.DataTexture(random,256,256,T.RedFormat)
  noise.magFilter = noise.minFilter = T.LinearFilter
  noise.wrapS = noise.wrapT = T.RepeatWrapping
  noise.needsUpdate = true
  // Cross two drifting ripple patterns for crests and glints. Keep Three's
  // lighting and shadow passes so the hull and palms cast onto the waves.
  const material = new T.MeshLambertMaterial({map:seabed()})
  material.onBeforeCompile = shader => {
    shader.uniforms.clock = time
    shader.uniforms.swell = {value:noise}
    shader.fragmentShader = `
      uniform float clock;
      uniform sampler2D swell;
      ` + shader.fragmentShader.replace('#include <map_fragment>',`
        vec2 p = vMapUv;
        float t = clock / 256.;
        float a = texture2D(swell,p*vec2(.9,2.8) + vec2(t*.32,t*.72)).r;
        float b = texture2D(swell,p*vec2(1.4,4.1) - vec2(t*.5,t)+a*.002).r;
        float c = texture2D(swell,p*vec2(2.8,10.)+vec2(a,b)*.004).r;
        float d = texture2D(swell,p*.20+vec2(t*.14,0.)).r;
        float crest = .48*a+.33*b+.19*c;
        diffuseColor *= texture2D(map,p+vec2(a-.5,b-.5)*.002);
        diffuseColor.rgb *= .68+.41*crest+.25*d;
        diffuseColor.rgb += vec3(.32,.9,1.) * (.10*smoothstep(.55,.85,crest)+.65*smoothstep(.76,.875,crest));
      `)
  }
  const water = new T.Mesh(new T.PlaneGeometry(extent,extent).rotateX(-Math.PI/2),material)
  water.position.set(40,0,-12)
  water.receiveShadow = true
  world.add(water)
  return time
}

function beach(r,seed) {
  const land = new Model()
  const section = (i,size,y) => {
    const a = i*TAU/48
    const radius = size*r*contour(a,seed)
    return [Math.sin(a)*radius,y,Math.cos(a)*radius]
  }
  let prev = [-.12,1.02]
  for (const [y,size,color] of [[.12,.97,0xfff0bf],[.32,.9,0xffce77],[.52,.73,0xffdd88],
    [.62,.69,0xd3d85a],[.82,.63,0x76c449],[1.1,.48,0x38a957],[1.2,0,0x1c9660]]) {
    const faces = []
    for (let i=0;i<48;i++) {
      const a = section(i,prev[1],prev[0]), b = section(i+1,prev[1],prev[0])
      const c = section(i,size,y), d = section(i+1,size,y)
      faces.push(...a,...b,...c,...b,...d,...c)
    }
    const geo = new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(faces,3))
    geo.computeVertexNormals()
    land.add(geo,color)
    prev = [y,size]
  }
  return land.geometry()
}

function walkway(w,d,high) {
  const model = new Model()
  const len = Math.max(w,d), width = Math.min(w,d)
  const height = high ? 2.3 : .84
  model.box(0x724033,width-.1,.27,len,0,height-.18,0)
  for (let i=0;i<len*2;i++) {
    model.box(i%3 ? 0xda8651 : 0xf6b166,width,.13,.46,0,height,.25+i*.5-len/2)
  }
  for (const sign of [-1,1]) {
    const x = sign*(width/2-.12)
    for (let i=0;i<=4;i++) {
      const z = (len-.4)*(i/4-.5)
      const h = high && i>0 && i<4 ? .7 : height+1
      model.add(new T.CylinderGeometry(.17,.19,h,8),0x84472c,x,height+.6-h/2,z)
      model.add(new T.CylinderGeometry(.18,.18,.14,8),0xfff0cf,x,height+.61,z)
    }
    if (high) model.box(0xf8e3af,.17,.2,len,x,height+.43,0)
  }
  return model.geometry().rotateY(w>d ? Math.PI/2 : 0)
}

export function shores(world) {
  const tree = palm(), scrub = cluster(false), stone = cluster(true)
  for (const {x,z,r} of islands) {
    mesh(world,beach(r,x),x,0,z)
    for (let i=0;i<r*1.4;i++) {
      const a = i*2.4 + x+z
      const radius = r*(.18+.55*((i*7)%11)/10)
      const size = .5+.24*Math.sin(i+z)
      const px = x+radius*Math.cos(a), pz = z+radius*Math.sin(a)
      mesh(world,i%5 ? scrub : stone,px,1.12-radius/r,pz,size+.21).rotation.y = a
      if (i%2 === 0) mesh(world,tree,px,1.15-radius/r,pz,.62+size).rotation.y = a
    }
    for (let i=0;i<4;i++) {
      const a = i*1.93+z
      mesh(world,stone,x+Math.cos(a)*r*.93,.18,z+Math.sin(a)*r*.93,.26+i*.065)
    }
  }
  for (const {x,z,r} of rocks) mesh(world,stone,x,.05,z,r*.48)
  for (const {x,z,w,d} of piers) mesh(world,walkway(w,d,false),x,0,z)
  const {x,z,w,d} = bridge
  const crossing = mesh(world,walkway(w,d,true),x,0,z)
  crossing.material = matte.clone()
  crossing.material.transparent = true
  return crossing
}
