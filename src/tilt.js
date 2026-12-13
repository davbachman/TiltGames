// Every game waits for a real reading. A browser can offer both motion
// APIs, grant permission and still have no sensors connected.
export function requireTilt(controls, message, ready) {
  const button = document.getElementById('start')
  const label = button.querySelector('span')
  const required = 'Use a tilt-enabled phone or tablet to play.'
  let retry = false, timeout

  function prompt(problem) {
    message.textContent = {
      denied: 'Allow motion access on a tilt-enabled phone or tablet to play.',
      error: 'Couldn’t request motion access. ' + required,
      waiting: 'No motion detected. ' + required
    }[problem] || required
    button.hidden = problem === 'unavailable'
    button.disabled = button.hidden
    label.textContent = retry ? 'Retry tilt' : 'Enable tilt'
  }

  controls.onReady = () => {
    clearTimeout(timeout)
    button.disabled = false
    ready()
  }
  button.onclick = async () => {
    const request = controls.enableMotion(retry)
    button.disabled = true
    label.textContent = 'Checking tilt'
    message.textContent = 'Allow motion access, then tilt your device.'
    const problem = await request
    retry = true
    if (problem) return prompt(problem)
    // Leave the listeners in place so a slow sensor can still start up.
    if (!controls.sensor) timeout = setTimeout(() => prompt('waiting'), 2400)
  }
  prompt(controls.supported ? null : 'unavailable')
}
