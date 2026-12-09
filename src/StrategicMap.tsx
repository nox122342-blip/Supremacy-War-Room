import { type CSSProperties, type PointerEvent as ReactPointerEvent, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  HEX_HEIGHT, HEX_WIDTH, MAP_HEIGHT, MAP_WIDTH,
  countries, modes, projectCountry, routeColors, strategyOptions, themeTokens, troopOptions,
  type Mode, type MarkerType, type Strategy, type ThemeName, type Troop,
} from './strategicMapData'
import worldMapUrl from './assets/world-map.svg'
import provinceMapUrl from './assets/province-map.svg'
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

export type StrategicPlan = {
  version: 1
  markers: PlannerMarker[]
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
              max={10000000}
              step={1}
              inputMode="numeric"
              aria-label={`${troop} quantity`}
              value={units[troop]}
              onChange={(event) => setUnits((current) => ({ ...current, [troop]: Math.min(10000000, Math.max(0, Math.floor(Number(event.target.value) || 0))) }))}
            />
          </div>
        ))}
      </div>
      <label className="sm-editor-label" htmlFor="sm-operation-notes">Field notes</label>
      <textarea id="sm-operation-notes" maxLength={500} value={notes} placeholder="Objectives, timing, supply concerns..." onChange={(event) => setNotes(event.target.value)} />
      <button className="sm-editor-save" type="button" onClick={() => onSave({ strategy, units, notes })}>Save Operation</button>
    </>
  )
}

