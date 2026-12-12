import * as T from 'three'
import {Model} from './cars.js'
import {center, HALF_ROAD} from './road.js'

// Painted strips repeat along the road. The same centerline drives the
// meshes, traffic and collision limits, even through bends.
function texture(width, height, paint) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  paint(canvas.getContext('2d'),width,height)
  const map = new T.CanvasTexture(canvas)
  map.wrapT = T.RepeatWrapping
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}

function speckle(ctx, width, height, amount) {
  const image = ctx.getImageData(0,0,width,height)
  for (let i=0; i<image.data.length; i+=4) {
    const d = (Math.random()-.5) * amount
    for (let k=0;k<3;k++) image.data[i+k] += d
  }
  ctx.putImageData(image,0,0)
}

function asphalt(ctx,w,h) {
  // 64 texels per meter, including a paved shoulder on either side.
  ctx.fillStyle='#474661'
  ctx.fillRect(0,0,w,h)
  for (let i=0; i<1400; i++) {
    const x = Math.random()*w
    const lane = ((x-64)%224)/224
    const track = Math.abs(Math.sin(lane*Math.PI*2))
    ctx.fillStyle='rgba(23,22,49,' + track*.046 + ')'
    ctx.fillRect(x,0,3+Math.random()*9,h)
  }
  speckle(ctx,w,h,24)
  for (let i=1;i<4;i++) {
    ctx.fillStyle='#ebeaf7'
    ctx.fillRect(64+i*224-4,0,8,144)
  }
  for (let i=0; i<2; i++) {
    ctx.fillStyle='#292948'
    ctx.fillRect(0,0,49,h)
    ctx.fillStyle='#ffce55'
    ctx.fillRect(57,0,8,h)
    for (let y=0; y<h; y+=48) {
      ctx.fillStyle=y%96 ? '#fff4df' : '#f14058'
      ctx.fillRect(17,y,23,48)
      ctx.fillStyle='#17062d55'
      ctx.fillRect(17,y,6,48)
    }
    ctx.fillStyle='#9a8da9'
    ctx.fillRect(0,0,11,h)
    ctx.translate(w,0)
    ctx.scale(-1,1)
  }
}

function shore(ctx,w,h) {
  const water = ctx.createLinearGradient(0,0,w,0)
  for (const [u,color] of [[0,'#ffcb83'],[.035,'#ffe7a1'],[.052,'#e4fff1'],[.09,'#5ce8d9'],[.16,'#16c6da'],[.58,'#148ecd'],[1,'#2850aa']]) water.addColorStop(u,color)
  ctx.fillStyle=water
  ctx.fillRect(0,0,w,h)
  for (let i=0; i<6000; i++) {
    const x=Math.random()*w
    ctx.fillStyle=Math.random()>.2 ? '#ffffff49' : '#14458933'
    ctx.fillRect(x,Math.random()*h,x<57 ? 3 : 5+Math.random()**3*36,Math.random()*3)
  }
  for (let i=0;i<4;i++) {
    ctx.beginPath()
    ctx.lineWidth = i ? 2 : 8
    ctx.strokeStyle=i ? '#f5fffd77' : '#f5fffdcd'
    for (let y=0;y<=h;y++) {
      const a=y*Math.PI*2/h
      ctx.lineTo(54+16*i+Math.sin(3*a+i)*6+Math.sin(7*a)*3+Math.cos(13*a)*2+Math.random()*3,y)
    }
    ctx.stroke()
  }
}

function grass(ctx,w,h) {
  ctx.fillStyle='#228378'
  ctx.fillRect(0,0,w,h)
  for (let i=0; i<800; i++) {
    ctx.fillStyle=['#3ac77f5e','#12536966','#95c44b42'][i%3]
    ctx.beginPath()
    ctx.arc(Math.random()*w,Math.random()*h,4+Math.random()*32,0,Math.PI*2)
    ctx.fill()
  }
  const edge=ctx.createLinearGradient(w-160,0,w,0)
  edge.addColorStop(0,'#78bc4600')
  edge.addColorStop(.65,'#95c957')
  edge.addColorStop(.86,'#dda65c')
  edge.addColorStop(1,'#ffcb88')
  ctx.fillStyle=edge
  ctx.fillRect(0,0,w,h)
  speckle(ctx,w,h,13)
}

