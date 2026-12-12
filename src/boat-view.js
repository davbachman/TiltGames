import * as T from 'three'
import {tiltCamera} from './camera.js'
import {speedboat,buoy,star,Wake} from './boats.js'
import {ocean,shores} from './bay.js'
import {gates,islands,bridge} from './regatta.js'

const $ = id => document.getElementById(id)
const paint = new T.MeshPhongMaterial({vertexColors:true,shininess:32,specular:0x435574,side:T.DoubleSide})
const gold = new T.MeshBasicMaterial({color:0xffe340})
const white = new T.MeshBasicMaterial({color:0xf2ffff})
const starPaint = new T.MeshPhongMaterial({color:0xffce00,emissive:0x9b4600,shininess:15,specular:0xfffbb6})

function add(world,geometry,material=paint) {
  const mesh = new T.Mesh(geometry,material)
  mesh.castShadow = material === paint || material === starPaint
  world.add(mesh)
  return mesh
}

function course(world) {
  const marks = [buoy(0xf8193d),buoy(0x00d856)]
  const halo = new T.RingGeometry(1.18,1.33,32).rotateX(-Math.PI/2)
  const dash = new T.BoxGeometry(.65,.055,.24)
  return gates.map((gate,i) => {
    const group = new T.Group()
    group.position.set(gate.x,0,gate.z)
    group.rotation.y = -Math.atan2(gate.dz,gate.dx)
    world.add(group)
    const line = new T.Group()
    group.add(line)
    const buoys = marks.map((geometry,j) => {
      const x = (j ? 1 : -1)*gate.half
      add(line,halo,white).position.set(x,.04,0)
      const mark = add(group,geometry)
      mark.position.x = x
      return mark
    })
    for (let k=-4;k<=4;k++) {
      add(line,dash,gold).position.set(k*1.04,.06,0)
      if (i === gates.length-1) add(line,dash,white).position.set(k*1.04,.06,.29)
    }
    return {line,buoys}
  })
}

function chart(run) {
  const ctx = $('chart').getContext('2d')
  ctx.clearRect(0,0,300,300)
  ctx.save()
  ctx.translate(150,150)
  ctx.scale(1.88,1.88)
  ctx.translate(-40,11)
  function circle(x,z,r,color) {
    ctx.fillStyle = color
    ctx.beginPath()
    ctx.arc(x,z,r,0,Math.PI*2)
    ctx.fill()
  }
  for (const {x,z,r} of islands) circle(x,z,r,'#3fae9c88')
  ctx.lineWidth = 1.7
  ctx.strokeStyle = '#c7f8fe91'
  ctx.setLineDash([3,2])
  ctx.beginPath()
  ctx.moveTo(0,0)
  for (const g of gates) ctx.lineTo(g.x,g.z)
  ctx.stroke()
  gates.forEach((g,i) => {
    const active = i === run.cleared
    circle(g.x,g.z,active ? 5.8 : 3.2,active ? '#ffdc34' : i<run.cleared ? '#32ffbc' : '#ddecff')
  })
  const clip = Math.max(1,Math.hypot(run.x-40,run.z+11)/72)
  ctx.translate(40+(run.x-40)/clip,-11+(run.z+11)/clip)
  ctx.rotate(run.heading)
  ctx.beginPath()
  ctx.moveTo(0,-9)
  ctx.lineTo(7,6)
  ctx.lineTo(0,4)
  ctx.lineTo(-7,6)
  ctx.closePath()
  ctx.setLineDash([])
  ctx.lineWidth = 3
  ctx.strokeStyle = '#131139'
  ctx.stroke()
  ctx.fillStyle = 'white'
  ctx.fill()
  ctx.restore()
}

export class BoatView {
  scene = new T.Scene()
  world = new T.Group()
  camera = new T.PerspectiveCamera(35,1,1,300)
  constructor(canvas,start) {
    this.renderer = new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color(0x035aac)
    const sun = new T.DirectionalLight(0xfff2da,2.18)
    sun.position.set(-20,36,-22)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024,1024)
    Object.assign(sun.shadow.camera,{left:-35,right:35,bottom:-35,top:35,near:1,far:110})
    sun.shadow.bias = -.00018
    sun.shadow.normalBias = .031
    const rim = new T.DirectionalLight(0x9fe5ff,.85)
    rim.position.set(4,2,5)
    this.scene.add(this.world,sun,sun.target,rim,new T.HemisphereLight(0xfffaff,0xc8ddff,1.55))

