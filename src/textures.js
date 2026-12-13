import * as T from 'three'

function canvas(width, height, paint) {
  const sheet = document.createElement('canvas')
  sheet.width = width
  sheet.height = height
  paint(sheet.getContext('2d'), width, height)
  const texture = new T.CanvasTexture(sheet)
  texture.colorSpace = T.SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function randomSource() {
  let seed = 1569
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296)
}

export function maple() {
  return canvas(768, 2816, (ctx, w, h) => {
    const rand = randomSource()
    const plank = w / 19
    ctx.fillStyle = '#d5914a'
    ctx.fillRect(0, 0, w, h)
    for (let b = 0; b < 19; b++) {
      const x = b * plank
      let y = -rand() * 760
      while (y < h) {
        const length = 440 + rand() * 870
        const color = 58 + rand() * 14
        const g = ctx.createLinearGradient(x, y, x, y + length)
        g.addColorStop(0, 'hsl(32 82% ' + color + '%)')
        g.addColorStop(0.55, 'hsl(34 86% ' + (color + 3) + '%)')
        g.addColorStop(1, 'hsl(31 79% ' + color + '%)')
        ctx.fillStyle = g
        ctx.fillRect(x + 0.6, y + 1.5, plank - 1, length - 1.5)
        for (let n = 0; n < 160; n++) {
          ctx.beginPath()
          const dx = x + 3 + rand() * (plank - 6)
          const dy = y + length * rand()
          const size = (y + length - dy) * (0.02 + rand() * 0.8)
          const bend = rand() * 6 - 3
          ctx.moveTo(dx, dy)
          ctx.bezierCurveTo(dx + bend, dy + size * 0.3, dx - bend, dy + size * 0.7, dx + bend, dy + size)
          ctx.lineWidth = rand() * 1.9
          ctx.strokeStyle = rand() < 0.5 ? '#743b1415' : '#fffcda27'
          ctx.stroke()
        }
        y += length
      }
    }
    // Soft reflections from overhead fixtures and the lights along the rails.
    const g = ctx.createLinearGradient(0,0,w,0)
    for (const [offset, color] of [[0,'#66234070'],[.025,'#80281425'],[.07,'#fff3cd1c'],
      [.18,'#ffefd747'],[.27,'#fffeeb10'],[.66,'#fffbc403'],[.81,'#fffada39'],[.95,'#fffce20b'],
      [.985,'#702b2228'],[1,'#5f255155']]) g.addColorStop(offset,color)
    ctx.fillStyle = g
    ctx.fillRect(0,0,w,h)
    const dark = '#542822'
    for (let i = -3; i <= 3; i++) {
      const x = w * (0.5 + i * 0.126)
      const y = h * (0.603 + Math.abs(i) * 0.021)
      ctx.fillStyle = dark
      ctx.beginPath()
      ctx.moveTo(x,y-41)
      ctx.lineTo(x+17,y+24)
      ctx.lineTo(x,y+12)
      ctx.lineTo(x-17,y+24)
      ctx.closePath()
      ctx.fill()
      for (const row of [0.746, 0.859]) {
        ctx.beginPath()
        ctx.arc(x, h*row, i === 0 ? 9 : 6.3, 0, Math.PI * 2)
        ctx.fill()
      }
    }
    ctx.fillStyle = '#422038'
    ctx.fillRect(0, h * 0.813, w, 13)
    ctx.fillStyle = '#fff6cd82'
    ctx.fillRect(0, h * 0.813 + 13, w, 3)
    ctx.fillStyle = '#79431f7a'
    for (let i = -1; i <= 1; i+=2) {
      for (let j = 0; j < 5; j++) {
        ctx.beginPath()
        ctx.arc(w/2 + i*(j+2.6)*49, h*.486, 5, 0, 2*Math.PI)
        ctx.fill()
      }
    }
    const shade = ctx.createLinearGradient(0,0,0,h)
    shade.addColorStop(0,'#63242a87')
    shade.addColorStop(.05,'#411b2c00')
    shade.addColorStop(.93,'#ffdcaa09')
    shade.addColorStop(1,'#7d412a50')
    ctx.fillStyle = shade
    ctx.fillRect(0,0,w,h)
  })
}

export function glow() {
  return canvas(128,128, ctx => {
    const g = ctx.createRadialGradient(64,64,0,64,64,64)
    for (const [at, a] of [[0,1],[.24,.85],[.43,.42],[.65,.13],[1,0]])
      g.addColorStop(at, 'rgba(255,255,255,' + a + ')')
    ctx.fillStyle = g
    ctx.fillRect(0,0,128,128)
  })
}

// Shiny molded resin with two interleaved swirls and three recessed finger holes.
export function resin(tint) {
  const material = new T.MeshPhongMaterial({color:0xffffff, shininess:65, specular:0xdbcfff})
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec3 localN;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlocalN = normal;')
    shader.uniforms.aqua = tint
    shader.fragmentShader = 'uniform float aqua; varying vec3 localN;\n' + shader.fragmentShader.replace(
      '#include <color_fragment>', `
        vec3 p = normalize(localN);
        float t = 4.0*p.x+1.8*p.z+sin(5.0*p.y-2.0*p.z)+0.28*sin(12.0*p.x+7.0*p.z);
        float band = 0.5 + 0.5*sin(t*2.1 + 0.2*sin(11.*t));
        float grain = fract(41291.0*sin(dot(floor(p*160.),vec3(13.2,73.8,41.4))));
        vec3 paint = mix(vec3(0.018,0.003,0.16),vec3(0.29,0.026,0.84),band);
        paint += vec3(0.105,0.1,0.23)*smoothstep(0.20,0.38,sin(t*4.0)*0.42);
        paint += smoothstep(0.89,1.,grain)*vec3(0.07,0.05,0.18);
        paint = mix(paint,vec3(paint.g*.36,paint.r*1.85,paint.b*.85),aqua);
        float d = min(length(p - normalize(vec3(-.29,1.,-.31))),
                      length(p - normalize(vec3(.19,1.,-.42))));
        d = min(d,length(p - normalize(vec3(.13,1.,.18)))*.86);
        float solid = smoothstep(.114,.145,d);
        diffuseColor.rgb = mix(vec3(.004,.001,.013),paint,solid);
        diffuseColor.rgb += vec3(.26,.15,.35)*smoothstep(.113,.145,d)*(1.-smoothstep(.145,.18,d));
      `).replace('#include <opaque_fragment>', `
        float edge = 1. - max(0.,dot(normal,normalize(vViewPosition)));
        outgoingLight += vec3(.36,.23,.87)*pow(edge,2.) * solid;
        float box = max(abs(normal.x + .44)*.72, abs(normal.y-.52));
        outgoingLight += vec3(1.,.91,.99)*(.85-smoothstep(.05,.115,box)*.85)*solid;
        outgoingLight += vec3(.28,.56,1.)*smoothstep(.83,.95,normal.x)*solid;
        outgoingLight = mix(vec3(.003,.001,.009), outgoingLight, solid);
        #include <opaque_fragment>
      `)
  }
  return material
}
