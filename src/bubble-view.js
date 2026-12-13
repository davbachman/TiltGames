import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import {tiltCamera} from './camera.js'
import {WIDTH,DEPTH,RAIL,radius} from './tank.js'
import {film,glass,water} from './bubble-materials.js'

const tau = Math.PI*2
function mesh(parent,geometry,material,x=0,y=0,z=0) {
  const object = new T.Mesh(geometry,material)
  object.position.set(x,y,z)
  parent.add(object)
  return object
}
function plain(hex) {
  return new T.MeshBasicMaterial({color:new T.Color(hex).convertLinearToSRGB()})
}
function flat(w,h) { return new T.PlaneGeometry(w,h).rotateX(-Math.PI/2) }
function group(parent,x=0,y=0,z=0) {
  const g=new T.Group()
  g.position.set(x,y,z)
  parent.add(g)
  return g
}
function decal(paint) {
  const image = document.createElement('canvas')
  image.width = image.height = 256
  const g = image.getContext('2d')
  g.translate(128,128)
  paint(g)
  const map = new T.CanvasTexture(image)
  return new T.MeshBasicMaterial({map,transparent:true,depthWrite:false})
}
function glow(color) {
  return decal(g => {
    const fill = g.createRadialGradient(0,0,0,0,0,128)
    fill.addColorStop(0,color)
    fill.addColorStop(1,color.slice(0,7)+'00')
    g.fillStyle = fill
    g.fillRect(-128,-128,256,256)
  })
}
function crest(g) {
  g.fillStyle='#fff899'
  g.shadowColor='#ff9800'
  g.shadowBlur=23
  g.beginPath()
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5,r=i%2?50:108
    g.lineTo(Math.sin(a)*r,-Math.cos(a)*r)
  }
  g.closePath()
  g.fill()
  g.strokeStyle='#fffbe2'
  g.lineWidth=6
  g.stroke()
}
function diamond(g) {
  g.strokeStyle='#d5fff0'
  g.lineWidth=28
  g.beginPath()
  g.moveTo(0,-105)
  g.lineTo(91,0)
  g.lineTo(0,105)
  g.lineTo(-91,0)
  g.closePath()
  g.stroke()
}

function spiral(g) {
  for (let i=0;i<5;i++) {
    g.rotate(tau/5)
    g.beginPath()
    g.moveTo(0,0)
    g.bezierCurveTo(0,-80,98,-65,120,0)
    g.bezierCurveTo(69,-50,30,-34,0,0)
    g.fillStyle='#ff5876'
    g.fill()
  }
}
function arrows(g) {
  g.lineCap='round'
  g.lineJoin='round'
  g.lineWidth=28
  g.strokeStyle='#94fffd'
  for (const x of [-90,0]) {
    g.beginPath()
    g.moveTo(x,-79)
    g.lineTo(x+80,0)
    g.lineTo(x,79)
    g.stroke()
  }
}

function ring(parent,material,r,t,y) {
  return mesh(parent,new T.TorusGeometry(r,t,10,60).rotateX(-Math.PI/2),material,0,y,0)
}

function positionBar(obj,w,lift=0) {
  obj.position.set((w.x+w.endX)/2,lift,(w.z+w.endZ)/2)
  obj.rotation.y=-Math.atan2(w.endZ-w.z,w.endX-w.x)
}

function bar(parent,w,material,palette) {
  const obj=group(parent)
  const length=Math.hypot(w.endX-w.x,w.endZ-w.z)
  const shape=new RoundedBoxGeometry(length+RAIL*2,.54,RAIL*2,3,RAIL)
  mesh(obj,shape,palette.shadow,.07,.02,.14)
  mesh(obj,shape,material,0,.27,0)
  mesh(obj,new T.BoxGeometry(length,.014,.035),palette.ice,0,.54,-.045)
  positionBar(obj,w)
  return obj
}

