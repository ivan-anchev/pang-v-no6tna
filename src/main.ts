import { PerspectiveCamera, Vector3 } from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { createXiaoPang } from './fighter'
import { loadHead } from './fighter/head'
import { studio } from './studio'
import './style.css'

const status = document.createElement('p')
status.role = 'status'
status.textContent = 'Loading Xiao Pang…'
document.body.append(status)

const portrait = await loadHead().catch((error: unknown) => {
  status.role = 'alert'
  status.textContent =
    'Could not load the private head. Place the fitted file in local-assets/head.glb and reload.'
  console.warn(error)
})

if (portrait) {
  status.remove()
  start(portrait)
}

function start({ scene: head, glasses }: Awaited<ReturnType<typeof loadHead>>) {
  const { scene, renderer } = studio()
  const fighter = createXiaoPang(head)
  scene.add(fighter.root)
  document.body.prepend(renderer.domElement)
  const camera = new PerspectiveCamera(23, 1, 1, 4500)
  const controls = new OrbitControls(camera, renderer.domElement)
  controls.minDistance = 42
  controls.maxDistance = 1100
  controls.maxPolarAngle = Math.PI / 2 + 0.1
  controls.enablePan = false

  const views = [
    { key: '1', label: 'Side', angle: -1.47 },
    { key: '2', label: 'Front', angle: 0 },
    { key: '3', label: '¾ view', angle: -0.78 },
    { key: '4', label: 'Face', angle: -0.53 },
  ]
  let trackHead = false
  const headTarget = new Vector3()
  function followHead() {
    const target = fighter.headPosition(headTarget)
    target.y -= 2
    target.z += 2
    camera.position.sub(controls.target).add(target)
    controls.target.copy(target)
  }

  function showView(view: (typeof views)[number]) {
    const close = view.key === '4'
    trackHead = close
    const distance = close ? 110 : 574
    controls.target.set(0, 84, view.key === '1' ? 14 : 7)
    if (close) followHead()
    camera.position
      .set(distance * Math.sin(view.angle), close ? 4 : 24, distance * Math.cos(view.angle))
      .add(controls.target)
    controls.update()
    document.querySelectorAll('button[data-view]').forEach((button) => {
      button.setAttribute('aria-pressed', String(button.getAttribute('data-view') === view.key))
    })
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight
    camera.zoom = Math.min(1, camera.aspect / 0.89, innerHeight / 730 + 0.09)
    camera.updateProjectionMatrix()
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5))
    renderer.setSize(innerWidth, innerHeight)
  }

  const actions = new Map<string, () => void>()
  const panel = document.createElement('nav')
  function control(key: string, label: string, run: () => void) {
    const button = document.createElement('button')
    button.type = 'button'
    button.innerHTML = '<kbd>' + key + '</kbd>' + label
    button.onclick = run
    panel.append(button)
    actions.set(key.toLowerCase(), run)
    return button
  }
  for (const view of views) control(view.key, view.label, () => showView(view)).dataset.view = view.key
  const toggle = control('G', 'Glasses', () => {
    glasses.visible = !glasses.visible
    toggle.setAttribute('aria-pressed', String(glasses.visible))
  })
  toggle.setAttribute('aria-pressed', 'true')
  control('J', 'Light', () => fighter.attack('light'))
  control('K', 'Heavy', () => fighter.attack('heavy'))
  document.body.append(panel)
  controls.addEventListener('start', () => {
    panel.querySelector('[data-view][aria-pressed=true]')?.setAttribute('aria-pressed', 'false')
  })
  window.addEventListener('keydown', (event) => {
    if (!event.repeat && !event.ctrlKey && !event.metaKey && !event.altKey)
      actions.get(event.key.toLowerCase())?.()
  })
  window.addEventListener('resize', resize)
  resize()
  showView(views[0])
  let last: number | undefined
  renderer.setAnimationLoop((now) => {
    fighter.update(Math.min((now - (last ?? now)) / 1000, 0.06))
    last = now
    if (trackHead) followHead()
    renderer.render(scene, camera)
  })
}
