// Off-axis projection keeps the ground registered to the screen. The taller
// a feature is, the farther it shifts as the viewer tilts the device.
export function tiltCamera(camera, height, originZ, eyeZ, tilt) {
  const x = -height * .37 * Math.tanh(tilt.x * 2.3)
  const z = height * (eyeZ - .375 * Math.tanh(tilt.z * 1.84))
  camera.position.set(x, height, originZ + z)
  camera.rotation.x = -Math.PI / 2
  const m = camera.projectionMatrix.elements
  m[8] = -x * m[0] / height
  m[9] = z * m[5] / height
  camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert()
}