function frame(parent,p) {
  for (const [x,z,w,d] of [[6,-.04,12.62,.54],[6,16.04,12.62,.54],[-.04,8,.54,16.6],[12.04,8,.54,16.6]]) {
    mesh(parent,new RoundedBoxGeometry(w+.22,.28,d+.22,3,.14),p.shadow,x,.05,z)
    mesh(parent,new RoundedBoxGeometry(w+.13,.44,d+.13,3,.17),p.ice,x,.19,z)
    mesh(parent,new RoundedBoxGeometry(w,.6,d,4,.2),p.frame,x,.31,z)
  }
  for (const x of [0,12]) for (const z of [0,16]) {
    mesh(parent,new T.CylinderGeometry(.29,.33,.15,24),p.chrome,x,.63,z)
    mesh(parent,new T.CylinderGeometry(.18,.18,.03,16),p.shadow,x,.72,z)
    mesh(parent,new T.BoxGeometry(.25,.015,.054),p.ice,x,.74,z).rotation.y=.72
  }
}

function bubblesOfLight(parent) {
  const points = new T.BufferGeometry()
  const positions = []
  for (let i=0;i<120;i++) positions.push(Math.random()*11.6+.2,.025,Math.random()*15.6+.2)
  points.setAttribute('position',new T.Float32BufferAttribute(positions,3))
  const motes = new T.Points(points,new T.PointsMaterial({size:.042,transparent:true,opacity:.48,depthWrite:false}))
  parent.add(motes)
  return points.attributes.position
}

