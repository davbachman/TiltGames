import * as T from 'three'
import {tiltCamera} from './camera.js'
import {carModel} from './cars.js'
import {Coast} from './coast.js'
import {center} from './road.js'

export class DriveView {
  scene = new T.Scene()
  camera = new T.PerspectiveCamera(35,1,1,160)
  traffic = []
  paint = new T.MeshPhongMaterial({vertexColors:true, shininess:36, specular:0x595264})

  constructor(canvas) {
    this.renderer = new T.WebGLRenderer({canvas,antialias:true,powerPreference:'high-performance'})
    this.renderer.shadowMap.enabled = true
    this.renderer.shadowMap.type = T.PCFShadowMap
    this.scene.background = new T.Color(0x148ecd)
    this.scene.add(new T.HemisphereLight(0xfff3ff,0xdbc3ff,1.65))
    const sun = new T.DirectionalLight(0xfff2dc,2.05)
    sun.position.set(-22,39,-31)
    sun.target.position.set(0,0,-9)
    sun.castShadow = true
    sun.shadow.mapSize.set(1536,1536)
    Object.assign(sun.shadow.camera,{left:-37,right:37,bottom:-35,top:35,near:1,far:115})
    sun.shadow.bias = -.00016
    sun.shadow.normalBias = .035
    const rim = new T.DirectionalLight(0xafe5ff,.85)
    rim.position.set(6,2,4)
    this.scene.add(sun,sun.target,rim)
    this.coast = new Coast(this.scene)
    this.models = [
      carModel(0x209bff,'sedan'), carModel(0xffb20a,'hatch'), carModel(0xf6f3e7,'sedan'),
      carModel(0x703bda,'hatch'), carModel(0x22e8b4,'sedan')
    ]
    this.player = this.addCar(carModel(0xff0b17,'sport'))
    this.player.material = this.paint.clone()
    this.observer = new ResizeObserver(() => this.resize())
    this.observer.observe(canvas)
    this.resize()
  }

  addCar(geometry) {
    const mesh = new T.Mesh(geometry, this.paint)
    mesh.castShadow = true
    this.scene.add(mesh)
    return mesh
  }

  resize() {
    const {clientWidth:w,clientHeight:h} = this.renderer.domElement
    if (!w || !h) return
    this.renderer.setPixelRatio(Math.min(2,window.devicePixelRatio,1800/Math.max(w,h)))
    this.renderer.setSize(w,h,false)
    this.camera.aspect = w/h
    // Never crop the shoulders. Keep the player below center with room for
    // the dashboard, and reveal more of the coastline on wide displays.
    this.span = Math.max(32,21.75/this.camera.aspect)
    this.height = this.span*1.63
    this.camera.fov = 2*T.MathUtils.radToDeg(Math.atan(this.span/2/this.height))
    this.camera.updateProjectionMatrix()
    this.dirty = true
  }

  draw(run, tilt) {
    tiltCamera(this.camera,this.height,-.22*this.span,.415,tilt)
    this.coast.update(run.scroll)
    this.player.position.x = run.x
    this.player.rotation.y = run.yaw
    this.player.rotation.z = run.yaw*.15
    this.player.material.emissive.setHex(run.protection && Math.floor(run.protection*10)%2 ? 0xff8665 : 0)
    let count = 0
    for (const car of run.traffic) {
      if (car.hit || car.z < -this.span*.75-4 || car.z > this.span*.3+4) continue
      const model = this.models[car.color]
      if (count === this.traffic.length) this.traffic.push(this.addCar(model))
      const mesh = this.traffic[count++]
      mesh.visible = true
      mesh.geometry = model
      mesh.position.set(car.x,0,car.z)
      const s = run.scroll-car.z
      mesh.rotation.y = Math.atan((center(s-1)-center(s+1))/2)
    }
    for (let i=count; i<this.traffic.length; i++) this.traffic[i].visible = false
    this.renderer.render(this.scene,this.camera)
    this.dirty = false
  }
}
