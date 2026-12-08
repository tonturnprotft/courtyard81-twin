import { twinStore, useStore } from '../store.js'
import { FAN_RPM, isOn, kindOf, titleOf } from '../catalog.js'
import { Knob } from './Knob.jsx'

const FAN_MARKS = [
  [0, 'Off'],
  [1, '1'],
  [2, '2'],
  [3, '3'],
]
const FAN_TICKS = [0, 1, 2, 3]
const DIMMER_TICKS = [0.1, 0.2, 0.3, 0.4, 0.5, 0.6, 0.7, 0.8, 0.9, 1]

function metres(value) {
  return value.toFixed(value < 10 ? 2 : 1)
}

function percent(value) {
  return `${Math.round(value * 100)}%`
}

function rpm(speed) {
  return speed ? `${FAN_RPM[speed]} rpm` : 'Off'
}

function FanControls({ name }) {
  const speed = useStore(twinStore, (state) => state.fans[name])

  return (
    <div className="card-controls">
      <Knob
        label="Fan speed"
        value={speed}
        min={0}
        max={3}
        step={1}
        ticks={FAN_TICKS}
        marks={FAN_MARKS}
        valueText={rpm}
        onChange={(value) => twinStore.set((state) => ({ fans: { ...state.fans, [name]: value } }))}
      />
      <p className="card-readout">
        <span className="control-name">Speed</span>
        <output className="readout">{rpm(speed)}</output>
      </p>
    </div>
  )
}

function LampControls({ name }) {
  const lamp = useStore(twinStore, (state) => state.lamps[name])
  const update = (patch) => twinStore.set((state) => ({ lamps: { ...state.lamps, [name]: { ...state.lamps[name], ...patch } } }))

  return (
    <div className="card-controls">
      <button type="button" className="rocker" aria-label="Power" aria-pressed={lamp.on} onClick={() => update({ on: !lamp.on })}>
        <span>On</span>
        <span>Off</span>
      </button>
      <Knob
        label="Dimmer"
        value={lamp.level}
        min={0.1}
        max={1}
        step={0.05}
        ticks={DIMMER_TICKS}
        valueText={percent}
        onChange={(level) => update({ level })}
      />
      <p className="card-readout">
        <span className="control-name">Dimmer</span>
        <output className="readout">{percent(lamp.level)}</output>
      </p>
    </div>
  )
}

export function InspectCard({ twin }) {
  const selected = useStore(twinStore, (state) => state.selected)
  const on = useStore(twinStore, (state) => (state.selected ? isOn(state, state.selected) : false))
  const wind = useStore(twinStore, (state) => state.wind)
  const walking = useStore(twinStore, (state) => state.camera === 'walk')
  const size = selected && twin ? twin.describe(selected) : null

  if (!selected || !size) {
    return (
      <section className="plate card card-empty" aria-live="polite">
        <p>
          {walking
            ? 'Walk with W A S D or the arrow keys, hold Shift to run. Drag to look around.'
            : 'Click any part to fly to it. Lamps, fans and trees open their controls here. Drag to turn, scroll to zoom, right-drag or Shift-drag to move.'}
        </p>
      </section>
    )
  }

  const { kind, label } = kindOf(selected)

  return (
    <section className="plate card" aria-label={`${titleOf(selected)} controls`}>
      <header className="card-head">
        <div>
          <h2 className="card-title">{titleOf(selected)}</h2>
          <p className="card-kind">{label}</p>
        </div>
        <span className={on ? 'pilot pilot-lit' : 'pilot'} role="img" aria-label={on ? 'Running' : 'Not running'} />
      </header>
      {kind === 'fan' && <FanControls name={selected} />}
      {kind === 'lamp' && <LampControls name={selected} />}
      <dl className="card-facts">
        {kind === 'tree' && (
          <>
            <dt>Wind</dt>
            <dd>{percent(wind)}</dd>
          </>
        )}
        <dt>Size</dt>
        <dd>
          {metres(size.x)} × {metres(size.y)} × {metres(size.z)} m
        </dd>
      </dl>
      {kind === 'tree' && <p className="card-hint">Click the crown to push it.</p>}
      <div className="card-actions">
        <button type="button" className="key" onClick={() => twinStore.set({ selected: null })}>
          Close
        </button>
      </div>
    </section>
  )
}