export class BubbleView {
  stage = new T.Scene()
  front = new T.Scene()
  camera = new T.PerspectiveCamera(28,1,.1,100)
  clock = {value:0}
  target = new T.WebGLRenderTarget(1,1,{samples:2})
  shells = []
  sphere = new T.SphereGeometry(1,52,34)
  palette = {
    rail:glass([.28,.87,1.],this.clock),frame:glass([.16,.62,.93],this.clock),
    splitter:glass([1.,.26,.72],this.clock), gold:glass([1.28,.84,.13],this.clock),
    chrome:glass([.7,.95,1.],this.clock), dark:plain(0x073476),
    ice:plain(0xbffaff),shadow:plain(0x081448),warm:plain(0xffec67),
    mint:glass([.045,1.12,.56],this.clock),green:plain(0x42ffb8),
    pad:plain(0x063247),diamond:decal(diamond),mintGlow:glow('#24ff95dd'),
    star:decal(crest),vortex:decal(spiral),flow:decal(arrows),
    goldGlow:glow('#ffbc00d9'),pinkGlow:glow('#fa1449f9'),halo:glow('#9efaff51'),
    shade:glow('#081339dd')
  }

  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({canvas,antialias:true,alpha:true})
    this.renderer.outputColorSpace = T.LinearSRGBColorSpace
    const screen=mesh(this.front,new T.PlaneGeometry(2,2),new T.ShaderMaterial({
      uniforms:{pool:{value:this.target.texture}},depthTest:false,depthWrite:false,
      vertexShader:'varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'varying vec2 v;uniform sampler2D pool;void main(){gl_FragColor=texture2D(pool,v);}'
    }))
    screen.renderOrder=-1
    screen.frustumCulled=false
    this.tank=group(this.stage,-WIDTH/2,0,-DEPTH/2)
    this.air=group(this.front,-WIDTH/2,0,-DEPTH/2)
    mesh(this.tank,flat(WIDTH,DEPTH),water(this.clock),6,-.04,8)
    frame(this.tank,this.palette)
    this.motes=bubblesOfLight(this.tank)
    this.observer=new ResizeObserver(()=>this.resize())
    this.observer.observe(canvas)
    this.resize()
  }

  resize() {
    const {clientWidth:w,clientHeight:h}=this.renderer.domElement
    if (!w || !h) return
    const ratio=Math.min(2.5,window.devicePixelRatio,1400/Math.max(w,h))
    this.renderer.setPixelRatio(ratio)
    this.renderer.setSize(w,h,false)
    this.target.setSize(Math.round(w*ratio),Math.round(h*ratio))
    this.camera.aspect=w/h
    this.camera.fov=2*T.MathUtils.radToDeg(Math.atan(Math.max(17.65,13.65*h/w)/88))
    this.camera.updateProjectionMatrix()
    this.dirty=true
  }

  layout(run) {
    if (this.maze) {
      this.maze.traverse(m=>m.geometry?.dispose())
      this.tank.remove(this.maze)
    }
    const maze=this.maze=group(this.tank)
    const p=this.palette
    const {goal,grate,vent,drain,currents}=run.puzzle
    for (const w of run.walls) if (w!==run.lock) bar(maze,w,p.rail,p)
    this.lock=null
    if (run.lock) {
      const gate=this.lock=bar(maze,run.lock,p.mint,p)
      mesh(gate,new T.CylinderGeometry(.48,.52,.17,32),p.pad,0,.54,0)
      ring(gate,p.green,.47,.046,.64)
      mesh(gate,flat(.67,.67),p.diamond,0,.66,0)
    }
    this.pads=run.pads.map(({x,z})=>{
      const pad=group(maze,x,0,z)
      const light=mesh(pad,flat(2.95,2.95),p.mintGlow,0,.02,0)
      const disk=mesh(pad,new T.CylinderGeometry(.75,.79,.13,40),p.pad,0,.1,0)
      ring(pad,p.mint,.73,.105,.19)
      const icon=mesh(pad,flat(1,1),p.diamond,0,.23,0)
      return {light,disk,icon}
    })
    this.moving=run.moving && bar(maze,run.moving,p.splitter,p)
    if (grate) {
      const [x,z]=grate
      for (const offset of [-2,-1.5,-1,-.5,0,.5,1,1.5,2]) {
        mesh(maze,new RoundedBoxGeometry(offset%2 ? .13:.46,.38,1.18,2,.13),p.splitter,x+offset,.31,z)
      }
      for (const dz of [-.53,.53]) mesh(maze,new T.BoxGeometry(4.22,.12,.1),p.chrome,x,.51,z+dz)
    }
    const target=group(maze,goal[0],0,goal[1])
    mesh(target,flat(4.8,4.8),p.goldGlow,0,.02,0)
    mesh(target,new T.CylinderGeometry(1.13,1.24,.13,60),p.shadow,0,.1,0)
    ring(target,p.gold,1.1,.155,.21)
    ring(target,p.warm,1.09,.034,.36)
    ring(target,p.gold,.83,.044,.2)
    this.star=mesh(target,flat(1.55,1.55),p.star,0,.24,0)
    this.spark=group(target)
    for (let i=0;i<8;i++) {
      const a=tau*i/8
      mesh(this.spark,new T.OctahedronGeometry(i%2 ? .065 : .105),p.warm,1.44*Math.cos(a),.12,1.44*Math.sin(a))
    }
    this.drain=null
    if (drain || vent) {
      const [x,z]=drain || vent
      const g=group(maze,x,0,z)
      mesh(g,flat(3.4,3.4),drain?p.pinkGlow:p.halo,0,.02,0)
      mesh(g,new T.CylinderGeometry(.71,.8,.13,40),p.shadow,0,.1,0)
      ring(g,drain?p.splitter:p.chrome,.73,.105,.18)
      if (drain) this.drain=mesh(g,flat(1.46,1.46),p.vortex,0,.21,0)
      else for (let i=-1;i<=1;i++) mesh(g,new T.BoxGeometry(.1,.08,.96),p.rail,i*.3,.19,0)
    }
    this.flow=[]
    for (const [x,z,w,d,dx,dz] of currents || []) {
      for (let i=0;i<Math.max(w,d);i++) {
        const arrow=mesh(maze,flat(.96,.96),p.flow,x,.06,z)
        arrow.rotation.y=-Math.atan2(dz,dx)
        this.flow.push({arrow,x,z,dx,dz,i,length:Math.max(w,d)})
      }
    }
    this.puzzle=run.puzzle
  }

  shell(index) {
    if (!this.shells[index]) {
      const obj=mesh(this.air,this.sphere,film(this.target.texture,this.clock))
      obj.material.uniforms.phase.value=index*1.36
      const shade=mesh(this.tank,flat(1,1),this.palette.shade)
      const halo=mesh(this.tank,flat(1,1),this.palette.halo)
      this.shells.push({obj,shade,halo})
    }
    return this.shells[index]
  }

  draw(run,tilt,time) {
    if (run.puzzle!==this.puzzle) this.layout(run)
    tiltCamera(this.camera,44,0,.13,tilt)
    this.clock.value=time
    // Ease the final pocket of air into the collector, then reveal the star.
    if (run.state==='playing') this.endTime=time
    const capture=Math.min(1,(time-(this.endTime ?? time))*2)
    this.star.scale.setScalar(1+.08*Math.sin(time*3.5)+(run.state==='won' ? .42*Math.sin(capture*Math.PI) : 0))
    this.spark.rotation.y=time*.51
    if (this.lock) {
      const fraction=run.locked ? 1 : Math.max(0,1-(run.elapsed-run.openedAt)*4)
      this.lock.visible=fraction>0
      this.lock.scale.setScalar(fraction)
      this.pads.forEach(({light,disk,icon},i)=>{
        const lit=run.pads[i].lit
        disk.material=lit ? this.palette.green : this.palette.pad
        icon.material=lit ? this.palette.pad : this.palette.diamond
        icon.rotation.y=lit ? Math.PI/4 : 0
        icon.scale.setScalar(lit ? .48 : 1+.07*Math.sin(time*4))
        light.scale.setScalar(lit ? 1.35 : .87)
      })
    }
    if (this.drain) this.drain.rotation.y=-time*2.6
    if (this.moving) positionBar(this.moving,run.moving,.065)
    for (const {arrow,x,z,dx,dz,i,length} of this.flow) {
      const pos=(i+time*1.84)%length-length/2
      arrow.position.set(x+dx*pos,.06,z+dz*pos)
      arrow.scale.setScalar(Math.min(1,length/2-Math.abs(pos)))
    }
    for (let i=0;i<this.motes.count;i++) {
      this.motes.setZ(i,.2+((i*7.36+time*(.18+i%7*.022))%15.6))
    }
    this.motes.needsUpdate=true
    const bodies=[...run.bubbles,...run.pockets]
    for (let i=0;i<Math.max(bodies.length,this.shells.length);i++) {
      const {obj,shade,halo}=this.shell(i)
      const b=bodies[i]
      obj.visible=shade.visible=halo.visible=Boolean(b)
      if (!b) continue
      const captured=b.air && run.state!=='playing'
      const destination=run.state==='won' ? run.puzzle.goal : run.puzzle.drain
      const t=captured ? 1-(1-capture)**3 : 0
      const x=captured ? b.x+(destination[0]-b.x)*t : b.x
      const z=captured ? b.z+(destination[1]-b.z)*t : b.z
      const r=b.air ? radius(b.air)*(1-t) : .47+.04*Math.cos(i+time*3)
      if (r<.01) {
        obj.visible=shade.visible=halo.visible=false
        continue
      }
      const sx=1-Math.min(.29,b.squeezeX || 0), sz=1-Math.min(.29,b.squeezeZ || 0)
      obj.position.set(x,.36,z)
      obj.scale.set(r*sx/Math.sqrt(sz),r*.7,r*sz/Math.sqrt(sx))
      obj.material.uniforms.motion.value.set((b.vx || 0)*.12,(b.vz || 0)*.12,b.ripple || 0)
      shade.position.set(x+.12,.03,z+.22)
      shade.scale.setScalar(3.15*r)
      halo.position.set(x,.07,z)
      halo.scale.setScalar(3.6*r)
    }
    this.renderer.setRenderTarget(this.target)
    this.renderer.render(this.stage,this.camera)
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.front,this.camera)
    this.dirty=false
  }
}
