// Coordinates are on the glass, with +x to the right and +z toward the player.
// In the shallow tank, the area of a bubble is proportional to its air content.
export const WIDTH = 12, DEPTH = 16, RAIL = .24, STEP = 1/120
export const radius = air => .54*Math.sqrt(air)
export const puzzles = [
  {
    name:'First Rise', hint:'Guide the bubble around the glass walls to the gold ring.',
    start:[2,13.8,3], goal:[10,2,3],
    walls:[[0,11,8,11],[8,11,8,9],[12,5.5,4,5.5],[4,5.5,4,3.8]]
  },
  {
    name:'Air Pockets', hint:'Collect both small bubbles. Bring all four units of air to the ring.',
    start:[2,14,2], goal:[10,2,4], pockets:[[10,14],[2,2]],
    walls:[[4,16,4,12],[8,16,8,12],[0,8,8,8],[4,8,4,4],[8,0,8,4]]
  },
  {
    name:'The Squeeze', hint:'Gather the extra air, then keep pushing through the narrow opening.',
    start:[10,14,3], goal:[2,2,4], pockets:[[2,14]],
    walls:[[6,16,6,12],[0,8,4.88,8],[7.12,8,12,8],[6,0,6,4],[9,4,12,4]]
  },
  {
    name:'Split Decision', hint:'Push up through the pink grate. Bring the halves together on the other side.',
    start:[6,14,4], goal:[10,2,4], grate:[6,8],
    walls:[[0,12,3.6,12],[12,12,8.4,12],[6,8,6,5],[0,4,3,4]]
  },
  {
    name:'Crosscurrent', hint:'Blue arrows mark currents. Push against the flow to reach the air pockets.',
    start:[2,14,2], goal:[2,2,4], pockets:[[10,14],[10,2]],
    currents:[[6,14,7,3,-1,0],[6,6,7,3,1,0]],
    walls:[[0,11.5,8,11.5],[12,7.8,4,7.8],[0,4,8,4],[8,4,8,2.9]]
  },
  {
    name:'Breathing Room', hint:'Wait for the vent to release air. Collect two bubbles and slip past the moving gate.',
    start:[2,14,2], goal:[10,2,4], vent:[10,14],
    walls:[[4,16,4,12],[0,8,4,8],[8,8,12,8],[6,0,6,4]],
    gate:[6,8,3.6,1.1]
  },
  {
    name:'Whirlpool', hint:'The red whirlpool pulls bubbles in. Skirt its edge and avoid the rotating paddle.',
    start:[10,14,3], goal:[2,2,4], pockets:[[2,14]],
    walls:[[6,16,6,13.55],[0,8,7.6,8],[12,4,8,4]],
    drain:[5.4,9.15], paddle:[5,4,2.35,.92]
  },
  {
    name:'Twin Reefs', hint:'Split at the grate. Guide both halves through the currents and reunite above the reef.',
    start:[2,14,3], goal:[6,2,4], pockets:[[10,14]], grate:[6,10],
    currents:[[4.55,6.6,2,3,0,1],[7.45,6.6,2,3,0,1]],
    walls:[[6,10,6,4.6],[0,6.4,3,6.4],[12,6.4,9,6.4],[4,16,4,13],[8,16,8,13]]
  }
]

const clamp = (n,a,b) => Math.max(a,Math.min(n,b))
export function segment(x,z,endX,endZ) {
  return {x,z,endX,endZ}
}

function closest(w,b) {
  const dx = w.endX-w.x, dz = w.endZ-w.z
  const u = clamp(((b.x-w.x)*dx+(b.z-w.z)*dz)/(dx*dx+dz*dz),0,1)
  const x = b.x-w.x-u*dx, z = b.z-w.z-u*dz
  return {x,z,d:Math.hypot(x,z)}
}

function bubble(x,z,air) {
  return {x,z,air,vx:0,vz:0,squeezeX:0,squeezeZ:0,ripple:0}
}

export class Tank {
  elapsed = 0
  events = []
  state = 'playing'
  constructor(puzzle) {
    this.puzzle = puzzle
    this.bubbles = [bubble(...puzzle.start)]
    this.pockets = (puzzle.pockets || []).map(([x,z]) => ({x,z}))
    this.walls = puzzle.walls.map(w => segment(...w))
    if (puzzle.grate) {
      const [x,z] = puzzle.grate
      this.walls.push(segment(0,z,x-2,z),segment(x+2,z,WIDTH,z))
    }
    this.rim = [segment(0,0,WIDTH,0),segment(WIDTH,0,WIDTH,DEPTH),
      segment(WIDTH,DEPTH,0,DEPTH),segment(0,DEPTH,0,0)]
    this.updateMechanism()
  }

  get air() { return Math.max(...this.bubbles.map(b => b.air)) }

  updateMechanism() {
    const {gate,paddle} = this.puzzle
    if (gate) {
      const [x,z,travel,frequency] = gate
      const cx = x + travel*Math.sin(frequency*this.elapsed)
      this.moving = segment(cx-2,z,cx+2,z)
      this.moving.vx = travel*frequency*Math.cos(frequency*this.elapsed)
    }
    if (paddle) {
      const [x,z,arm,omega] = paddle
      const dx = arm*Math.cos(omega*this.elapsed), dz = arm*Math.sin(omega*this.elapsed)
      this.moving = segment(x-dx,z-dz,x+dx,z+dz)
      this.moving.omega = omega
    }
  }

