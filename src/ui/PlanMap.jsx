import { useMemo, useState } from 'react'
import { twinStore, useStore } from '../store.js'
import { statusOf, titleOf } from '../catalog.js'

const MARGIN = 0.4
const RING = 0.24
const HIT = 1.1
const FAN_RADIUS = 0.6
const HUB_RADIUS = 0.13
const BLADE_ANGLES = [0, 120, 240]
const FAN_SPIN = ['0s', '2.4s', '1.6s', '1.1s']
const LAMP_THICKNESS = 0.36
const GLOBE_RADIUS = 0.42
const CROSS = 'M -0.3 -0.3 L 0.3 0.3 M -0.3 0.3 L 0.3 -0.3'
const CROWN_RADIUS = 0.85
const CROWN_LOBES = 9
const CROWN_REACH = 0.97
const TRUNK_RADIUS = 0.2
const FAN_LEVELS = [
  [0, 'Off'],
  [1, '1'],
  [2, '2'],
  [3, '3'],
]
const LIGHT_LEVELS = [
  [false, 'Off'],
  [true, 'On'],
]

function viewBox({ floors, walls }) {
  const left = Math.min(...walls.map((wall) => wall.x)) - MARGIN
  const right = Math.max(...walls.map((wall) => wall.x + wall.width)) + MARGIN
  const top = Math.min(...floors.map((floor) => floor.z)) - MARGIN
  const bottom = Math.max(...floors.map((floor) => floor.z + floor.depth)) + MARGIN
  return `${left} ${top} ${right - left} ${bottom - top}`
}

function centre(area) {
  return [area.x + area.width / 2, area.z + area.depth / 2]
}

function box(area, least, grow = 0) {
  const [x, z] = centre(area)
  const width = Math.max(area.width, least) + grow * 2
  const height = Math.max(area.depth, least) + grow * 2
  return { x: x - width / 2, y: z - height / 2, width, height }
}

function scallop(radius, lobes) {
  const points = Array.from({ length: lobes + 1 }, (_, index) => {
    const angle = (index / lobes) * Math.PI * 2
    return `${(Math.cos(angle) * radius).toFixed(3)} ${(Math.sin(angle) * radius).toFixed(3)}`
  })
  const bulge = (radius * Math.sin(Math.PI / lobes) * 1.15).toFixed(3)
  return `M ${points[0]} ${points
    .slice(1)
    .map((point) => `A ${bulge} ${bulge} 0 0 1 ${point}`)
    .join(' ')} Z`
}

const CROWN = scallop(CROWN_RADIUS, CROWN_LOBES)

function common(values) {
  return values.length && values.every((value) => value === values[0]) ? values[0] : null
}

function Mark({ device, state, picked }) {
  const { name, kind, x, z, area } = device

  if (kind === 'fan') {
    const speed = state.fans[name]
    return (
      <g transform={`translate(${x} ${z})`}>
        <circle className="plan-hit" r={HIT * 0.8} />
        {picked && <circle className="plan-ring" r={FAN_RADIUS + RING} />}
        <g className={speed ? 'plan-blades plan-blades-on' : 'plan-blades'} style={{ '--spin': FAN_SPIN[speed] }}>
          <circle className="plan-sweep" r={FAN_RADIUS} />
          {BLADE_ANGLES.map((angle) => (
            <ellipse key={angle} className="plan-blade" cx={0.33} rx={0.24} ry={0.085} transform={`rotate(${angle})`} />
          ))}
          <circle className="plan-hub" r={HUB_RADIUS} />
        </g>
      </g>
    )
  }

  if (kind === 'lamp') {
    const lamp = state.lamps[name]
    const lit = lamp.on ? 'plan-lamp plan-lamp-on' : 'plan-lamp'
    const level = { '--level': lamp.level }
    if (Math.max(area.width, area.depth) < 1) {
      return (
        <g transform={`translate(${x} ${z})`}>
          <circle className="plan-hit" r={HIT * 0.6} />
          {picked && <circle className="plan-ring" r={GLOBE_RADIUS + RING} />}
          <circle className={`${lit} plan-globe`} style={level} r={GLOBE_RADIUS} />
          <path className="plan-cross" d={CROSS} />
        </g>
      )
    }
    return (
      <>
        <rect className="plan-hit" {...box(area, HIT)} />
        {picked && <rect className="plan-ring" {...box(area, LAMP_THICKNESS, RING)} rx={LAMP_THICKNESS / 2 + RING} />}
        <rect className={lit} style={level} {...box(area, LAMP_THICKNESS)} rx={LAMP_THICKNESS / 2} />
      </>
    )
  }

  return (
    <g transform={`translate(${x} ${z})`}>
      {picked && <circle className="plan-ring" r={CROWN_REACH + RING} />}
      <path className="plan-crown" d={CROWN} />
      <circle className="plan-trunk" r={TRUNK_RADIUS} />
    </g>
  )
}

