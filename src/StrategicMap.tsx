import { type CSSProperties, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  HEX_HEIGHT, HEX_WIDTH, MAP_HEIGHT, MAP_WIDTH, SOURCE_MAP_HEIGHT, SOURCE_MAP_WIDTH,
  connections, countries, modes, pathAliases, projectCountry, routeColors, strategyOptions, themeTokens, troopOptions,
  type HexPosition, type Mode, type MarkerType, type Strategy, type ThemeName, type Troop,
} from './strategicMapData'
import worldMapUrl from './assets/world-map.svg'
import './StrategicMap.css'

type TopTab = 'global' | 'intel' | 'orders'

type PlannerMarker = {
  name: string
  type: MarkerType
  x: number
  y: number
  manualPosition: boolean
  strategy: Strategy
  troops: Troop | 'Unassigned'
  units: Record<Troop, number>
  notes: string
}

type World = { x: number; y: number; scale: number }

const THEME_KEY = 'map-theme'
const themeNames = Object.keys(themeTokens) as ThemeName[]

function readTheme(): ThemeName {
  try {
    const stored = localStorage.getItem(THEME_KEY)
    return themeNames.includes(stored as ThemeName) ? (stored as ThemeName) : 'orange'
  } catch {
    return 'orange'
  }
}

function defaultStrategy(type: MarkerType): Strategy {
  if (type === 'defend') return 'Hold Position'
  if (type === 'support') return 'Support'
  if (type === 'friendly') return 'Defend'
  return 'Assault'
}

function createMarker(name: string, type: MarkerType, x: number, y: number): PlannerMarker {
  return {
    name, type, x, y, manualPosition: false,
    strategy: defaultStrategy(type),
    troops: type === 'enemy' ? 'Armored' : type === 'friendly' ? 'Infantry' : 'Mechanized',
    units: {
      Infantry: type === 'friendly' ? 2000 : 0,
      Armored: type === 'enemy' ? 40 : type === 'attack' ? 20 : 0,
      Mechanized: type === 'friendly' || type === 'enemy' ? 0 : 30,
      Artillery: 0,
      'Special Forces': 0,
      'Air Wing': 0,
      'Naval Task Force': 0,
    },
    notes: '',
  }
}

function formatUnits(marker: PlannerMarker) {
  return troopOptions
    .filter((troop) => marker.units[troop] > 0)
    .map((troop) => `${marker.units[troop]} ${troop}`)
    .join(' + ') || 'No troops assigned'
}

function typeTone(type: MarkerType) {
  if (type === 'attack' || type === 'enemy') return 'red'
  if (type === 'defend' || type === 'friendly') return 'blue'
  return 'gold'
}

function typeColor(type: MarkerType) {
  if (type === 'attack' || type === 'enemy') return 'var(--red-soft)'
  if (type === 'defend' || type === 'friendly') return 'var(--blue-soft)'
  if (type === 'support') return 'var(--green-soft)'
  return 'var(--gold-soft)'
}

function OperationEditor({ marker, onSave }: { marker: PlannerMarker; onSave: (changes: Pick<PlannerMarker, 'strategy' | 'units' | 'notes'>) => void }) {
  const [strategy, setStrategy] = useState(marker.strategy)
  const [units, setUnits] = useState(marker.units)
  const [notes, setNotes] = useState(marker.notes)

  return (
    <>
      <div className="sm-editor-label"><span>Operation</span><strong>{marker.name}</strong></div>
      <label className="sm-editor-label" htmlFor="sm-operation-strategy">Strategy</label>
      <select id="sm-operation-strategy" value={strategy} onChange={(event) => setStrategy(event.target.value as Strategy)}>
        {strategyOptions.map((option) => <option key={option} value={option}>{option}</option>)}
      </select>
      <div className="sm-editor-label"><span>Force roster</span><strong>Units</strong></div>
      <div className="sm-unit-roster">
        {troopOptions.map((troop) => (
          <div className="sm-unit-row" key={troop}>
            <span>{troop}</span>
            <input
              type="number"
              min={0}
              step={1}
              inputMode="numeric"
              aria-label={`${troop} quantity`}
              value={units[troop]}
              onChange={(event) => setUnits((current) => ({ ...current, [troop]: Math.max(0, Number(event.target.value) || 0) }))}
            />
          </div>
        ))}
      </div>
      <label className="sm-editor-label" htmlFor="sm-operation-notes">Field notes</label>
      <textarea id="sm-operation-notes" value={notes} placeholder="Objectives, timing, supply concerns..." onChange={(event) => setNotes(event.target.value)} />
      <button className="sm-editor-save" type="button" onClick={() => onSave({ strategy, units, notes })}>Save Operation</button>
    </>
  )
}

