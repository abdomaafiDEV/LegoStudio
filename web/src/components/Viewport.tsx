import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js'
import type { BrickInstance, CharacterAsset } from '@lego-studio/core'
import type { EnvironmentSettings, SceneLight, SceneCamera } from '@lego-studio/core'

interface ViewportProps {
  bricks: BrickInstance[]
  characters: CharacterAsset[]
  selectedId: string | null
  onPlace: (point: THREE.Vector3) => void
  onSelect: (id: string | null) => void
  tool: 'select' | 'place'
  environment?: EnvironmentSettings
  lights?: SceneLight[]
  cameras?: SceneCamera[]
  animatedValues?: Record<string, Record<string, number | boolean | string | THREE.Vector3Tuple>>
}

export function Viewport({ bricks, characters, selectedId, onPlace, onSelect, tool, environment, lights = [], cameras = [], animatedValues = {} }: ViewportProps) {
  const hostRef = useRef<HTMLDivElement>(null)
  const sceneRef = useRef<THREE.Scene | null>(null)
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null)
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null)
  const brickObjects = useRef(new Map<string, THREE.Mesh>())
  const characterBones = useRef(new Map<string, THREE.Group>())
  const characterRoots = useRef(new Map<string, THREE.Group>())

  useEffect(() => {
    if (!hostRef.current) return
    const host = hostRef.current
    const scene = new THREE.Scene()
    scene.background = new THREE.Color('#17191d')
    scene.fog = new THREE.Fog('#17191d', 28, 52)
    sceneRef.current = scene

    const camera = new THREE.PerspectiveCamera(42, host.clientWidth / host.clientHeight, 0.1, 100)
    camera.position.set(11, 9, 14)
    cameraRef.current = camera

    const renderer = new THREE.WebGLRenderer({ antialias: true })
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
    renderer.setSize(host.clientWidth, host.clientHeight)
    renderer.shadowMap.enabled = true
    renderer.shadowMap.type = THREE.PCFSoftShadowMap
    host.appendChild(renderer.domElement)
    rendererRef.current = renderer

    const controls = new OrbitControls(camera, renderer.domElement)
    controls.enableDamping = true
    controls.dampingFactor = 0.06
    controls.minDistance = 4
    controls.maxDistance = 35
    controls.target.set(0, 1.5, 0)

    scene.add(new THREE.HemisphereLight('#ffffff', '#4b5563', 2.2))
    const key = new THREE.DirectionalLight('#fff4df', 3)
    key.position.set(8, 15, 10)
    key.castShadow = true
    key.shadow.mapSize.set(2048, 2048)
    scene.add(key)

    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(32, 32),
      new THREE.MeshStandardMaterial({ color: '#24282e', roughness: 0.88 }),
    )
    floor.rotation.x = -Math.PI / 2
    floor.receiveShadow = true
    floor.name = 'ground'
    scene.add(floor)

    const grid = new THREE.GridHelper(32, 32, '#4a5058', '#30343a')
    grid.position.y = 0.006
    scene.add(grid)

    const raycaster = new THREE.Raycaster()
    const pointer = new THREE.Vector2()
    const onPointerDown = (event: PointerEvent) => {
      const rect = renderer.domElement.getBoundingClientRect()
      pointer.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
      pointer.y = -((event.clientY - rect.top) / rect.height) * 2 + 1
      raycaster.setFromCamera(pointer, camera)
      const targets: THREE.Object3D[] = [...brickObjects.current.values()]
      const ground = scene.getObjectByName('ground')
      if (ground) targets.push(ground)
      const hit = raycaster.intersectObjects(targets, true)[0]
      if (!hit) return

      const brickMesh = hit.object.userData.brickId
        ? hit.object
        : hit.object.parent?.userData.brickId
          ? hit.object.parent
          : null
      if (brickMesh?.userData.brickId) {
        if (tool === 'select') onSelect(brickMesh.userData.brickId)
        return
      }
      if (tool === 'place' && hit.object.name === 'ground') {
        const point = hit.point
        onPlace(new THREE.Vector3(Math.round(point.x), 0, Math.round(point.z)))
        onSelect(null)
      }
    }
    renderer.domElement.addEventListener('pointerdown', onPointerDown)

    const resize = () => {
      if (!host.clientWidth || !host.clientHeight) return
      camera.aspect = host.clientWidth / host.clientHeight
      camera.updateProjectionMatrix()
      renderer.setSize(host.clientWidth, host.clientHeight)
    }
    const observer = new ResizeObserver(resize)
    observer.observe(host)

    let frame = 0
    const animate = () => {
      frame = requestAnimationFrame(animate)
      controls.update()
      renderer.render(scene, camera)
    }
    animate()

    return () => {
      cancelAnimationFrame(frame)
      observer.disconnect()
      renderer.domElement.removeEventListener('pointerdown', onPointerDown)
      controls.dispose()
      renderer.dispose()
      host.removeChild(renderer.domElement)
    }
  }, [onPlace, onSelect, tool])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    if (environment) {
      scene.background = new THREE.Color(environment.background)
      if (environment.fog.enabled) scene.fog = new THREE.Fog(environment.fog.color, environment.fog.near, environment.fog.far)
      else scene.fog = null
      const floor = scene.getObjectByName('ground') as THREE.Mesh | undefined
      if (floor) {
        floor.scale.set(environment.ground.size / 32, environment.ground.size / 32, environment.ground.size / 32)
        const floorMaterial = floor.material as THREE.MeshStandardMaterial
        floorMaterial.color.set(environment.ground.color)
        floorMaterial.roughness = environment.ground.roughness
      }
      const grid = scene.children.find((child) => child instanceof THREE.GridHelper)
      if (grid) grid.visible = environment.ground.grid
    }

    for (const child of [...scene.children]) {
      if (child.userData.sceneLight) scene.remove(child)
    }
    lights.forEach((light) => {
      if (!light.visible) return
      let threeLight: THREE.Light
      if (light.type === 'point') threeLight = new THREE.PointLight(light.color, light.intensity, light.range)
      else if (light.type === 'spot') {
        const spot = new THREE.SpotLight(light.color, light.intensity, light.range, THREE.MathUtils.degToRad(light.angle), 0.35)
        threeLight = spot
      } else if (light.type === 'hemisphere') threeLight = new THREE.HemisphereLight(light.color, '#30343a', light.intensity)
      else if (light.type === 'ambient') threeLight = new THREE.AmbientLight(light.color, light.intensity)
      else {
        const directional = new THREE.DirectionalLight(light.color, light.intensity)
        directional.castShadow = light.castShadow
        threeLight = directional
      }
      threeLight.position.set(...light.position)
      threeLight.userData.sceneLight = true
      if (threeLight instanceof THREE.DirectionalLight || threeLight instanceof THREE.SpotLight) {
        threeLight.target.position.set(0, 0, 0)
        scene.add(threeLight.target)
      }
      scene.add(threeLight)
    })

    const camera = cameraRef.current
    const activeCamera = cameras.find((item) => item.active)
    if (camera && activeCamera) {
      camera.position.set(...activeCamera.position)
      camera.lookAt(...activeCamera.target)
      if (activeCamera.type === 'perspective') {
        camera.fov = activeCamera.fov
        camera.near = activeCamera.near
        camera.far = activeCamera.far
        camera.updateProjectionMatrix()
      }
    }
  }, [environment, lights, cameras])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    for (const mesh of brickObjects.current.values()) scene.remove(mesh)
    brickObjects.current.clear()

    bricks.forEach((brick) => {
      if (brick.visible === false) return
      const brickAnimation = animatedValues[brick.id]
      if (brickAnimation?.visibility === false) return
      const group = new THREE.Group()
      group.userData.brickId = brick.id
      const height = brick.type === 'plate' ? 0.28 : brick.type === 'tile' ? 0.24 : 0.72
      const geometry = new THREE.BoxGeometry(brick.size[0] * 0.94, height, brick.size[1] * 0.94)
      const material = new THREE.MeshStandardMaterial({
        color: brick.color,
        roughness: brick.material?.roughness ?? 0.32,
        metalness: brick.material?.metalness ?? 0.04,
        emissive: brick.id === selectedId ? '#17233a' : '#000000',
      })
      const body = new THREE.Mesh(geometry, material)
      body.castShadow = true
      body.receiveShadow = true
      body.userData.brickId = brick.id
      group.add(body)

      if (brick.type !== 'tile') {
        const studGeometry = new THREE.CylinderGeometry(0.19, 0.19, 0.12, 24)
        for (let x = 0; x < brick.size[0]; x++) {
          for (let z = 0; z < brick.size[1]; z++) {
            const stud = new THREE.Mesh(
              studGeometry,
              new THREE.MeshStandardMaterial({ color: brick.studColor || brick.color, roughness: 0.28 }),
            )
            stud.position.set(
              (x - (brick.size[0] - 1) / 2),
              height / 2 + 0.06,
              (z - (brick.size[1] - 1) / 2),
            )
            stud.castShadow = true
            stud.userData.brickId = brick.id
            group.add(stud)
          }
        }
      }

      const animated = animatedValues[brick.id]
      group.position.set(...(Array.isArray(animated?.position) ? animated.position as [number, number, number] : brick.position))
      group.rotation.set(...(Array.isArray(animated?.rotation) ? animated.rotation as [number, number, number] : brick.rotation))
      const scale = Array.isArray(animated?.scale) ? animated.scale as [number, number, number] : (brick.scale ?? [1, 1, 1])
      group.scale.set(...scale)
      scene.add(group)
      brickObjects.current.set(brick.id, group as unknown as THREE.Mesh)
    })
  }, [bricks, selectedId, animatedValues])

  useEffect(() => {
    const scene = sceneRef.current
    if (!scene) return
    const bones = characterBones.current
    const roots = characterRoots.current
    characters.forEach((character, characterIndex) => {
      const root = new THREE.Group()
      root.position.x = 3 + characterIndex * 1.6
      root.userData.characterId = character.id
      scene.add(root)
      roots.set(character.id, root)

      character.rig.bones.forEach((bone) => {
        const joint = new THREE.Group()
        const parentBone = character.rig.bones.find((candidate) => candidate.id === bone.parentId)
        joint.position.set(
          bone.position[0] - (parentBone?.position[0] ?? 0),
          bone.position[1] - (parentBone?.position[1] ?? 0),
          bone.position[2] - (parentBone?.position[2] ?? 0),
        )
        joint.rotation.set(...bone.rotation)
        joint.userData.characterBoneId = bone.id
        const parent = bone.parentId ? bones.get(bone.parentId) : undefined
        const parentGroup = parent ?? root
        parentGroup.add(joint)
        bones.set(bone.id, joint)

        const addPart = (geometry: THREE.BufferGeometry, color: string, position: [number, number, number]) => {
          const part = new THREE.Mesh(geometry, new THREE.MeshStandardMaterial({ color, roughness: 0.42 }))
          part.position.set(...position)
          part.castShadow = true
          part.receiveShadow = true
          joint.add(part)
        }

        if (bone.name === 'Head') {
          addPart(new THREE.CylinderGeometry(0.36, 0.36, 0.55, 24), '#f5c542', [0, -0.2, 0])
          addPart(new THREE.CylinderGeometry(0.13, 0.13, 0.1, 20), '#f5c542', [0, 0.125, 0])
          addPart(new THREE.SphereGeometry(0.035, 10, 8), '#202329', [-0.11, -0.16, 0.33])
          addPart(new THREE.SphereGeometry(0.035, 10, 8), '#202329', [0.11, -0.16, 0.33])
        } else if (bone.name === 'Torso') {
          addPart(new THREE.BoxGeometry(0.72, 0.75, 0.42), '#1976d2', [0, 0.05, 0])
        } else if (bone.name === 'Pelvis') {
          addPart(new THREE.BoxGeometry(0.55, 0.25, 0.4), '#1565c0', [0, 0.05, 0])
        } else if (bone.name.endsWith('Arm')) {
          addPart(new THREE.CylinderGeometry(0.15, 0.15, 0.62, 16), '#1976d2', [0, -0.3, 0])
        } else if (bone.name.endsWith('Hand')) {
          addPart(new THREE.SphereGeometry(0.16, 16, 12), '#f5c542', [0, 0, 0])
        } else if (bone.name.endsWith('Leg')) {
          addPart(new THREE.BoxGeometry(0.24, 0.55, 0.4), '#1565c0', [0, -0.25, 0])
          addPart(new THREE.BoxGeometry(0.28, 0.16, 0.48), '#263238', [0, -0.55, 0.04])
        }
      })
    })
    return () => {
      for (const root of roots.values()) {
        scene.remove(root)
        root.traverse((object) => {
          if (!(object instanceof THREE.Mesh)) return
          object.geometry.dispose()
          const materials = Array.isArray(object.material) ? object.material : [object.material]
          materials.forEach((material) => material.dispose())
        })
      }
      bones.clear()
      roots.clear()
    }
  }, [characters])

  useEffect(() => {
    characters.forEach((character) => {
      character.rig.bones.forEach((bone) => {
        const joint = characterBones.current.get(bone.id)
        if (!joint) return
        const animatedRotation = animatedValues[bone.id]?.rotation
        const rotation = Array.isArray(animatedRotation)
          ? animatedRotation as [number, number, number]
          : bone.rotation
        joint.rotation.set(...rotation)
      })
    })
  }, [animatedValues, characters])

  return <div className="viewport" ref={hostRef} aria-label="3D LEGO viewport" />
}
