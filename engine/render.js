import * as T from 'three'

export async function createRenderer(canvas, layout, packed, show) {
  const [w, h] = layout.projector
  const stream = new Blob([packed]).stream().pipeThrough(new DecompressionStream('gzip'))
  const raw = await new Response(stream).arrayBuffer()
  if (raw.byteLength !== w*h*8) throw Error('Wrong map size')
  const renderer = new T.WebGLRenderer({canvas, alpha: false})
  if (Math.max(w,h) > renderer.capabilities.maxTextureSize) throw Error('Map too large for GPU')
  renderer.setSize(w, h, false)
  if (renderer.getContext().drawingBufferWidth !== w || renderer.getContext().drawingBufferHeight !== h)
    throw Error('GPU drawing buffer too small')
  renderer.setClearColor(0, 1)
  let error
  renderer.debug.onShaderError = (gl, p, vs, fs) => {
    error = Error([gl.getShaderInfoLog(vs), gl.getShaderInfoLog(fs), gl.getProgramInfoLog(p)].join(' '))
  }
  const map = new T.DataTexture(new Uint16Array(raw), w, h, T.RGBAIntegerFormat, T.UnsignedShortType)
  map.internalFormat = 'RGBA16UI'
  map.needsUpdate = true
  const uniforms = {
    ...show.uniforms,
    surfaceMap: {value: map}, showTime: {value: 0}, brightness: {value: 1}
  }
  const material = new T.ShaderMaterial({
    glslVersion: T.GLSL3, uniforms,
    vertexShader: 'void main(){ gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `
      uniform highp usampler2D surfaceMap;
      uniform float showTime, brightness;
      out vec4 pixel;
      ${show.shader}
      void main() {
        ivec2 p = ivec2(gl_FragCoord.xy);
        p.y = textureSize(surfaceMap, 0).y - 1 - p.y;
        uvec4 data = texelFetch(surfaceMap, p, 0);
        vec3 light = vec3(0.);
        if (data.r != 0u) {
          light = shade(int(data.r), vec2(data.ba)/65535., float(data.g), showTime);
        }
        pixel = vec4(clamp(light, 0., 1.) * brightness, 1.);
      }`
  })
  const mesh = new T.Mesh(new T.PlaneGeometry(2, 2), material)
  mesh.frustumCulled = false
  const camera = new T.Camera()
  function draw(seconds, level) {
    if (seconds == null) return renderer.clear()
    uniforms.showTime.value = seconds
    uniforms.brightness.value = level
    show.frame?.({seconds, seed: show.seed, uniforms, surfaces: layout.surfaces})
    renderer.render(mesh, camera)
    if (error) throw error
  }
  draw(0, 0)
  renderer.clear()
  return draw
}