export default function StrategicMap({ onClose }: { onClose: () => void }) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const frontlineRef = useRef<HTMLDivElement>(null)
  const markerMenuRef = useRef<HTMLDivElement>(null)
  const selectModeRef = useRef<HTMLButtonElement>(null)

  const [theme, setTheme] = useState<ThemeName>(readTheme)
  const [topTab, setTopTab] = useState<TopTab>('global')
  const [mode, setMode] = useState<Mode>('select')
  const [selectedCountry, setSelectedCountry] = useState('Canada')
  const [markers, setMarkers] = useState<PlannerMarker[]>([])
  const [selectedMarkerName, setSelectedMarkerName] = useState<string | null>(null)
  const [world, setWorld] = useState<World>({ x: 0, y: 0, scale: 1 })
  const [dragging, setDragging] = useState(false)
  const [alignedPositions, setAlignedPositions] = useState<Record<string, HexPosition>>({})

  const worldRef = useRef(world)
  useEffect(() => {
    worldRef.current = world
  }, [world])

  const positions = useMemo(() => {
    const result: Record<string, HexPosition> = {}
    for (const country of countries) result[country.name] = alignedPositions[country.name] ?? projectCountry(country.coordinates)
    return result
  }, [alignedPositions])

  const getHexCenter = useCallback((name: string) => {
    const position = positions[name]
    return position ? { x: position.left + HEX_WIDTH / 2, y: position.top + HEX_HEIGHT / 2 } : { x: 100, y: 100 }
  }, [positions])

  const resolveMarkerPoint = useCallback((marker: PlannerMarker) => (
    marker.manualPosition ? { x: marker.x, y: marker.y } : getHexCenter(marker.name)
  ), [getHexCenter])

  useEffect(() => {
    try {
      localStorage.setItem(THEME_KEY, theme)
    } catch {
      // Theme persistence is optional.
    }
  }, [theme])

  // Snap each country marker to the centre of its real country outline.
  useEffect(() => {
    const surface = surfaceRef.current
    if (!surface) return
    let cancelled = false
    let inlineMap: SVGSVGElement | null = null

    async function alignToCountryPaths() {
      try {
        const response = await fetch(worldMapUrl)
        if (!response.ok) return
        const source = new DOMParser().parseFromString(await response.text(), 'image/svg+xml').documentElement
        if (cancelled || !surface) return

        inlineMap = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
        inlineMap.setAttribute('viewBox', `0 0 ${SOURCE_MAP_WIDTH} ${SOURCE_MAP_HEIGHT}`)
        inlineMap.setAttribute('aria-hidden', 'true')
        inlineMap.style.cssText = `position:absolute; width:${MAP_WIDTH}px; height:${MAP_HEIGHT}px; visibility:hidden; pointer-events:none;`
        inlineMap.append(...Array.from(source.childNodes).map((node) => document.importNode(node, true)))
        surface.appendChild(inlineMap)

        const next: Record<string, HexPosition> = {}
        for (const [name, pathId] of Object.entries(pathAliases)) {
          const path = inlineMap.querySelector<SVGGraphicsElement>(`#${CSS.escape(pathId)}`)
          if (!path) continue
          const bounds = path.getBBox()
          next[name] = {
            left: ((bounds.x + bounds.width / 2) / SOURCE_MAP_WIDTH) * MAP_WIDTH - 27,
            top: ((bounds.y + bounds.height / 2) / SOURCE_MAP_HEIGHT) * MAP_HEIGHT - 23,
          }
        }
        if (!cancelled) setAlignedPositions(next)
      } catch (error) {
        console.warn('Country path alignment unavailable; using geographic fallback.', error)
      } finally {
        inlineMap?.remove()
      }
    }

    void alignToCountryPaths()
    return () => {
      cancelled = true
      inlineMap?.remove()
    }
  }, [])

  // React attaches wheel listeners as passive, so zooming needs a native non-passive one.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      const delta = event.deltaY < 0 ? 0.12 : -0.12
      setWorld((current) => ({ ...current, scale: Math.min(1.8, Math.max(0.7, current.scale + delta)) }))
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [])

  const selectedMarker = markers.find((marker) => marker.name === selectedMarkerName) ?? null
  const country = countries.find((item) => item.name === selectedCountry) ?? countries[0]

  const addMarker = (name: string, type: MarkerType) => {
    const center = getHexCenter(name)
    setMarkers((current) => {
      const existing = current.find((marker) => marker.name.toLowerCase() === name.toLowerCase())
      if (!existing) return [...current, createMarker(name, type, center.x, center.y)]
      return current.map((marker) => (marker === existing ? { ...marker, type, x: center.x, y: center.y } : marker))
    })
    setSelectedMarkerName(name)
  }

  const removeMarker = (name: string) => {
    const remaining = markers.filter((marker) => marker.name.toLowerCase() !== name.toLowerCase())
    setMarkers(remaining)
    if (selectedMarkerName === name) setSelectedMarkerName(remaining[0]?.name ?? null)
  }

  const clearMarkers = () => {
    setMarkers([])
    setSelectedMarkerName(null)
  }

  const selectCountry = (name: string) => {
    setSelectedCountry(name)
    if (mode !== 'select') addMarker(name, mode)
  }

  const startPan = (event: ReactPointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    if (target.closest('.sm-hex') || target.closest('.sm-marker')) return
    const startX = event.clientX
    const startY = event.clientY
    const { x: startWorldX, y: startWorldY } = worldRef.current

    const onMove = (moveEvent: PointerEvent) => {
      setWorld((current) => ({ ...current, x: startWorldX + (moveEvent.clientX - startX), y: startWorldY + (moveEvent.clientY - startY) }))
    }
    const onUp = () => {
      setDragging(false)
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    setDragging(true)
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
  }

  const startMarkerDrag = (event: ReactPointerEvent<HTMLDivElement>, marker: PlannerMarker) => {
    if (mode !== 'select') return
    if (countries.some((item) => item.name === marker.name)) setSelectedCountry(marker.name)

    const onMove = (moveEvent: PointerEvent) => {
      const surface = surfaceRef.current
      if (!surface) return
      const rect = surface.getBoundingClientRect()
      const scale = worldRef.current.scale || 1
      const x = Math.min(Math.max((moveEvent.clientX - rect.left) / scale, 0), surface.offsetWidth)
      const y = Math.min(Math.max((moveEvent.clientY - rect.top) / scale, 0), surface.offsetHeight)
      setMarkers((current) => current.map((item) => (
        item.name.toLowerCase() === marker.name.toLowerCase() ? { ...item, x, y, manualPosition: true } : item
      )))
    }
    const onUp = () => {
      window.removeEventListener('pointermove', onMove)
      window.removeEventListener('pointerup', onUp)
    }
    window.addEventListener('pointermove', onMove)
    window.addEventListener('pointerup', onUp)
    event.preventDefault()
  }

  const activateTab = (tab: TopTab) => {
    setTopTab(tab)
    if (tab === 'global') {
      viewportRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    } else if (tab === 'intel') {
      frontlineRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    } else {
      const menu = markerMenuRef.current
      if (menu) {
        menu.classList.remove('sm-orders-focus')
        void menu.offsetWidth
        menu.classList.add('sm-orders-focus')
        menu.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
      selectModeRef.current?.focus()
    }
  }

  const sortedMarkers = useMemo(() => markers.slice().sort((a, b) => a.name.localeCompare(b.name)), [markers])
  const [accent, accentSoft, accentRgb] = themeTokens[theme]
  const rootStyle = { '--accent': accent, '--accent-soft': accentSoft, '--accent-rgb': accentRgb } as CSSProperties
  const lastMarker = markers[markers.length - 1]

  const routes = markers.slice(0, -1).map((from, index) => {
    const to = markers[index + 1]
    const fromPoint = resolveMarkerPoint(from)
    const toPoint = resolveMarkerPoint(to)
    const controlX = (fromPoint.x + toPoint.x) / 2
    const controlY = Math.min(fromPoint.y, toPoint.y) - 36
    return { key: `${from.name}-${to.name}`, fromPoint, toPoint, controlX, controlY, stroke: routeColors[to.type] ?? '#95d6ff' }
  })

  return (
    <section className="sm-root" style={rootStyle} aria-label="Strategic map">
      <header className="sm-topbar">
        <div className="sm-brand">
          <span className="sm-brand-mark" />
          <span>Supremacy</span>
        </div>
        <div className="sm-controls">
          <button className="sm-chip" type="button" onClick={onClose}>← War room</button>
          <button className={topTab === 'global' ? 'sm-chip sm-active' : 'sm-chip'} type="button" onClick={() => activateTab('global')}>Global Conflict</button>
          <button className={topTab === 'intel' ? 'sm-chip sm-active' : 'sm-chip'} type="button" onClick={() => activateTab('intel')}>Intel</button>
          <button className={topTab === 'orders' ? 'sm-chip sm-active' : 'sm-chip'} type="button" onClick={() => activateTab('orders')}>Orders</button>
          <div className="sm-action-toolbar" aria-label="Operation planner tools">
            <div className="sm-theme-switcher" aria-label="Interface color">
              {themeNames.map((name) => (
                <button
                  key={name}
                  className={`sm-theme-btn sm-theme-${name}${theme === name ? ' sm-active' : ''}`}
                  type="button"
                  title={`${name[0].toUpperCase()}${name.slice(1)} theme`}
                  aria-label={`${name[0].toUpperCase()}${name.slice(1)} theme`}
                  aria-pressed={theme === name}
                  onClick={() => setTheme(name)}
                />
              ))}
            </div>
          </div>
        </div>
      </header>

      <div className="sm-layout">
        <main className="sm-map-panel">
          <div className="sm-map-grid" />
          <div className={dragging ? 'sm-map-viewport sm-dragging' : 'sm-map-viewport'} ref={viewportRef}>
            <div
              className="sm-map-surface"
              ref={surfaceRef}
              style={{ transform: `translate(calc(-50% + ${world.x}px), calc(-50% + ${world.y}px)) scale(${world.scale})` }}
              onPointerDown={startPan}
            >
              <img className="sm-reference-map" src={worldMapUrl} alt="Political world map with country borders" draggable={false} />
              <span className="sm-geo-label sm-arctic">Arctic Ocean</span>
              <span className="sm-geo-label sm-atlantic">Atlantic Ocean</span>
              <span className="sm-geo-label sm-pacific">Pacific Ocean</span>
              <span className="sm-geo-label sm-indian">Indian Ocean</span>

              <div className="sm-route-layer">
                {routes.length ? (
                  <svg viewBox={`0 0 ${MAP_WIDTH} ${MAP_HEIGHT}`}>
                    {routes.map(({ key, fromPoint, toPoint, controlX, controlY, stroke }) => (
                      <g key={key}>
                        <path
                          className="sm-route-line"
                          stroke={stroke}
                          d={`M ${fromPoint.x} ${fromPoint.y} Q ${controlX} ${controlY} ${toPoint.x} ${toPoint.y}`}
                        />
                        <polygon
                          className="sm-route-arrow"
                          points={`${toPoint.x},${toPoint.y} ${toPoint.x - 10},${toPoint.y - 5} ${toPoint.x - 7},${toPoint.y + 6}`}
                        />
                      </g>
                    ))}
                  </svg>
                ) : null}
              </div>

              <div className="sm-marker-layer">
                {markers.map((marker) => {
                  const point = resolveMarkerPoint(marker)
                  return (
                    <div
                      key={marker.name}
                      className={`sm-marker sm-${marker.type}`}
                      style={{ left: point.x, top: point.y }}
                      title={`${marker.type.toUpperCase()} on ${marker.name}`}
                      onPointerDown={(event) => startMarkerDrag(event, marker)}
                    />
                  )
                })}
              </div>

              <div className="sm-hud">
                <div className="sm-panel-badge">Control <strong>42%</strong> <span className="sm-value">+6%</span></div>
                <div className="sm-panel-badge">Threat <strong>High</strong></div>
              </div>
              <div className="sm-map-scale">500 km</div>
              <div className="sm-map-compass">N</div>

              {connections.map((line) => (
                <div
                  key={`${line.left}-${line.top}`}
                  className={`sm-connection sm-${line.tone}`}
                  style={{ left: line.left, top: line.top, width: line.width, transform: `rotate(${line.angle}deg)` }}
                />
              ))}

              {countries.map((item) => {
                const position = positions[item.name]
                return (
                  <div
                    key={item.name}
                    className={`sm-hex sm-${item.tone}${item.name === selectedCountry ? ' sm-selected' : ''}`}
                    style={{ left: position.left, top: position.top }}
                    role="button"
                    tabIndex={0}
                    aria-label={item.name}
                    onClick={(event) => { event.stopPropagation(); selectCountry(item.name) }}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter' || event.key === ' ') {
                        event.preventDefault()
                        selectCountry(item.name)
                      }
                    }}
                    onContextMenu={(event) => { event.preventDefault(); removeMarker(item.name) }}
                  >
                    <span className="sm-dot" />
                    <span className="sm-label">{item.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </main>

        <aside className="sm-sidebar">
          <div className="sm-section-title" ref={frontlineRef}>
            <span>Frontline</span>
            <span>Live</span>
          </div>

          <div className="sm-cards">
            <div className="sm-card">
              <div className="sm-card-head">
                <span>Sector</span>
                <span className={`sm-tag sm-${country.tagTone}`}>{country.tag}</span>
              </div>
              <div className="sm-region-name">{country.name}</div>
              <div className="sm-stats">
                <div className="sm-stat"><div className="sm-stat-label">Army</div><div className="sm-stat-value">{country.army}</div></div>
                <div className="sm-stat"><div className="sm-stat-label">Air</div><div className="sm-stat-value">{country.air}</div></div>
                <div className="sm-stat"><div className="sm-stat-label">Intel</div><div className="sm-stat-value">{country.intel}</div></div>
                <div className="sm-stat"><div className="sm-stat-label">Supply</div><div className="sm-stat-value">{country.supply}</div></div>
              </div>
            </div>

            <div className="sm-card">
              <div className="sm-card-head">
                <span>Command</span>
                <span className={`sm-tag sm-${country.tone === 'green' ? 'gold' : country.tone}`}>{country.command}</span>
              </div>
              <div className="sm-objective-row">
                <div>
                  <div className="sm-objective-label">Objective</div>
                  <div className="sm-objective-name">{country.objective}</div>
                </div>
                <div className="sm-objective-time">{country.time}</div>
              </div>
            </div>
          </div>

          <div className="sm-section-title" ref={markerMenuRef}>
            <span>Marker Menu</span>
            <span>Ground Plan</span>
          </div>

          <div className="sm-sidebar-toolbar" aria-label="Marker menu">
            {modes.map((item) => (
              <button
                key={item.mode}
                ref={item.mode === 'select' ? selectModeRef : undefined}
                className={mode === item.mode ? 'sm-mode-btn sm-active' : 'sm-mode-btn'}
                type="button"
                aria-pressed={mode === item.mode}
                onClick={() => setMode(item.mode)}
              >
                {item.label}
              </button>
            ))}
            <button className="sm-mode-btn sm-danger" type="button" onClick={clearMarkers}>Clear</button>
          </div>

          <div className="sm-route-mode">
            <span>Route type</span>
            <strong>Ground movement</strong>
          </div>

          <div className="sm-section-title">
            <span>Operation Plan</span>
            <span>{markers.length}</span>
          </div>

          <div className="sm-plan-list">
            {sortedMarkers.length === 0 ? <div className="sm-empty-plan">No operations placed</div> : null}
            {sortedMarkers.map((marker) => (
              <div
                key={marker.name}
                className={marker.name === selectedMarkerName ? 'sm-plan-item sm-selected' : 'sm-plan-item'}
                role="button"
                tabIndex={0}
                onClick={() => setSelectedMarkerName(marker.name)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' || event.key === ' ') {
                    event.preventDefault()
                    setSelectedMarkerName(marker.name)
                  }
                }}
              >
                <div className="sm-plan-meta">
                  <span className="sm-plan-bullet" style={{ background: typeColor(marker.type), color: typeColor(marker.type) }} />
                  <span className="sm-plan-text">{marker.name}</span>
                </div>
                <span className="sm-plan-type">{marker.strategy} / {formatUnits(marker)}</span>
              </div>
            ))}
          </div>

          <div className="sm-operation-editor">
            {selectedMarker ? (
              <OperationEditor
                key={selectedMarker.name}
                marker={selectedMarker}
                onSave={(changes) => setMarkers((current) => current.map((marker) => {
                  if (marker.name !== selectedMarker.name) return marker
                  const troops = troopOptions.find((troop) => changes.units[troop] > 0) ?? 'Unassigned'
                  return { ...marker, ...changes, troops }
                }))}
              />
            ) : (
              <div className="sm-editor-empty">Place or select an operation to edit its strategy, troops, and field notes.</div>
            )}
          </div>

          <div className="sm-card sm-mission-card">
            <div className="sm-card-head">
              <span>Mission</span>
              <span className={`sm-tag sm-${lastMarker ? typeTone(lastMarker.type) : 'gold'}`}>{lastMarker ? lastMarker.type.toUpperCase() : 'Ready'}</span>
            </div>
            <div className="sm-mission-name">
              {lastMarker ? `Operation: ${markers[0].name} → ${lastMarker.name}` : 'Operation: No route planned'}
            </div>
            <div className="sm-mission-summary">
              {lastMarker
                ? markers.map((marker) => `${marker.type.toUpperCase()} ${marker.name}`).join(' • ')
                : 'Select a region and place an operation marker to begin.'}
            </div>
          </div>
        </aside>
      </div>
    </section>
  )
}
