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
    walls:[[6,16,6,12],[0,8,4.88,8],[7.12,8,12,8],[6,0,6,4],[0,4.6,3.45,4.6],[9,4,12,4]]
  },
  {
    name:'Split Decision', hint:'Push up through the pink grate. Bring the halves together on the other side.',
    start:[6,14,4], goal:[2,6,4], grate:[6,8],
    walls:[[0,12,3.6,12],[12,12,8.4,12],[6,8,6,5],[3.8,8,3.8,3.4]]
  },
  {
    name:'Crosscurrent', hint:'Blue arrows mark currents. Push against the flow to reach the air pockets.',
    start:[2,14,2], goal:[2,2,4], pockets:[[10,14],[10,2]],
    currents:[[6,14,7,3,-1,0],[9.2,6,4,3,1,0]],
    walls:[[0,11.5,8,11.5],[12,7.8,4,7.8],[6.8,4,6.8,5.45],[0,4,8,4],[8,4,8,2.9]]
  },
  {
    name:'Breathing Room', hint:'Wait for the vent to release air. Collect two bubbles and slip past the moving gate.',
    start:[2,14,2], goal:[10,2,4], vent:[10,14],
    walls:[[4,16,4,12],[0,8,4,8],[8,8,12,8],[7.5,0,7.5,4.9]],
    gate:[6,8,3.25,1.32]
  },
  {
    name:'Whirlpool', hint:'The red whirlpool pulls bubbles in. Skirt its edge and avoid the rotating paddle.',
    start:[10,14,3], goal:[2,2,4], pockets:[[2,14]],
    walls:[[6,16,6,13.55],[0,8,7.6,8],[12,4,8,4]],
    drain:[5.4,9.15], paddle:[5,4,2.55,1.08]
  },
  {
    name:'Twin Reefs', hint:'Steer one half around each end of the glass shelf. Reunite above it.',
    start:[2,14,3], goal:[6,2,4], pockets:[[10,14]], grate:[6,10],
    currents:[[1.7,6.9,2,3,0,1],[10.3,6.9,2,3,0,1]],
    walls:[[6,10,6,4.6],[3.3,7,8.7,7],[4,16,4,13],[8,16,8,13]]
  },
  {
    name:'Pearl Lock', hint:'Float over the mint diamond to open the matching gate. It stays open.',
    start:[2,14,3], goal:[10,2,4], pockets:[[10,14]],
    lock:[4,4.5,8,4.5], pads:[[1.85,6.35]],
    currents:[[6,7,2.8,4,0,1]],
    walls:[[0,4.5,4,4.5],[8,4.5,12,4.5],[4,4.5,4,11.5],[8,16,8,9]]
  },
  {
    name:'Switchbacks', hint:'Follow the sloping walls. Look for the second air pocket in the left alcove.',
    start:[2,14,2], goal:[2,1.85,4], pockets:[[10,14],[2,5.4]],
    currents:[[10,10.3,3,3,0,1],[2,7.6,3,3,0,1]],
    walls:[[0,12.3,8.65,10.55],[12,8.1,3.4,6.85],[0,3.7,8.9,4.9]]
  },
  {
    name:'Undertow', hint:'Collect the air on both sides of the whirlpool. Use the outer passages to cross safely.',
    start:[10,14,2], goal:[2,2,4], pockets:[[10,6.8],[2,9.2]], drain:[6,8],
    walls:[[6,16,6,13.5],[6,0,6,2.5],
           [0,11.75,4.35,10.5],[12,4.25,7.65,5.5]]
  },
  {
    name:'Twin Keys', hint:'Rest both halves on the two mint diamonds at the same time to open the gate.',
    start:[6,14,4], goal:[10,2,4], grate:[6,11.5],
    lock:[3.5,4,8.5,4], pads:[[1.8,5.8],[7.2,5.8]],
    walls:[[0,4,3.5,4],[8.5,4,12,4],[6,11.5,6,4]]
  },
  {
    name:'Rotor Cove', hint:'Find both air pockets and the mint switch. Time your crossing around the paddle.',
    start:[2,2,2], goal:[2,14,4], pockets:[[10,2],[2,9]],
    lock:[4,12,4,16], pads:[[10,14]], paddle:[6,8.4,2.9,-1.16],
    walls:[[4,0,4,4.5],[8,0,8,4.5],[0,12,4,12],[8,16,8,12]]
  },
  {
    name:'Tide Clock', hint:'Cross the moving gate to collect both pockets. Bring them back through to the ring.',
    start:[2,14,2], goal:[10,14,4], pockets:[[2,2],[10,2]],
    gate:[6,8,3.55,1.38], currents:[[6,5.8,6,2,-1,0]],
    walls:[[0,8,4,8],[8,8,12,8],[6,16,6,10.7],[6,0,6,4.3],[3,11.7,0,11.7],[9,11.7,12,11.7]]
  },
  {
    name:'Downwell', hint:'Raise the bottom edge to split. Steer the halves around the whirlpool before joining them.',
    start:[2,2,3], goal:[2,14,4], pockets:[[10,2]], grate:[6,6],
    drain:[6,11.5], currents:[[1.8,9,2,3,0,-1],[10.2,9,2,3,0,-1]],
    walls:[[6,0,6,3.35],[6,6,6,9.7],[6,9.7,3.45,8.75],[6,9.7,8.55,8.75]]
  },
  {
    name:'The Vault', hint:'Collect the air, split at the grate and light both diamonds together. Watch the sliding gate.',
    start:[2,14.3,3], goal:[2,2,4], pockets:[[10,14.3]], grate:[6,12],
    lock:[3.2,8.4,8.8,8.4], pads:[[4.7,10.1],[10.25,10.1]],
    gate:[6,4,3.3,1.4], currents:[[6,6.2,6,2,1,0]],
    walls:[[0,8.4,3.2,8.4],[8.8,8.4,12,8.4],[6,12,6,8.4],[0,4,4,4],[8,4,12,4]]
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
    if (puzzle.lock) {
      this.lock = segment(...puzzle.lock)
      this.walls.push(this.lock)
    }
    this.pads = (puzzle.pads || []).map(([x,z]) => ({x,z,lit:false}))
    this.rim = [segment(0,0,WIDTH,0),segment(WIDTH,0,WIDTH,DEPTH),
      segment(WIDTH,DEPTH,0,DEPTH),segment(0,DEPTH,0,0)]
    this.updateMechanism()
  }

  get locked() { return Boolean(this.lock) && this.openedAt === undefined }

  updatePads() {
    if (!this.locked) return
    // Both pads must be occupied on the same step. Once released, the gate
    // stays open so the player can reunite the bubbles on the other side.
    for (const pad of this.pads) {
      pad.lit = this.bubbles.some(b => Math.hypot(b.x-pad.x,b.z-pad.z) < radius(b.air)+.62)
    }
    if (this.pads.every(pad => pad.lit)) {
      this.openedAt = this.elapsed
      this.walls.splice(this.walls.indexOf(this.lock),1)
      this.events.push('unlock')
    }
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
    this.updatePads()
    if (this.bubbles.some(b => b.air>=goal[2] && Math.hypot(b.x-goal[0],b.z-goal[1])<1.71)) {
      this.state = 'won'
    }
  }
}