    this.clock = ocean(this.world)
    this.bridge = shores(this.world)
    this.gates = course(this.world)
    this.player = add(this.scene,speedboat(0xffa700))
    this.wake = new Wake(this.world)
    this.traffic = start.traffic.map((_,i) => {
      const mesh = add(this.world,speedboat([0xff1341,0x753aea,0xfe3c22,0x128aff][i]))
      mesh.scale.setScalar(.76)
      return mesh
    })
    const token = star()
    this.stars = start.stars.map(({x,z}) => {
      const mesh = add(this.world,token,starPaint)
      mesh.position.set(x,.52,z)
      return mesh
    })
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
  }

  resize() {
    const {clientWidth:w,clientHeight:h} = this.renderer.domElement
    if (!w || !h) return
    this.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,1800/Math.max(w,h)))
    this.renderer.setSize(w,h,false)
    this.screen = {w,h}
    this.camera.aspect = w/h
    this.span = Math.max(36,30/this.camera.aspect)
    this.height = this.span*1.6
    this.camera.fov = 2*T.MathUtils.radToDeg(Math.atan(this.span/2/this.height))
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  navigate(run) {
    chart(run)
    const marker = $('marker'), compass = $('compass')
    if (!run.gate) {
      marker.hidden = compass.hidden = true
      return
    }
    const dx = run.gate.x-run.x, dz = run.gate.z-run.z
    const dist = Math.hypot(dx,dz)
    const {w,h} = this.screen
    const scale = h/this.span, x = w/2+dx*scale, y = h/2+dz*scale
    marker.hidden = x<40 || x>w-40 || y<50 || y>h || (dist<6 && dz>0)
    const label = run.cleared === gates.length-1 ? 'Finish' : 'Gate ' + (run.cleared+1)
    if (marker.textContent !== label) marker.textContent = label
    marker.style.left = x+'px'
    marker.style.top = y-13+'px'
    compass.hidden = dist<6 || (!marker.hidden && dist<15)
    if (!compass.hidden) {
      const radius = Math.max(64,scale*5.8)
      compass.style.left = w/2+dx/dist*radius+'px'
      compass.style.top = h/2+dz/dist*radius+'px'
      compass.querySelector('svg').style.transform = 'rotate('+Math.atan2(dx,-dz)+'rad)'
      compass.querySelector('span').textContent = Math.round(dist)+' m'
    }
  }

  draw(run,tilt) {
    tiltCamera(this.camera,this.height,0,.34,tilt)
    this.world.position.set(-run.x,0,-run.z)
    const t = this.clock.value = run.elapsed
    this.player.position.y = .05*Math.sin(4*t)
    this.player.rotation.set(.035*Math.cos(t*3)+run.speed*.004,-run.heading,-run.bank,'YXZ')
    this.bridge.material.opacity = Math.abs(run.x-bridge.x)<5 && Math.abs(run.z-bridge.z)<11 ? .22 : 1
    this.gates.forEach(({line,buoys},i) => {
      line.visible = i === run.cleared
      buoys.forEach((obj,j) => {
        obj.position.y = .065*Math.sin(t*3+j*2+i)
        obj.rotation.z = .084*Math.cos(t*3+j*2+i)
      })
    })
    this.traffic.forEach((obj,i) => {
      const boat = run.traffic[i]
      obj.position.set(boat.x,.05*Math.sin(t*3+i),boat.z)
      obj.rotation.y = -boat.heading
    })
    this.stars.forEach((mesh,i) => {
      mesh.visible = !run.stars[i].taken
      mesh.rotation.y = .32*Math.sin(t*3+i)
      mesh.position.y = .56+Math.cos(t*4+i)*.17
    })
    this.wake.update(run)
    this.navigate(run)
    this.renderer.render(this.scene,this.camera)
    this.dirty = false
  }
}