export default function StrategicMap({
  onClose,
  onPublishPlan,
  onSharePlan,
  onPlanChange,
  initialPlan,
}: {
  onClose: () => void
  onPublishPlan: (plan: StrategicPlan) => void
  onSharePlan: (plan: StrategicPlan) => void
  onPlanChange: (plan: StrategicPlan) => void
  initialPlan?: StrategicPlan | null
}) {
  const viewportRef = useRef<HTMLDivElement>(null)
  const surfaceRef = useRef<HTMLDivElement>(null)
  const sidebarRef = useRef<HTMLElement>(null)

  const [theme, setTheme] = useState<ThemeName>(readTheme)
  const [topTab, setTopTab] = useState<TopTab>('global')
  const [mode, setMode] = useState<Mode>('select')
  const [selectedCountry, setSelectedCountry] = useState('Canada')
  const [markers, setMarkers] = useState<PlannerMarker[]>(() => initialPlan?.markers.map((marker) => ({ ...marker, units: { ...marker.units } })) ?? [])
  const [selectedMarkerName, setSelectedMarkerName] = useState<string | null>(() => initialPlan?.markers[0]?.name ?? null)
  const [world, setWorld] = useState<World>({ x: 0, y: 0, scale: 1 })
  const [dragging, setDragging] = useState(false)
  const [provinceMapStatus, setProvinceMapStatus] = useState<'loading' | 'ready' | 'error'>('loading')

  useEffect(() => {
    onPlanChange({ version: 1, markers })
  }, [markers, onPlanChange])

  const worldRef = useRef(world)
  useEffect(() => {
    worldRef.current = world
  }, [world])

  const fitWorld = useCallback(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const scale = Math.min(1, viewport.clientWidth / MAP_WIDTH, viewport.clientHeight / MAP_HEIGHT)
    setWorld({ x: 0, y: 0, scale })
  }, [])

  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    let previousFit = Math.min(1, viewport.clientWidth / MAP_WIDTH, viewport.clientHeight / MAP_HEIGHT)
    fitWorld()
    const observer = new ResizeObserver(() => {
      const current = worldRef.current
      if (current.x === 0 && current.y === 0 && Math.abs(current.scale - previousFit) < 0.001) fitWorld()
      previousFit = Math.min(1, viewport.clientWidth / MAP_WIDTH, viewport.clientHeight / MAP_HEIGHT)
    })
    observer.observe(viewport)
    return () => observer.disconnect()
  }, [fitWorld])

  const zoomWorld = useCallback((factor: number) => {
    setWorld((current) => ({ ...current, scale: Math.min(3, Math.max(0.15, current.scale * factor)) }))
  }, [])

  const positions = useMemo(() => {
    return Object.fromEntries(countries.map((country) => [country.name, projectCountry(country.coordinates)]))
  }, [])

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

  // React attaches wheel listeners as passive, so zooming needs a native non-passive one.
  useEffect(() => {
    const viewport = viewportRef.current
    if (!viewport) return
    const onWheel = (event: WheelEvent) => {
      event.preventDefault()
      zoomWorld(event.deltaY < 0 ? 1.2 : 1 / 1.2)
    }
    viewport.addEventListener('wheel', onWheel, { passive: false })
    return () => viewport.removeEventListener('wheel', onWheel)
  }, [zoomWorld])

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
    if (topTab === 'orders' && mode !== 'select') addMarker(name, mode)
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
    if (topTab !== 'orders' || mode !== 'select') return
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
    if (sidebarRef.current) sidebarRef.current.scrollTop = 0
    if (window.matchMedia('(max-width: 1100px)').matches) {
      sidebarRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' })
    }
  }

  const sortedMarkers = useMemo(() => markers.slice().sort((a, b) => a.name.localeCompare(b.name)), [markers])
  const [accent, accentSoft, accentRgb] = themeTokens[theme]
  const rootStyle = { '--accent': accent, '--accent-soft': accentSoft, '--accent-rgb': accentRgb } as CSSProperties
  const lastMarker = markers[markers.length - 1]
  const currentPlan: StrategicPlan = { version: 1, markers }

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
          <button className={topTab === 'global' ? 'sm-chip sm-active' : 'sm-chip'} type="button" aria-pressed={topTab === 'global'} aria-controls="sm-global-panel" onClick={() => activateTab('global')}>Global Conflict</button>
          <button className={topTab === 'intel' ? 'sm-chip sm-active' : 'sm-chip'} type="button" aria-pressed={topTab === 'intel'} aria-controls="sm-intel-panel" onClick={() => activateTab('intel')}>Intel</button>
          <button className={topTab === 'orders' ? 'sm-chip sm-active' : 'sm-chip'} type="button" aria-pressed={topTab === 'orders'} aria-controls="sm-orders-panel" onClick={() => activateTab('orders')}>Orders</button>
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
          <div className="sm-map-caption">
            <strong>World operations</strong>
            <span>{provinceMapStatus === 'error' ? 'Subdivision map unavailable · country view' : 'Real-world subdivisions · not game provinces'}</span>
          </div>
          <div className="sm-map-tools" aria-label="Map view controls">
            <button type="button" aria-label="Zoom in" onClick={() => zoomWorld(1.2)}>+</button>
            <button type="button" aria-label="Zoom out" onClick={() => zoomWorld(1 / 1.2)}>−</button>
            <button type="button" onClick={fitWorld}>Fit world</button>
          </div>
          <div className={dragging ? 'sm-map-viewport sm-dragging' : 'sm-map-viewport'} ref={viewportRef}>
            <div
              className="sm-map-surface"
              ref={surfaceRef}
              style={{ transform: `translate(calc(-50% + ${world.x}px), calc(-50% + ${world.y}px)) scale(${world.scale})` }}
              onPointerDown={startPan}
            >
              <img className="sm-reference-map" src={worldMapUrl} alt={provinceMapStatus === 'ready' ? '' : 'Political world map with country borders'} style={{ visibility: provinceMapStatus === 'ready' ? 'hidden' : 'visible' }} draggable={false} />
              <img
                className="sm-province-map"
                src={provinceMapUrl}
                alt="Real-world states and provinces, shown as an approximation"
                draggable={false}
                onLoad={() => setProvinceMapStatus('ready')}
                onError={() => {
                  console.warn('Subdivision map unavailable; showing country view.')
                  setProvinceMapStatus('error')
                }}
              />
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
                    onContextMenu={(event) => { event.preventDefault(); if (topTab === 'orders') removeMarker(item.name) }}
                  >
                    <span className="sm-dot" />
                    <span className="sm-label">{item.label}</span>
                  </div>
                )
              })}
            </div>
          </div>
        </main>

        <aside className="sm-sidebar" ref={sidebarRef}>
          <section id="sm-global-panel" className="sm-sidebar-panel" aria-label="Global conflict overview" hidden={topTab !== 'global'}>
            <div className="sm-section-title"><span>Global Conflict</span><span>Overview</span></div>
            <div className="sm-card">
              <div className="sm-card-head"><span>Selected sector</span></div>
              <div className="sm-region-name">{country.name}</div>
              <div className="sm-mission-summary">Select a country on the map, then open Intel for its example details.</div>
              <button type="button" className="sm-panel-action sm-editor-save" onClick={() => activateTab('intel')}>View intel</button>
            </div>
            <div className="sm-card sm-overview-plan">
              <div className="sm-card-head"><span>Operation plan</span><span>{markers.length}</span></div>
              <div className="sm-mission-summary">
                {lastMarker ? `${markers[0].name} → ${lastMarker.name}` : 'No operations placed yet.'}
              </div>
              <button type="button" className="sm-panel-action sm-editor-save" onClick={() => activateTab('orders')}>Plan orders</button>
            </div>
          </section>

          <section id="sm-intel-panel" className="sm-sidebar-panel" aria-label="Country intel" hidden={topTab !== 'intel'}>
          <div className="sm-section-title">
            <span>Frontline</span>
            <span>Example intel</span>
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

          <p className="sm-editor-empty">Select a country on the map to inspect its example intel. These figures are not live game data.</p>
          </section>

          <section id="sm-orders-panel" className="sm-sidebar-panel" aria-label="Operation orders" hidden={topTab !== 'orders'}>
          <div className="sm-section-title">
            <span>Marker Menu</span>
            <span>Ground Plan</span>
          </div>

          <div className="sm-sidebar-toolbar" aria-label="Marker menu">
            {modes.map((item) => (
              <button
                key={item.mode}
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

          <div className="sm-plan-actions">
            <div className="sm-editor-empty">Save operation changes before sharing or publishing.</div>
            <button type="button" className="sm-editor-save" disabled={!markers.length} onClick={() => onPublishPlan(currentPlan)}>
              Publish as strategy
            </button>
            <button type="button" className="sm-plan-share" disabled={!markers.length} onClick={() => onSharePlan(currentPlan)}>
              Share with commander
            </button>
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
          </section>
        </aside>
      </div>
    </section>
  )
}
