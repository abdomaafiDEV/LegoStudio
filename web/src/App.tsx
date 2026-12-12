import { useCallback, useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import {
  Box, ChevronDown, Copy, Download, FolderOpen, Grid3X3,
  MousePointer2, Play, Plus, Redo2, Search, Square, UserRound,
  Trash2, Undo2,
} from 'lucide-react'
import { Viewport } from './components/Viewport'
import { BRICK_LIBRARY, createMinifigureCharacter, createProject, validateProject, serializeProject, type BrickInstance, type LegoProject } from '@lego-studio/core'
import { createMinifigureWalkCycle, evaluateAnimation } from '@lego-studio/core/animation'
import './App.css'

const uid = () => crypto.randomUUID()

function App() {
  const [project, setProject] = useState<LegoProject>(() => {
    const saved = localStorage.getItem('lego-studio-autosave') ?? localStorage.getItem('lego-studio-recovery')
    if (!saved) return createProject()
    try {
      return validateProject(JSON.parse(saved))
    } catch {
      localStorage.removeItem('lego-studio-autosave')
      return createProject()
    }
  })
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [tool, setTool] = useState<'select' | 'place'>('place')
  const [paletteType, setPaletteType] = useState(0)
  const [history, setHistory] = useState<LegoProject[]>([])
  const [future, setFuture] = useState<LegoProject[]>([])
  const [frame, setFrame] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [inspectorTab, setInspectorTab] = useState<'object' | 'material' | 'light' | 'camera' | 'environment' | 'render'>('object')
  const [hierarchySearch, setHierarchySearch] = useState('')
  const [fps, setFps] = useState(project.animationSettings.fps)
  const [statusMessage, setStatusMessage] = useState('Ready')
  const fileRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    const timer = window.setTimeout(() => {
      const previous = localStorage.getItem('lego-studio-autosave')
      if (previous) localStorage.setItem('lego-studio-recovery', previous)
      localStorage.setItem('lego-studio-autosave', JSON.stringify(project))
    }, 300)
    return () => window.clearTimeout(timer)
  }, [project])

  useEffect(() => {
    if (!playing) return
    const timer = window.setInterval(() => setFrame((value) => (value + 1) % (project.animationSettings.durationFrames + 1)), 1000 / fps)
    return () => window.clearInterval(timer)
  }, [playing, fps, project.animationSettings.durationFrames])

  const commit = useCallback((next: LegoProject) => {
    setHistory((items) => [...items.slice(-39), project])
    setFuture([])
    setProject({ ...next, modifiedAt: new Date().toISOString() })
  }, [project])

  const undo = () => {
    const previous = history.at(-1)
    if (!previous) return
    setFuture((items) => [project, ...items])
    setHistory((items) => items.slice(0, -1))
    setProject(previous)
  }

  const redo = () => {
    const next = future[0]
    if (!next) return
    setHistory((items) => [...items, project])
    setFuture((items) => items.slice(1))
    setProject(next)
  }

  const placeBrick = useCallback((point: THREE.Vector3) => {
    const item = BRICK_LIBRARY[paletteType]
    const brick: BrickInstance = {
      id: uid(),
      type: item.type,
      name: item.name,
      position: [point.x, item.type === 'plate' ? 0.14 : item.type === 'tile' ? 0.12 : 0.36, point.z],
      rotation: [0, 0, 0],
      size: item.size,
      color: item.color,
    }
    commit({ ...project, bricks: [...project.bricks, brick] })
  }, [commit, paletteType, project])

  const addMinifigure = () => {
    const character = createMinifigureCharacter(uid(), `Minifigure ${project.characters.length + 1}`)
    const walkCycle = createMinifigureWalkCycle(character, fps, project.animationSettings.durationFrames)
    character.clipIds = [walkCycle.id]
    commit({
      ...project,
      characters: [...project.characters, character],
      animations: [...project.animations, walkCycle],
    })
    setStatusMessage(`${character.name} added with a looping walk cycle`)
  }

  const duplicateSelected = () => {
    const source = project.bricks.find((brick) => brick.id === selectedId)
    if (!source) return
    const copy = { ...source, id: uid(), name: `${source.name} Copy`, position: [source.position[0] + 1, source.position[1], source.position[2] + 1] as [number, number, number] }
    commit({ ...project, bricks: [...project.bricks, copy] })
  }

  const deleteSelected = () => {
    if (!selectedId) return
    commit({ ...project, bricks: project.bricks.filter((brick) => brick.id !== selectedId) })
    setSelectedId(null)
  }

  const saveProject = () => {
    const text = serializeProject(project)
    const tauri = (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__
    if (tauri) {
      void import('@tauri-apps/plugin-dialog').then(async ({ save }) => {
        const path = await save({
          defaultPath: `${project.name.replace(/[^a-z0-9]+/gi, '-').toLowerCase()}.lego`,
          filters: [{ name: 'LEGO Studio Project', extensions: ['lego'] }],
        })
        if (!path) return
        const { invoke } = await import('@tauri-apps/api/core')
        await invoke('write_project', { path, contents: text })
      }).catch((error) => window.alert(error instanceof Error ? error.message : 'Could not save project'))
      return
    }
    const blob = new Blob([text], { type: 'application/json' })
    const url = URL.createObjectURL(blob)
    const anchor = document.createElement('a')
    anchor.href = url
    anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') || 'untitled'}.lego`
    anchor.click()
    URL.revokeObjectURL(url)
  }

  const openProject = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    if (!file) return
    const reader = new FileReader()
    reader.onload = () => {
      try {
        const opened = validateProject(JSON.parse(String(reader.result)))
        commit(opened)
        setSelectedId(null)
      } catch (error) {
        window.alert(error instanceof Error ? error.message : 'Could not open project')
      }
    }
    reader.readAsText(file)
    event.target.value = ''
  }

  const openNativeProject = () => {
    const tauri = (window as Window & { __TAURI_INTERNALS__?: unknown }).__TAURI_INTERNALS__
    if (!tauri) {
      fileRef.current?.click()
      return
    }
    void import('@tauri-apps/plugin-dialog').then(async ({ open }) => {
      const path = await open({
        multiple: false,
        filters: [{ name: 'LEGO Studio Project', extensions: ['lego'] }],
      })
      if (!path || Array.isArray(path)) return
      const { invoke } = await import('@tauri-apps/api/core')
      const text = await invoke<string>('read_project', { path })
      const opened = validateProject(JSON.parse(text))
      commit(opened)
      setSelectedId(null)
    }).catch((error) => window.alert(error instanceof Error ? error.message : 'Could not open project'))
  }

  const selected = project.bricks.find((brick) => brick.id === selectedId)
  const evaluated = evaluateAnimation(project, frame)
  const addPositionKeyframe = () => {
    if (!selected) return
    const keyframe = { id: crypto.randomUUID(), frame, value: selected.position, interpolation: 'ease-in-out' as const }
    const existing = project.animations.find((clip) => clip.tracks.some((track) => track.targetId === selected.id && track.property === 'position'))
    if (existing) {
      commit({ ...project, animations: project.animations.map((clip) => clip.id === existing.id ? { ...clip, tracks: clip.tracks.map((track) => track.targetId === selected.id && track.property === 'position' ? { ...track, keyframes: [...track.keyframes.filter((item) => item.frame !== frame), keyframe] } : track) } : clip) })
    } else {
      commit({ ...project, animations: [...project.animations, { id: crypto.randomUUID(), name: `${selected.name} Animation`, fps, durationFrames: project.animationSettings.durationFrames, loop: false, keyframes: [], tracks: [{ id: crypto.randomUUID(), targetId: selected.id, targetType: 'object', property: 'position', enabled: true, keyframes: [keyframe] }] }] })
    }
  }

  useEffect(() => {
    const prevent = (event: DragEvent) => {
      event.preventDefault()
    }
    const onDrop = (event: DragEvent) => {
      event.preventDefault()
      const file = event.dataTransfer?.files[0]
      if (!file) return
      const reader = new FileReader()
      reader.onload = () => {
        try {
          const opened = validateProject(JSON.parse(String(reader.result)))
          commit(opened)
          setSelectedId(null)
        } catch (error) {
          window.alert(error instanceof Error ? error.message : 'Could not open dropped project')
        }
      }
      reader.readAsText(file)
    }
    window.addEventListener('dragover', prevent)
    window.addEventListener('drop', onDrop)
    return () => {
      window.removeEventListener('dragover', prevent)
      window.removeEventListener('drop', onDrop)
    }
  }, [commit])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'z') {
        event.preventDefault()
        if (event.shiftKey) redo()
        else undo()
      }
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'd') {
        event.preventDefault()
        duplicateSelected()
      }
      if (event.key === 'Delete' || event.key === 'Backspace') deleteSelected()
      if (event.key.toLowerCase() === 'v') setTool('select')
      if (event.key.toLowerCase() === 'b') setTool('place')
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  })

  return (
    <main className="studio">
      <header className="topbar">
        <div className="brand"><div className="brand-mark"><span /><span /><span /><span /></div><strong>LEGO</strong><span>STUDIO</span></div>
        <nav className="menus" aria-label="Application menu">
          {['File', 'Edit', 'View', 'Build', 'Animate', 'Render', 'Help'].map((menu) => (
            <button key={menu} onClick={() => {
              setStatusMessage(`${menu} workspace selected`)
              if (menu === 'Animate') setInspectorTab('object')
              if (menu === 'Render') setInspectorTab('render')
              if (menu === 'Build') setTool('place')
              if (menu === 'View') setTool('select')
            }}>{menu}</button>
          ))}
        </nav>
        <div className="top-actions">
          <span className="saved"><span />Saved locally</span>
          <button className="icon-button" aria-label="Open project" onClick={openNativeProject}><FolderOpen size={16} /></button>
          <button className="icon-button" aria-label="Save project" onClick={saveProject}><Download size={16} /></button>
        </div>
      </header>

      <aside className="left-panel">
        <div className="panel-tabs"><button className="active">Assets</button><button>Scene</button></div>
        <label className="search"><Search size={14} /><input placeholder="Search bricks" aria-label="Search bricks" value={hierarchySearch} onChange={(event) => setHierarchySearch(event.target.value)} /></label>
        <div className="section-heading"><span>BRICK LIBRARY</span><Plus size={14} /></div>
        <div className="brick-grid">
          {BRICK_LIBRARY.filter((brick) => brick.name.toLowerCase().includes(hierarchySearch.toLowerCase())).map((brick) => {
            const index = BRICK_LIBRARY.findIndex((item) => item.id === brick.id)
            return (
            <button
              className={`brick-card ${paletteType === index ? 'selected' : ''}`}
              key={brick.name}
              onClick={() => { setPaletteType(index); setTool('place') }}
              title={brick.name}
            >
              <span className="brick-preview" style={{ '--brick': brick.color } as React.CSSProperties}>
                {Array.from({ length: Math.min(brick.size[0] * brick.size[1], 8) }).map((_, stud) => <i key={stud} />)}
              </span>
              <span>{brick.name}</span>
            </button>
            )
          })}
        </div>
        <div className="section-heading hierarchy-heading">
          <span>SCENE</span>
          <button className="icon-button add-minifigure" aria-label="Add minifigure with walk cycle" title="Add minifigure with walk cycle" onClick={addMinifigure}><Plus size={14} /></button>
        </div>
        <div className="scene-tree">
          <button className="scene-row"><ChevronDown size={13} />Scene Collection</button>
          {project.characters.filter((character) => character.name.toLowerCase().includes(hierarchySearch.toLowerCase())).map((character) => (
            <div className="object-row" key={character.id} title="Looping walk cycle">
              <UserRound size={13} /><span>{character.name}</span><span className="hierarchy-state">Walk</span>
            </div>
          ))}
          {project.bricks.filter((brick) => brick.name.toLowerCase().includes(hierarchySearch.toLowerCase())).map((brick) => (
            <button
              className={`object-row ${selectedId === brick.id ? 'active' : ''}`}
              key={brick.id}
              onClick={() => { setSelectedId(brick.id); setTool('select') }}
            >
              <Box size={13} /><span>{brick.name}</span><span className="hierarchy-state">{brick.visible === false ? 'H' : brick.locked ? 'L' : ''}</span>
            </button>
          ))}
          {project.bricks.length === 0 && <p className="empty-row">No objects in scene</p>}
        </div>
      </aside>

      <section className="workspace">
        <div className="viewport-toolbar">
          <div className="tool-group">
            <button className={tool === 'select' ? 'active' : ''} onClick={() => setTool('select')} aria-label="Select tool"><MousePointer2 size={16} /></button>
            <button className={tool === 'place' ? 'active' : ''} onClick={() => setTool('place')} aria-label="Place brick tool"><Square size={16} /></button>
            <button aria-label="Grid snapping" className="active"><Grid3X3 size={16} /></button>
          </div>
          <div className="viewport-title"><span className="status-dot" />Perspective</div>
        </div>
        <Viewport bricks={project.bricks} characters={project.characters} selectedId={selectedId} onPlace={placeBrick} onSelect={setSelectedId} tool={tool} environment={project.environment} lights={project.lights} cameras={project.cameras} animatedValues={evaluated.values} />
      </section>

      <aside className="right-panel">
        <div className="panel-tabs inspector-tabs">
          {(['object', 'material', 'light', 'camera', 'environment', 'render'] as const).map((tab) => (
            <button key={tab} className={inspectorTab === tab ? 'active' : ''} onClick={() => setInspectorTab(tab)}>{tab === 'object' ? 'Object' : tab[0].toUpperCase() + tab.slice(1)}</button>
          ))}
        </div>
        {inspectorTab === 'object' && (selected ? (
          <div className="inspector">
            <div className="selected-name"><span className="object-icon"><Box size={15} /></span><input className="object-name-input" value={selected.name} aria-label="Object name" onChange={(event) => commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, name: event.target.value } : brick) })} /></div>
            <div className="control-row"><button onClick={() => commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, visible: brick.visible === false } : brick) })}>{selected.visible === false ? 'Show object' : 'Hide object'}</button><button onClick={() => commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, locked: !brick.locked } : brick) })}>{selected.locked ? 'Unlock object' : 'Lock object'}</button></div>
            <div className="section-heading"><span>TRANSFORM</span></div>
            {(['X', 'Y', 'Z'] as const).map((axis, index) => (
              <label className="property-row" key={axis}>
                <span className={`axis axis-${axis.toLowerCase()}`}>{axis}</span>
                <input
                  type="number"
                  value={selected.position[index]}
                  onChange={(event) => {
                    const position = [...selected.position] as [number, number, number]
                    position[index] = Number(event.target.value)
                    commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, position } : brick) })
                  }}
                />
              </label>
            ))}
            <div className="section-heading"><span>ROTATION</span></div>
            {(['X', 'Y', 'Z'] as const).map((axis, index) => (
              <label className="property-row" key={`rotation-${axis}`}>
                <span className={`axis axis-${axis.toLowerCase()}`}>{axis}</span>
                <input type="number" step="1" value={Math.round(selected.rotation[index] * 180 / Math.PI)} onChange={(event) => { const rotation = [...selected.rotation] as [number, number, number]; rotation[index] = Number(event.target.value) * Math.PI / 180; commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, rotation } : brick) }) }} />
              </label>
            ))}
            <div className="section-heading"><span>SCALE</span></div>
            {(['X', 'Y', 'Z'] as const).map((axis, index) => (
              <label className="property-row" key={`scale-${axis}`}>
                <span className={`axis axis-${axis.toLowerCase()}`}>{axis}</span>
                <input type="number" min="0.01" step="0.1" value={(selected.scale ?? [1, 1, 1])[index]} onChange={(event) => { const scale = [...(selected.scale ?? [1, 1, 1])] as [number, number, number]; scale[index] = Number(event.target.value); commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, scale } : brick) }) }} />
              </label>
            ))}
            <div className="section-heading"><span>MATERIAL</span></div>
            <label className="color-row"><span>Color</span><input type="color" value={selected.color} onChange={(event) => commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, color: event.target.value } : brick) })} /><b>{selected.color}</b></label>
            <label className="property-row"><span>Rough</span><input type="range" min="0" max="1" step="0.01" value={selected.material?.roughness ?? 0.32} onChange={(event) => commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, material: { roughness: Number(event.target.value), metalness: brick.material?.metalness ?? 0.04, opacity: brick.material?.opacity ?? 1, emissive: brick.material?.emissive ?? '#000000' } } : brick) })} /></label>
            <label className="property-row"><span>Metal</span><input type="range" min="0" max="1" step="0.01" value={selected.material?.metalness ?? 0.04} onChange={(event) => commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, material: { roughness: brick.material?.roughness ?? 0.32, metalness: Number(event.target.value), opacity: brick.material?.opacity ?? 1, emissive: brick.material?.emissive ?? '#000000' } } : brick) })} /></label>
          </div>
        ) : (
          <div className="inspector empty-inspector"><Box size={24} /><p>Select an object to edit</p></div>
        ))}
        {inspectorTab === 'material' && (
          <div className="inspector preset-panel">
            <div className="section-heading"><span>MATERIAL LIBRARY</span></div>
            {project.materials.map((material) => (
              <button key={material.id} className="preset-row" onClick={() => {
                if (!selected) return
                commit({ ...project, bricks: project.bricks.map((brick) => brick.id === selected.id ? { ...brick, color: material.baseColor, materialId: material.id, material: { roughness: material.roughness, metalness: material.metalness, opacity: material.opacity, emissive: material.emissive } } : brick) })
              }}>
                <span className="preset-swatch" style={{ background: material.baseColor }} />
                <span><strong>{material.name}</strong><small>{material.preset}</small></span>
              </button>
            ))}
          </div>
        )}
        {inspectorTab === 'light' && (
          <div className="inspector preset-panel">
            <div className="section-heading"><span>LIGHTING</span></div>
            {project.lights.map((light) => (
              <div className="control-card" key={light.id}>
                <div className="control-title"><strong>{light.name}</strong><button className={light.visible ? 'toggle-on' : ''} onClick={() => commit({ ...project, lights: project.lights.map((item) => item.id === light.id ? { ...item, visible: !item.visible } : item) })}>{light.visible ? 'Visible' : 'Hidden'}</button></div>
                <label>Intensity<input type="range" min="0" max="5" step="0.1" value={light.intensity} onChange={(event) => commit({ ...project, lights: project.lights.map((item) => item.id === light.id ? { ...item, intensity: Number(event.target.value) } : item) })} /></label>
                <label>Color<input type="color" value={light.color} onChange={(event) => commit({ ...project, lights: project.lights.map((item) => item.id === light.id ? { ...item, color: event.target.value } : item) })} /></label>
                <label>Shadow<input type="checkbox" checked={light.castShadow} onChange={(event) => commit({ ...project, lights: project.lights.map((item) => item.id === light.id ? { ...item, castShadow: event.target.checked } : item) })} /></label>
              </div>
            ))}
          </div>
        )}
        {inspectorTab === 'camera' && (
          <div className="inspector preset-panel">
            <div className="section-heading"><span>CAMERAS</span></div>
            {project.cameras.map((camera) => (
              <div className="control-card" key={camera.id}>
                <div className="control-title"><strong>{camera.name}</strong><button className={camera.active ? 'toggle-on' : ''} onClick={() => commit({ ...project, cameras: project.cameras.map((item) => ({ ...item, active: item.id === camera.id })) })}>{camera.active ? 'Active' : 'Activate'}</button></div>
                {(['position', 'target'] as const).map((field) => (
                  <div className="camera-vector" key={field}>{field}: {camera[field].map((value, index) => <input key={index} type="number" step="0.1" value={value} onChange={(event) => { const vector = [...camera[field]] as [number, number, number]; vector[index] = Number(event.target.value); commit({ ...project, cameras: project.cameras.map((item) => item.id === camera.id ? { ...item, [field]: vector } : item) }) }} />)}</div>
                ))}
                <label>FOV<input type="range" min="10" max="120" value={camera.fov} onChange={(event) => commit({ ...project, cameras: project.cameras.map((item) => item.id === camera.id ? { ...item, fov: Number(event.target.value) } : item) })} /></label>
              </div>
            ))}
          </div>
        )}
        {inspectorTab === 'environment' && (
          <div className="inspector preset-panel">
            <div className="section-heading"><span>ENVIRONMENT</span></div>
            <label className="control-row"><span>Background</span><input type="color" value={project.environment.background} onChange={(event) => commit({ ...project, environment: { ...project.environment, background: event.target.value, fog: { ...project.environment.fog, color: event.target.value } } })} /></label>
            <label className="control-row"><span>Ground</span><input type="color" value={project.environment.ground.color} onChange={(event) => commit({ ...project, environment: { ...project.environment, ground: { ...project.environment.ground, color: event.target.value } } })} /></label>
            <label className="control-row"><span>Grid</span><input type="checkbox" checked={project.environment.ground.grid} onChange={(event) => commit({ ...project, environment: { ...project.environment, ground: { ...project.environment.ground, grid: event.target.checked } } })} /></label>
            <label className="control-row"><span>Fog</span><input type="checkbox" checked={project.environment.fog.enabled} onChange={(event) => commit({ ...project, environment: { ...project.environment, fog: { ...project.environment.fog, enabled: event.target.checked } } })} /></label>
          </div>
        )}
        {inspectorTab === 'render' && (
          <div className="inspector preset-panel">
            <div className="section-heading"><span>RENDER QUEUE</span></div>
            <label className="control-row"><span>Preset</span><select value={project.renderSettings.preset} onChange={(event) => { const preset = event.target.value as LegoProject['renderSettings']['preset']; const sizes: Record<string, [number, number]> = { '720p':[1280,720], '1080p':[1920,1080], '1440p':[2560,1440], '4k':[3840,2160], short:[1080,1920], square:[1080,1080] }; const [width,height] = sizes[preset]; commit({ ...project, renderSettings: { ...project.renderSettings, preset, width, height, aspectRatio: preset === 'short' ? '9:16' : preset === 'square' ? '1:1' : '16:9' } }) }}>{['720p','1080p','1440p','4k','short','square'].map((preset) => <option key={preset}>{preset}</option>)}</select></label>
            <label className="control-row"><span>FPS</span><input type="number" min="1" max="60" value={project.renderSettings.fps} onChange={(event) => commit({ ...project, renderSettings: { ...project.renderSettings, fps: Math.max(1, Number(event.target.value)) } })} /></label>
            <label className="control-row"><span>Start</span><input type="number" min="0" value={project.renderSettings.startFrame} onChange={(event) => commit({ ...project, renderSettings: { ...project.renderSettings, startFrame: Math.max(0, Number(event.target.value)) } })} /></label>
            <label className="control-row"><span>End</span><input type="number" min="1" value={project.renderSettings.endFrame} onChange={(event) => commit({ ...project, renderSettings: { ...project.renderSettings, endFrame: Math.max(1, Number(event.target.value)) } })} /></label>
            <label className="control-row"><span>Shadows</span><input type="checkbox" checked={project.renderSettings.shadows} onChange={(event) => commit({ ...project, renderSettings: { ...project.renderSettings, shadows: event.target.checked } })} /></label>
            <label className="control-row"><span>Motion blur</span><input type="checkbox" checked={project.renderSettings.motionBlur} onChange={(event) => commit({ ...project, renderSettings: { ...project.renderSettings, motionBlur: event.target.checked } })} /></label>
            <label className="control-row"><span>Depth of field</span><input type="checkbox" checked={project.renderSettings.depthOfField} onChange={(event) => commit({ ...project, renderSettings: { ...project.renderSettings, depthOfField: event.target.checked } })} /></label>
            <div className="control-card"><strong>CLI export</strong><p>FFmpeg MP4 is available via:</p><code>lego-studio video scene.lego --output=scene.mp4</code></div>
          </div>
        )}
        <div className="inspector-actions">
          <button onClick={duplicateSelected} disabled={!selected}><Copy size={14} />Duplicate</button>
          <button onClick={deleteSelected} disabled={!selected}><Trash2 size={14} />Delete</button>
        </div>
      </aside>

      <section className="timeline">
        <div className="timeline-header">
          <div className="transport">
            <button onClick={undo} disabled={!history.length} aria-label="Undo"><Undo2 size={15} /></button>
            <button onClick={redo} disabled={!future.length} aria-label="Redo"><Redo2 size={15} /></button>
            <button className="play" onClick={() => setPlaying((value) => !value)} aria-label={playing ? 'Pause' : 'Play'}><Play size={14} fill="currentColor" /></button>
            <strong>{String(Math.floor(frame / 24)).padStart(2, '0')}:{String(frame % 24).padStart(2, '0')}</strong>
            <button className="keyframe-button" onClick={addPositionKeyframe} disabled={!selected} title="Add position keyframe">◆</button>
            <label className="fps-control">FPS<input type="number" min="1" max="60" value={fps} onChange={(event) => { const next = Math.max(1, Number(event.target.value)); setFps(next); commit({ ...project, animationSettings: { ...project.animationSettings, fps: next } }) }} /></label>
          </div>
          <span>{statusMessage} · Timeline <ChevronDown size={12} /></span>
        </div>
        <div className="timeline-body">
          <div className="tracks-label"><span>Camera</span><span>Scene Objects</span></div>
          <div className="ruler">
            {Array.from({ length: 13 }).map((_, index) => <span key={index}>{index * 10}</span>)}
            <div className="playhead" style={{ left: `${(frame / 120) * 100}%` }} />
          </div>
        </div>
      </section>
      <input ref={fileRef} type="file" accept=".lego,.json" hidden onChange={openProject} />
    </main>
  )
}

export default App
