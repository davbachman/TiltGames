import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Bake the small details into one vertex-colored mesh per model. Traffic
// shares the resulting geometry without a draw call for each light or wheel.
export class Model {
  parts = []
  add(shape, color, x=0, y=0, z=0) {
    const part = shape.index ? shape.toNonIndexed() : shape
    part.deleteAttribute('uv')
    part.translate(x,y,z)
    const colors = new Float32Array(part.attributes.position.count * 3)
    const c = new T.Color(color)
    for (let i=0; i<colors.length; i+=3) c.toArray(colors, i)
    part.setAttribute('color', new T.BufferAttribute(colors, 3))
    this.parts.push(part)
  }

  box(color, w,h,d, x,y,z, radius=0, pitch=0) {
    const shape = radius ? new RoundedBoxGeometry(w,h,d,1,radius) : new T.BoxGeometry(w,h,d)
    this.add(shape.rotateX(pitch), color, x,y,z)
  }

  // Join horizontal cross sections with beveled shoulders and tapered ends.
  shell(color, sections) {
    const layers = sections.map(([y, front, rear, width, cut]) => [
      [-width+cut,y,front],[width-cut,y,front],[width,y,front+cut],[width,y,rear-cut],
      [width-cut,y,rear],[-width+cut,y,rear],[-width,y,rear-cut],[-width,y,front+cut]
    ])
    // The bottom of the windows picks up a sky reflection.
    const finishes = sections.map((_, i) => {
      const base = new T.Color(color)
      if (color === glass) return base.lerp(new T.Color(0x589bc9),[.52,.03,0][i])
      return base.multiplyScalar(i === 0 ? .6 : i === 1 ? .83 : 1)
    })
    const faces = [], colors = []
    const vertex = (layer, index) => {
      faces.push(...layers[layer][index])
      finishes[layer].toArray(colors,colors.length)
    }
    for (let i=1; i<layers.length; i++) {
      for (let k=0; k<8; k++) {
        const n = (k+1)%8
        vertex(i-1,k)
        vertex(i,k)
        vertex(i,n)
        vertex(i-1,k)
        vertex(i,n)
        vertex(i-1,n)
      }
    }
    const top = layers.length-1
    for (let i=2; i<8; i++) {
      vertex(top,0)
      vertex(top,i)
      vertex(top,i-1)
    }
    const shape = new T.BufferGeometry()
    shape.setAttribute('position',new T.Float32BufferAttribute(faces,3))
    shape.computeVertexNormals()
    shape.setAttribute('color',new T.Float32BufferAttribute(colors,3))
    this.parts.push(shape)
  }

  geometry() { return mergeGeometries(this.parts) }
}

const rubber = 0x151124, trim = 0x231f37, silver = 0xbdc3de, glass = 0x192648

export function carModel(paint, type) {
  const car = new Model()
  const sport = type === 'sport', hatch = type === 'hatch'
  const roof = sport ? 1.18 : hatch ? 1.54 : 1.41
  const sill = sport ? .79 : .94
  const back = hatch ? 1.78 : 1.48
  const roofEnd = hatch ? 1.33 : .86
  car.shell(rubber, [[.15,-2.2,2.21,.94,.19],[.34,-2.23,2.22,.98,.17]])
  car.shell(paint, [
    [.25,-2.19,2.15,.94,.14],[.46,-2.22,2.19,1,.18],
    [sill-.15,-2.16,2.17,1.01,.19],[sill,-1.98,2.08,.92,.18]
  ])
  car.shell(glass, [
    [sill,-1.13,back,.905,.16],[roof-.08,-.54,roofEnd,.77,.115],
    [roof,-.42,roofEnd-.08,.69,.1]
  ])
  car.shell(paint, [[roof-.045,-.49,roofEnd-.17,.76,.11],[roof+.02,-.4,roofEnd-.21,.69,.11]])
  const darkPaint = new T.Color(paint).multiplyScalar(.42)
  for (const side of [-1,1]) {
    for (const z of [-1.43,1.45]) {
      const wheel = (r,w,x,color) => car.add(new T.CylinderGeometry(r,r,w,18).rotateZ(Math.PI/2),
        color, side*x,.35,z)
      wheel(.35,.245,.9,rubber)
      wheel(.23,.02,1.023,silver)
      wheel(.17,.023,1.025,trim)
      wheel(.073,.025,1.028,silver)
    }
    car.box(trim,.23,.13,.15,side*1.015,sill+.09,-.75,.045)
    car.box(paint,.24,.085,.14,side*1.018,sill+.13,-.765,.035)
    car.box(0xedfaff,.46,.13,.29,side*.665,sill-.055,-1.99,.04,.37)
    car.box(0xff9915,.12,.1,.2,side*.89,sill-.1,-1.965,.02,.38)
    car.box(darkPaint,.09,.105,1.37,side*.97,.31,0)
    car.box(0xff2847,.58,.16,.16,side*.585,sill-.115,2.114,.025,-.3)
    car.box(0xffb886,.4,.052,.12,side*.585,sill-.071,2.165)
    car.box(rubber,.21,.105,.14,side*.61,.28,2.2)
    // Window pillars.
    car.add(new T.BoxGeometry(.055,roof-sill,.115).rotateZ(side*.3),
      trim,side*.832,(roof+sill)/2,.13)
  }
  car.box(trim,.57,.16,.115,0,sill-.15,2.16)
  car.box(0xffe4aa,.36,.108,.035,0,sill-.15,2.222)
  car.box(trim,.78,.124,.085,0,.43,-2.194,.024)
  if (sport) {
    for (const side of [-1,1]) {
      car.box(darkPaint,.14,.035,.48,side*.54,sill+.008,-1.55,.016)
      car.box(trim,.08,.22,.14,side*.64,.89,1.87)
      car.box(darkPaint,.075,.145,.38,side*.95,1.066,1.87,.025)
    }
    car.box(paint,1.93,.078,.255,0,1.034,1.87,.035)
    car.box(rubber,1.32,.05,.57,0,.843,1.42)
    for (let i=0;i<6;i++) car.box(trim,1.38,.065,.077,0,1.19-i*.063,.78+i*.124)
    car.box(0x15152c,1.09,.022,.49,0,roof+.022,.09,.011)
  } else if (hatch) {
    for (const side of [-1,1]) car.box(trim,.069,.076,1.55,side*.572,roof+.04,.4)
  } else {
    car.box(glass,.97,.024,.52,0,roof+.021,-.02,.012)
  }
  return car.geometry()
}