  // Model surface tension with a spring and a firm core. The outer film can
  // compress under pressure, but a solid rail always stops the core.
  contact(b,w,dt) {
    const {x,z,d} = closest(w,b)
    const r = radius(b.air), overlap = r+RAIL-d
    if (overlap<=0 || !d) return
    const nx = x/d, nz = z/d
    const omega = w.omega || 0
    const wx = (w.vx || 0)-omega*(b.z-(w.z+w.endZ)/2)
    const wz = omega*(b.x-(w.x+w.endX)/2)
    const inward = Math.max(0,(wx-b.vx)*nx+(wz-b.vz)*nz)
    const correction = Math.max(0,overlap-r*.27)
    const impulse = correction ? inward*1.08 : (130*overlap + 14*inward)*dt
    b.x += nx*correction
    b.z += nz*correction
    b.vx += nx*impulse
    b.vz += nz*impulse
    b.squeezeX = Math.max(b.squeezeX,Math.abs(nx)*overlap/r)
    b.squeezeZ = Math.max(b.squeezeZ,Math.abs(nz)*overlap/r)
    b.ripple = Math.max(b.ripple,Math.min(.8,inward*.08))
  }

  move(b,dt,tilt) {
    const {currents,drain} = this.puzzle
    // The buoyancy force opposes the component of gravity along the glass.
    const strength = Math.hypot(tilt.x,tilt.z)
    const force = 36*clamp((strength-.022)/.22,0,1)/(strength || 1)
    let ax = -tilt.x*force, az = -tilt.z*force
    for (const [x,z,w,h,dx,dz] of currents || []) {
      if (Math.abs(b.x-x)<w/2 && Math.abs(b.z-z)<h/2) {
        ax += dx*19
        az += dz*19
      }
    }
    if (drain) {
      const x = drain[0]-b.x, z = drain[1]-b.z
      const d = Math.hypot(x,z)
      if (d<.68) {
        this.state = 'lost'
        return
      }
      const pull = Math.max(0,2.65-d)*17/d
      ax += x*pull
      az += z*pull
    }
    const drag = Math.exp(-dt*(3.4+.105*Math.hypot(b.vx,b.vz)))
    b.vx = (b.vx+ax*dt)*drag
    b.vz = (b.vz+az*dt)*drag
    b.x += b.vx*dt
    b.z += b.vz*dt
    b.ripple *= Math.exp(-3*dt)
    b.squeezeX *= Math.exp(-12*dt)
    b.squeezeZ *= Math.exp(-12*dt)
    if (this.puzzle.grate && this.split(b)) return true
    if (this.moving) this.contact(b,this.moving,dt)
    for (const wall of this.walls) this.contact(b,wall,dt)
    for (const edge of this.rim) this.contact(b,edge,dt)
  }

  split(b) {
    const [x,z] = this.puzzle.grate
    if (b.air<3 || Math.abs(x-b.x)>1.95 || Math.abs(z-b.z)>radius(b.air)+RAIL+.03) return false
    const dir = b.z>z ? -1 : 1
    if (dir*b.vz<.05) return false
    const left = Math.floor(b.air/2)
    const halves = [bubble(x-1,b.z,left),bubble(x+1,b.z,b.air-left)]
    for (const half of halves) {
      half.vz = dir*Math.max(4,Math.abs(b.vz))
      half.ripple = 1
    }
    this.bubbles.splice(this.bubbles.indexOf(b),1,...halves)
    this.events.push('split')
    return true
  }

  merge() {
    const all = this.bubbles
    for (let i=0;i<all.length;i++) {
      const a = all[i]
      for (let j=i+1;j<all.length;j++) {
        const b = all[j]
        if (Math.hypot(a.x-b.x,a.z-b.z)>radius(a.air)+radius(b.air)) continue
        const total = a.air+b.air
        const mix = key => (a[key]*a.air+b[key]*b.air)/total
        const joined = bubble(mix('x'),mix('z'),total)
        // Never join through a divider or inside a splitter.
        const walls = this.moving ? [...this.walls,this.moving] : this.walls
        if (walls.some(w => closest(w,joined).d < RAIL+.73*radius(total))) continue
        joined.vx = mix('vx')
        joined.vz = mix('vz')
        joined.ripple = 1
        all.splice(j,1)
        all[i] = joined
        this.events.push('merge')
        break
      }
    }
  }

  step(dt,tilt) {
    if (this.state!=='playing') return
    this.elapsed += dt
    this.updateMechanism()
    const {goal,vent} = this.puzzle
    if (vent && !this.pockets.length && this.air<goal[2] && this.elapsed >= (this.releaseAt ?? 1.25)) {
      this.pockets.push({x:vent[0],z:vent[1]})
      this.events.push('vent')
    }
    for (const b of [...this.bubbles]) {
      if (this.move(b,dt,tilt)) continue
      if (this.state==='lost') return
      const hit = this.pockets.findIndex(p => Math.hypot(p.x-b.x,p.z-b.z)<radius(b.air)+.61)
      if (hit>=0) {
        this.pockets.splice(hit,1)
        this.releaseAt = this.elapsed + 1.65
        b.air++
        b.ripple = 1
        this.events.push('merge')
      }
    }
    this.merge()
    if (this.bubbles.some(b => b.air>=goal[2] && Math.hypot(b.x-goal[0],b.z-goal[1])<1.71)) {
      this.state = 'won'
    }
  }
}