export function PlanMap({ twin }) {
  const ready = useStore(twinStore, (state) => state.ready)
  const selected = useStore(twinStore, (state) => state.selected)
  const fans = useStore(twinStore, (state) => state.fans)
  const lamps = useStore(twinStore, (state) => state.lamps)
  const wind = useStore(twinStore, (state) => state.wind)
  const [open, setOpen] = useState(true)
  const plan = useMemo(() => (ready && twin ? twin.plan() : null), [ready, twin])

  if (!plan) return null

  const state = { fans, lamps, wind }
  const fanLevel = common(Object.values(fans))
  const lightLevel = common(Object.values(lamps).map((lamp) => lamp.on))

  const choose = (name) => {
    twinStore.set({ selected: name })
    twin.focus(name)
  }
  const setFans = (level) =>
    twinStore.set((current) => ({ fans: Object.fromEntries(Object.keys(current.fans).map((name) => [name, level])) }))
  const setLights = (on) =>
    twinStore.set((current) => ({
      lamps: Object.fromEntries(Object.entries(current.lamps).map(([name, lamp]) => [name, { ...lamp, on }])),
    }))

  return (
    <section className="plate plan" aria-label="Courtyard map">
      <header className="plan-head">
        <h2 className="plan-title">Courtyard map</h2>
        <button type="button" className="key" aria-expanded={open} aria-controls="plan-body" onClick={() => setOpen(!open)}>
          {open ? 'Hide' : 'Show'}
        </button>
      </header>
      <div id="plan-body" hidden={!open}>
        <svg className="plan-map" viewBox={viewBox(plan)} role="group" aria-label="Courtyard plan, front at the bottom">
          {plan.floors.map((floor) => (
            <rect key={floor.x} className="plan-floor" x={floor.x} y={floor.z} width={floor.width} height={floor.depth} />
          ))}
          {plan.walls.map((wall) => (
            <rect key={wall.x} className="plan-wall" x={wall.x} y={wall.z} width={wall.width} height={wall.depth} />
          ))}
          {plan.devices.map((device) => (
            <g
              key={device.name}
              className="plan-device"
              role="button"
              tabIndex={0}
              aria-label={[titleOf(device.name), statusOf(state, device.name)].filter(Boolean).join(', ')}
              aria-pressed={selected === device.name}
              onClick={() => choose(device.name)}
              onKeyDown={(event) => {
                if (event.key !== 'Enter' && event.key !== ' ') return
                event.preventDefault()
                choose(device.name)
              }}
            >
              <Mark device={device} state={state} picked={selected === device.name} />
            </g>
          ))}
        </svg>
        <div className="plan-group">
          <span className="control-name">All fans</span>
          <div className="segmented" role="group" aria-label="All fans">
            {FAN_LEVELS.map(([level, label]) => (
              <button key={level} type="button" aria-pressed={fanLevel === level} onClick={() => setFans(level)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="plan-group">
          <span className="control-name">All lights</span>
          <div className="segmented" role="group" aria-label="All lights">
            {LIGHT_LEVELS.map(([on, label]) => (
              <button key={label} type="button" aria-pressed={lightLevel === on} onClick={() => setLights(on)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </section>
  )
}
