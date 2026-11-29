import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { useMotionPreferences } from '../../hooks/useMotionPreferences'

/**
 * Extra-large Pure-Code 3D Pop-Up Monas Monument using procedural Three.js geometry.
 * Zero external .glb/.obj dependencies, tight Box3 camera framing, 360° drag & hover.
 */
export default function Monas3D({ heroRef }) {
  const stageRef = useRef(null)
  const canvasRef = useRef(null)
  const dragZoneRef = useRef(null)
  const { reduceMotion } = useMotionPreferences()
  const reduceMotionRef = useRef(reduceMotion)
  const [webglFallback, setWebglFallback] = useState(() => {
    try {
      const testCanvas = document.createElement('canvas')
      return !(testCanvas.getContext('webgl2') || testCanvas.getContext('webgl'))
    } catch {
      return true
    }
  })

  useEffect(() => {
    reduceMotionRef.current = reduceMotion
  }, [reduceMotion])

  useEffect(() => {
    if (webglFallback) return undefined
    const canvas = canvasRef.current
    const stage = stageRef.current
    const dragZone = dragZoneRef.current
    if (!canvas || !stage || !dragZone) return undefined

    let renderer
    try {
      renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
    } catch {
      queueMicrotask(() => setWebglFallback(true))
      return undefined
    }

    const width = stage.clientWidth || 520
    const height = stage.clientHeight || 676

    const scene = new THREE.Scene()
    const camera = new THREE.PerspectiveCamera(26, width / height, 0.1, 100)

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
    renderer.setSize(width, height)
    renderer.outputColorSpace = THREE.SRGBColorSpace
    renderer.toneMapping = THREE.ACESFilmicToneMapping
    renderer.toneMappingExposure = 1.15

    // Studio 3-Point + Golden Flame Lighting
    scene.add(new THREE.HemisphereLight(0xfffdf4, 0x4e351e, 1.08))

    const keyLight = new THREE.DirectionalLight(0xfff7e0, 1.5)
    keyLight.position.set(5.5, 8.5, 6.5)
    scene.add(keyLight)

    const fillLight = new THREE.DirectionalLight(0xe9e4cc, 0.6)
    fillLight.position.set(-5.0, 2.5, 4.0)
    scene.add(fillLight)

    const rimLight = new THREE.DirectionalLight(0xbfd3aa, 0.98)
    rimLight.position.set(-4.5, 5.0, -5.5)
    scene.add(rimLight)

    const flameGlowLight = new THREE.PointLight(0xffd25a, 2.2, 8.5)
    flameGlowLight.position.set(0, 3.6, 1.3)
    scene.add(flameGlowLight)

    // Procedural Indonesian Cream Marble Cladding Texture
    function createArchitecturalMarbleTexture() {
      const c = document.createElement('canvas')
      c.width = 512
      c.height = 512
      const ctx = c.getContext('2d')
      ctx.fillStyle = '#F7F6E3'
      ctx.fillRect(0, 0, 512, 512)

      for (let i = 0; i < 1200; i += 1) {
        ctx.fillStyle = i % 3 === 0 ? 'rgba(175,163,134,0.11)' : 'rgba(255,255,255,0.26)'
        ctx.fillRect(
          Math.random() * 512,
          Math.random() * 512,
          Math.random() * 34 + 6,
          Math.random() * 3 + 1,
        )
      }

      ctx.strokeStyle = 'rgba(108,82,52,0.11)'
      ctx.lineWidth = 1.2
      for (let y = 0; y < 512; y += 32) {
        ctx.beginPath()
        ctx.moveTo(0, y)
        ctx.lineTo(512, y)
        ctx.stroke()
      }
      for (let x = 0; x < 512; x += 64) {
        ctx.beginPath()
        ctx.moveTo(x, 0)
        ctx.lineTo(x, 512)
        ctx.stroke()
      }

      const tex = new THREE.CanvasTexture(c)
      tex.wrapS = THREE.RepeatWrapping
      tex.wrapT = THREE.RepeatWrapping
      tex.repeat.set(2, 5)
      tex.colorSpace = THREE.SRGBColorSpace
      return tex
    }

    // Soft Radial Halo Sprite Texture for Golden Flame
    function createGlowSpriteTexture() {
      const c = document.createElement('canvas')
      c.width = 128
      c.height = 128
      const ctx = c.getContext('2d')
      const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62)
      grad.addColorStop(0, 'rgba(255, 224, 118, 0.95)')
      grad.addColorStop(0.35, 'rgba(246, 184, 52, 0.42)')
      grad.addColorStop(1, 'rgba(246, 184, 52, 0)')
      ctx.fillStyle = grad
      ctx.fillRect(0, 0, 128, 128)
      const tex = new THREE.CanvasTexture(c)
      tex.colorSpace = THREE.SRGBColorSpace
      return tex
    }

    const marbleTex = createArchitecturalMarbleTexture()
    const glowTex = createGlowSpriteTexture()

    const marbleMat = new THREE.MeshStandardMaterial({
      map: marbleTex,
      color: 0xfaf9ec,
      roughness: 0.36,
      metalness: 0.06,
    })
    const warmStoneMat = new THREE.MeshStandardMaterial({
      color: 0xe3dec5,
      roughness: 0.48,
      metalness: 0.08,
    })
    const trimDarkMat = new THREE.MeshStandardMaterial({
      color: 0x4e351e,
      roughness: 0.52,
      metalness: 0.18,
    })
    const bronzeMat = new THREE.MeshStandardMaterial({
      color: 0x6c5234,
      roughness: 0.35,
      metalness: 0.56,
    })
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x2f3d29,
      roughness: 0.12,
      metalness: 0.85,
    })
    const goldFlameMat = new THREE.MeshStandardMaterial({
      color: 0xf7c948,
      emissive: 0xb87312,
      emissiveIntensity: 0.55,
      metalness: 0.92,
      roughness: 0.15,
    })
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x293321,
      transparent: true,
      opacity: 0.28,
    })
    const spriteMat = new THREE.SpriteMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0.74,
      depthWrite: false,
    })

    const geometries = []
    const trackGeo = (geo) => {
      geometries.push(geo)
      return geo
    }

    const rootPivot = new THREE.Group()
    scene.add(rootPivot)

    const monasBody = new THREE.Group()
    const addPart = (geo, mat, y, rotY = 0, x = 0, z = 0) => {
      const mesh = new THREE.Mesh(trackGeo(geo), mat)
      mesh.position.set(x, y, z)
      mesh.rotation.y = rotY
      monasBody.add(mesh)
      return mesh
    }

    // 1. Pelataran Bawah
    addPart(new THREE.BoxGeometry(2.86, 0.16, 2.86), trimDarkMat, 0.08)
    addPart(new THREE.BoxGeometry(2.58, 0.14, 2.58), warmStoneMat, 0.23)
    addPart(new THREE.BoxGeometry(2.30, 0.12, 2.30), marbleMat, 0.36)

    for (let i = 0; i < 4; i += 1) {
      const stairGroup = new THREE.Group()
      stairGroup.rotation.y = (i * Math.PI) / 2
      for (let s = 0; s < 3; s += 1) {
        const step = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.68, 0.075, 0.36 - s * 0.07)),
          warmStoneMat,
        )
        step.position.set(0, 0.13 + s * 0.08, 1.3 - s * 0.05)
        stairGroup.add(step)
      }
      monasBody.add(stairGroup)
    }

    // 2. Museum Sejarah Pedestal with Recessed Colonnade
    addPart(new THREE.BoxGeometry(1.66, 0.60, 1.66), marbleMat, 0.72)
    addPart(new THREE.BoxGeometry(1.30, 0.36, 1.70), trimDarkMat, 0.71)
    addPart(new THREE.BoxGeometry(1.70, 0.36, 1.30), trimDarkMat, 0.71)

    for (let side = 0; side < 4; side += 1) {
      const colGroup = new THREE.Group()
      colGroup.rotation.y = (side * Math.PI) / 2
      for (let p = -2; p <= 2; p += 1) {
        const pillar = new THREE.Mesh(
          trackGeo(new THREE.BoxGeometry(0.064, 0.38, 0.068)),
          marbleMat,
        )
        pillar.position.set(p * 0.25, 0.71, 0.84)
        colGroup.add(pillar)
      }
      monasBody.add(colGroup)
    }

    // 3. Cawan Monas
    ;[
      { rBot: 1.08, rTop: 1.24, h: 0.18, y: 1.11 },
      { rBot: 1.24, rTop: 1.46, h: 0.20, y: 1.30 },
      { rBot: 1.46, rTop: 1.76, h: 0.24, y: 1.52 },
    ].forEach((tier) => {
      addPart(new THREE.CylinderGeometry(tier.rTop, tier.rBot, tier.h, 4), marbleMat, tier.y, Math.PI / 4)
    })

    // Pelataran Cawan Deck + Perimeter Railing
    addPart(new THREE.BoxGeometry(2.56, 0.12, 2.56), warmStoneMat, 1.70)
    addPart(new THREE.BoxGeometry(2.60, 0.045, 2.60), bronzeMat, 1.78)

    for (let side = 0; side < 4; side += 1) {
      const rail = new THREE.Group()
      rail.rotation.y = (side * Math.PI) / 2
      const topBar = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(2.54, 0.028, 0.028)), bronzeMat)
      topBar.position.set(0, 1.89, 1.27)
      rail.add(topBar)
      for (let p = -3; p <= 3; p += 1) {
        const post = new THREE.Mesh(trackGeo(new THREE.BoxGeometry(0.028, 0.12, 0.028)), bronzeMat)
        post.position.set(p * 0.40, 1.83, 1.27)
        rail.add(post)
      }
      monasBody.add(rail)
    }

    // 4. Obelisk Base Collar
    addPart(new THREE.BoxGeometry(1.22, 0.17, 1.22), warmStoneMat, 1.84)
    addPart(new THREE.BoxGeometry(1.08, 0.11, 1.08), marbleMat, 1.98)

    // 5. Tall Commanding Tapering Obelisk Tower
    addPart(new THREE.CylinderGeometry(0.39, 0.72, 3.55, 4), marbleMat, 3.81, Math.PI / 4)

    for (let side = 0; side < 4; side += 1) {
      const faceGroup = new THREE.Group()
      faceGroup.rotation.y = (side * Math.PI) / 2
      const groove = new THREE.Mesh(
        trackGeo(new THREE.BoxGeometry(0.075, 3.38, 0.036)),
        warmStoneMat,
      )
      groove.position.set(0, 3.81, 0.39)
      groove.rotation.x = -0.066
      faceGroup.add(groove)
      monasBody.add(faceGroup)
    }

    // 6. Pelataran Puncak
    addPart(new THREE.CylinderGeometry(0.68, 0.39, 0.28, 4), warmStoneMat, 5.72, Math.PI / 4)
    addPart(new THREE.BoxGeometry(1.06, 0.11, 1.06), marbleMat, 5.91)
    addPart(new THREE.BoxGeometry(1.10, 0.04, 1.10), bronzeMat, 5.99)
    addPart(new THREE.BoxGeometry(0.70, 0.20, 0.70), glassMat, 6.07)
    addPart(new THREE.BoxGeometry(0.78, 0.08, 0.78), marbleMat, 6.21)
    addPart(new THREE.CylinderGeometry(0.19, 0.34, 0.20, 8), warmStoneMat, 6.35)

    // 7. Bold Sculpted Golden Flame (Lidah Api Kemerdekaan)
    const flameGroup = new THREE.Group()
    flameGroup.position.y = 6.44

    const flameProfile = [
      new THREE.Vector2(0.01, 0.00),
      new THREE.Vector2(0.25, 0.14),
      new THREE.Vector2(0.31, 0.34),
      new THREE.Vector2(0.25, 0.62),
      new THREE.Vector2(0.14, 0.86),
      new THREE.Vector2(0.04, 1.04),
      new THREE.Vector2(0.004, 1.16),
    ]
    flameGroup.add(new THREE.Mesh(trackGeo(new THREE.LatheGeometry(flameProfile, 24)), goldFlameMat))

    for (let i = 0; i < 6; i += 1) {
      const a = (i * Math.PI * 2) / 6
      const tongue = new THREE.Mesh(
        trackGeo(new THREE.ConeGeometry(0.115, 0.62 + (i % 2) * 0.16, 10)),
        goldFlameMat,
      )
      tongue.position.set(Math.cos(a) * 0.13, 0.39 + (i % 2) * 0.05, Math.sin(a) * 0.13)
      tongue.rotation.z = -Math.cos(a) * 0.24
      tongue.rotation.x = Math.sin(a) * 0.24
      flameGroup.add(tongue)
    }

    const glowSprite = new THREE.Sprite(spriteMat)
    glowSprite.scale.set(1.65, 1.65, 1)
    glowSprite.position.y = 0.56
    flameGroup.add(glowSprite)
    monasBody.add(flameGroup)

    rootPivot.add(monasBody)

    const shadowDisc = new THREE.Mesh(trackGeo(new THREE.CircleGeometry(1.75, 36)), shadowMat)
    shadowDisc.rotation.x = -Math.PI / 2
    rootPivot.add(shadowDisc)

    function fitMonasToCamera() {
      monasBody.position.set(0, 0, 0)
      monasBody.updateMatrixWorld(true)
      const box = new THREE.Box3().setFromObject(monasBody)
      const size = box.getSize(new THREE.Vector3())
      const center = box.getCenter(new THREE.Vector3())

      monasBody.position.set(-center.x, -center.y, -center.z)
      shadowDisc.position.set(0, -size.y / 2 - 0.03, 0)

      const rotDiameter = Math.hypot(size.x, size.z)
      const totalHeight = size.y + 0.16

      const vFov = THREE.MathUtils.degToRad(camera.fov)
      const hFov = 2 * Math.atan(Math.tan(vFov / 2) * camera.aspect)

      const distV = ((totalHeight / 2) / Math.tan(vFov / 2)) * 1.18
      const distH = ((rotDiameter / 2) / Math.tan(hFov / 2)) * 1.04 + rotDiameter / 2

      const safeDist = Math.max(distV, distH)
      camera.position.set(0, 0.18, safeDist)
      camera.lookAt(0, 0.08, 0)
    }
    fitMonasToCamera()

    let popProgress = reduceMotionRef.current ? 1 : 0
    const easeOutCubic = (x) => 1 - Math.pow(1 - x, 3)

    let isDragging = false
    let prevX = 0
    let targetRotY = 0.55
    let currentRotY = 0.55
    let targetTiltX = 0.04
    let currentTiltX = 0.04

    const onPointerDown = (e) => {
      isDragging = true
      prevX = e.clientX
      dragZone.setPointerCapture(e.pointerId)
    }
    const onPointerMove = (e) => {
      if (!isDragging) return
      targetRotY += (e.clientX - prevX) * 0.012
      prevX = e.clientX
    }
    const onPointerUp = () => {
      isDragging = false
    }

    dragZone.addEventListener('pointerdown', onPointerDown)
    dragZone.addEventListener('pointermove', onPointerMove)
    dragZone.addEventListener('pointerup', onPointerUp)
    dragZone.addEventListener('pointercancel', onPointerUp)

    const heroEl = heroRef?.current
    const onHeroPointerMove = (e) => {
      if (isDragging || reduceMotionRef.current || !heroEl) return
      const rect = heroEl.getBoundingClientRect()
      if (!rect.height) return
      targetTiltX = ((e.clientY - rect.top) / rect.height - 0.5) * 0.09
    }
    if (heroEl) {
      heroEl.addEventListener('pointermove', onHeroPointerMove)
    }

    const startTime = performance.now()
    let prevTime = startTime
    let frameId

    const animate = (now) => {
      frameId = requestAnimationFrame(animate)
      const dt = Math.min((now - prevTime) / 1000, 0.05)
      const t = (now - startTime) / 1000
      prevTime = now

      const reduced = reduceMotionRef.current

      if (reduced) {
        popProgress = 1
        currentRotY += (targetRotY - currentRotY) * 0.14
        rootPivot.rotation.y = currentRotY
        rootPivot.rotation.x = 0.04
        rootPivot.position.y = 0
        rootPivot.scale.set(1, 1, 1)
        flameGlowLight.intensity = 2.0
        flameGroup.rotation.y = 0
        spriteMat.opacity = 0.72
      } else {
        if (popProgress < 1) {
          popProgress = Math.min(1, popProgress + dt * 1.25)
        }
        const popEase = easeOutCubic(popProgress)

        if (!isDragging) targetRotY += 0.0052
        currentRotY += (targetRotY - currentRotY) * 0.08
        currentTiltX += (targetTiltX - currentTiltX) * 0.06

        rootPivot.rotation.y = currentRotY
        rootPivot.rotation.x = currentTiltX

        const hoverY = Math.sin(t * 1.6) * 0.055
        rootPivot.position.y = (1 - popEase) * -1.35 + hoverY
        const s = 0.8 + 0.2 * popEase
        rootPivot.scale.set(s, s, s)

        flameGlowLight.intensity = 1.9 + Math.sin(t * 4.4) * 0.42
        flameGroup.rotation.y = Math.sin(t * 1.5) * 0.14
        spriteMat.opacity = 0.64 + Math.sin(t * 3.8) * 0.16
      }

      renderer.render(scene, camera)
    }
    frameId = requestAnimationFrame(animate)

    const onResize = () => {
      if (!stage.clientWidth || !stage.clientHeight) return
      camera.aspect = stage.clientWidth / stage.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(stage.clientWidth, stage.clientHeight)
      fitMonasToCamera()
    }
    window.addEventListener('resize', onResize)
    const resizeObserver = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null
    resizeObserver?.observe(stage)

    return () => {
      cancelAnimationFrame(frameId)
      window.removeEventListener('resize', onResize)
      resizeObserver?.disconnect()
      dragZone.removeEventListener('pointerdown', onPointerDown)
      dragZone.removeEventListener('pointermove', onPointerMove)
      dragZone.removeEventListener('pointerup', onPointerUp)
      dragZone.removeEventListener('pointercancel', onPointerUp)
      if (heroEl) {
        heroEl.removeEventListener('pointermove', onHeroPointerMove)
      }
      geometries.forEach((g) => g.dispose())
      ;[marbleMat, warmStoneMat, trimDarkMat, bronzeMat, glassMat, goldFlameMat, shadowMat, spriteMat].forEach((m) =>
        m.dispose(),
      )
      marbleTex.dispose()
      glowTex.dispose()
      renderer.dispose()
    }
  }, [heroRef, webglFallback])

  return (
    <div className="hero-monas-slot" data-ai-asset="monas-pure-code-3d">
      <div className="monas-3d-stage" id="monasStage" ref={stageRef}>
        <div className="monas-back-glow" aria-hidden="true" />
        {webglFallback ? (
          <svg
            aria-hidden="true"
            viewBox="0 0 180 420"
            className="relative z-10 h-[86%] w-auto drop-shadow-2xl"
          >
            <rect x="30" y="388" width="120" height="16" rx="4" fill="#4E351E" />
            <rect x="44" y="370" width="92" height="18" rx="3" fill="#E3DEC5" />
            <polygon points="56,315 124,315 138,290 42,290" fill="#F7F6E3" />
            <rect x="40" y="282" width="100" height="10" rx="2" fill="#6C5234" />
            <polygon points="75,90 105,90 112,282 68,282" fill="#FAF9EC" />
            <rect x="66" y="76" width="48" height="14" rx="2" fill="#E3DEC5" />
            <path d="M90 16 C100 38 104 54 90 74 C76 54 80 38 90 16 Z" fill="#F7C948" />
          </svg>
        ) : (
          <canvas id="monas3dCanvas" ref={canvasRef} aria-hidden="true" />
        )}
        <div
          className="monas-drag-zone"
          id="monasDragZone"
          ref={dragZoneRef}
          aria-hidden="true"
          title="Geser untuk memutar Monas 3D"
        />
      </div>
    </div>
  )
}