export function palm() {
  const tree = new Model()
  tree.add(new T.CylinderGeometry(.115,.25,3.6,8).rotateZ(.12),0xae6443, .22,1.76,0)
  for (let i=0; i<13; i++) {
    const a = 2.4*i, len = 2.85 - .082*i
    const verts = []
    const point = (u, side) => {
      const w = Math.sin(u*Math.PI) * .43 * side
      const y = 3.45 + Math.sin(u*Math.PI)*.64 + u*(i*.12-.95) - Math.abs(w)*.6
      return [u*len*Math.cos(a)-w*Math.sin(a),y,u*len*Math.sin(a)+w*Math.cos(a)]
    }
    for (let j=0; j<8; j++) {
      const u=j/8,v=(j+1)/8
      for (const s of [-1,1]) {
        const f=point(u,0),g=point(v,0),p=point(u+.035,s),q=point(v,s)
        if (s===1) verts.push(...f,...p,...g,...p,...q,...g)
        else verts.push(...f,...g,...p,...g,...q,...p)
      }
    }
    const leaf = new T.BufferGeometry()
    leaf.setAttribute('position',new T.Float32BufferAttribute(verts,3))
    leaf.computeVertexNormals()
    tree.add(leaf, [0x137857,0x12805c,0x068f5a,0x41a641,0x91bf31][Math.floor(i/3)])
  }
  return tree.geometry()
}

export function cluster(rock) {
  const model = new Model()
  const colors = rock ? [0x96747e,0xbf8174,0xebaf86] : [0x065359,0x07846b,0x45a73f]
  for (let i=0;i<9;i++) {
    const size = (rock ? 1.25 : 1.76) * (1 - .08*i)
    model.add(new T.DodecahedronGeometry(size).rotateY(i).scale(1,.84,1),colors[i%3],
      Math.sin(i*2.4)*size*1.4,.1,Math.cos(i*2.4)*size*1.4)
  }
  return model.geometry()
}

export class Coast {
  strips = []
  scenery = []
  constructor(scene) {
    const strip = (left, right, y, map, repeat, color=0xffffff) => {
      const geo = new T.PlaneGeometry(1, 104, 1, 104).rotateX(-Math.PI/2)
      const surface = new T.Mesh(geo, new T.MeshLambertMaterial({color,map}))
      surface.receiveShadow = true
      surface.position.y = y
      surface.frustumCulled = false
      scene.add(surface)
      this.strips.push({geo,left,right,repeat})
    }
    strip(-8,8,0,texture(1024,384,asphalt),6)
    strip(8,48,-.03,texture(1024,1024,shore),40)
    strip(-48,-8,-.03,texture(1024,1024,grass),40)
    const rail = HALF_ROAD+.87
    for (const s of [-1,1]) {
      strip(s*rail-.13,s*rail+.13,.47,null,1,0xffe9cd)
      strip(s*rail-.17,s*rail+.17,.04,null,1,0x58415a)
    }

    const matte = new T.MeshLambertMaterial({vertexColors:true,side:T.DoubleSide})
    const props = (geometry, spacing, x, variation, size) => {
      const count = Math.ceil(100/spacing)
      const mesh = new T.InstancedMesh(geometry,matte,count)
      mesh.castShadow = mesh.receiveShadow = true
      mesh.frustumCulled = false
      scene.add(mesh)
      this.scenery.push({mesh,spacing,x,variation,size})
    }
    const pole = new Model()
    pole.box(0x51486b,.26,.64,.32,0,.32,0)
    pole.box(0xff8836,.27,.13,.33,0,.69,0)
    const posts = pole.geometry()
    for (const s of [-1,1]) props(posts,3,s*rail,0,1)
    const bushes = cluster(false), tree = palm()
    props(bushes,4.6,-14.7,1.3,1.12)
    props(bushes,5.5,-19.2,1.5,1.23)
    props(bushes,5,-24.1,2,1.38)
    props(tree,9,-20,2,1.4)
    props(bushes,7,-30,2,1.62)
    props(tree,6,-28,2,1.38)
    props(bushes,7,-38,3,1.8)
    props(cluster(true),9,11.5,1.25,.59)
    props(tree,8,-10.65,.84,.96)
    props(tree,14,9.56,.27,.72)
    this.object = new T.Object3D()
  }

  update(scroll) {
    for (const {geo,left,right,repeat} of this.strips) {
      const {position,uv} = geo.attributes
      for (let i=0; i<position.count; i+=2) {
        const s=scroll-position.getZ(i)
        const x=center(s)
        position.setX(i, x+left)
        position.setX(i+1, x+right)
        uv.setY(i,s/repeat)
        uv.setY(i+1,s/repeat)
      }
      position.needsUpdate = uv.needsUpdate = true
    }
    const obj=this.object
    for (const {mesh,spacing,x,variation,size} of this.scenery) {
      const start=Math.floor((scroll-24)/spacing)
      for (let i=0;i<mesh.count;i++) {
        const id=start+i, s=id*spacing
        const wave=Math.sin(id*7.57+x)
        obj.position.set(x+center(s)+wave*variation,0,scroll-s)
        if (variation) {
          obj.rotation.y=id*4.15
          obj.scale.setScalar(size*(1+.17*wave))
        } else {
          obj.rotation.y=0
          obj.scale.setScalar(1)
        }
        obj.updateMatrix()
        mesh.setMatrixAt(i,obj.matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    }
  }
}
