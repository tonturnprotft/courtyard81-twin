import { useMemo } from 'react'
import { Color, MathUtils, Vector3 } from 'three'
import { twinStore, useStore } from '../store.js'
import { CAMERAS, FOCUS, clock } from '../catalog.js'
import { skyColor, sunDirection } from '../engine/sun.js'

const FINE_POINTER = window.matchMedia('(hover: hover) and (pointer: fine)').matches
const CAMERA_CHOICES = CAMERAS.filter(([key]) => key !== 'walk' || FINE_POINTER)
const DAY_HOURS = 24
const HOUR_MARKS = Array.from({ length: DAY_HOURS + 1 }, (_, hour) => hour)

function skyBand() {
  const date = new Date()
  const direction = new Vector3()
  const color = new Color()
  const stops = []
  for (let step = 0; step <= DAY_HOURS * 4; step++) {
    const altitude = MathUtils.radToDeg(Math.asin(sunDirection(date, step / 4, direction).y))
    stops.push(`#${skyColor(altitude, color).getHexString()} ${(step / (DAY_HOURS * 4)) * 100}%`)
  }
  return `linear-gradient(to right, ${stops.join(', ')})`
}

export function SceneControls({ twin }) {
  const ready = useStore(twinStore, (state) => state.ready)
  const camera = useStore(twinStore, (state) => state.camera)
  const focus = useStore(twinStore, (state) => state.focus)
  const time = useStore(twinStore, (state) => state.time)
  const wind = useStore(twinStore, (state) => state.wind)
  const walls = useStore(twinStore, (state) => state.walls)
  const band = useMemo(skyBand, [])

  return (
    <>
      <section className="plate panel" aria-label="Time and wind">
        <label className="row">
          <span className="control-name">Time</span>
          <span className="time-scale">
            <input
              type="range"
              min={0}
              max={DAY_HOURS}
              step={0.25}
              value={time}
              style={{ '--band': band }}
              onChange={(event) => twinStore.set({ time: Number(event.target.value) })}
            />
            <span className="time-marks" aria-hidden="true">
              {HOUR_MARKS.map((hour) => (
                <i
                  key={hour}
                  data-hour={hour % 6 ? undefined : String(hour).padStart(2, '0')}
                  style={{ left: `${(hour / DAY_HOURS) * 100}%` }}
                />
              ))}
            </span>
          </span>
          <output className="readout">{clock(time)}</output>
        </label>
        <label className="row">
          <span className="control-name">Wind</span>
          <input
            type="range"
            min={0}
            max={1}
            step={0.05}
            value={wind}
            onChange={(event) => twinStore.set({ wind: Number(event.target.value) })}
          />
          <output className="readout">{Math.round(wind * 100)}%</output>
        </label>
      </section>
      <section className="plate panel" aria-label="View">
        <div className="row">
          <span className="control-name" id="camera-name">
            Camera
          </span>
          <div className="segmented" role="group" aria-labelledby="camera-name">
            {CAMERA_CHOICES.map(([key, label]) => (
              <button
                key={key}
                type="button"
                aria-pressed={camera === key}
                disabled={key === 'walk' && !ready}
                onClick={() => twinStore.set(key === 'walk' ? { camera: key, focus: null } : { camera: key })}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <span className="control-name" id="focus-name">
            Focus
          </span>
          <div className="segmented segmented-grid" role="group" aria-labelledby="focus-name">
            {FOCUS.map(([key, label]) => (
              <button key={key} type="button" aria-pressed={focus === key} onClick={() => twin?.focus(key)}>
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <span className="control-name" id="walls-name">
            Walls
          </span>
          <div className="segmented" role="group" aria-labelledby="walls-name">
            <button type="button" aria-pressed={walls} onClick={() => twinStore.set({ walls: true })}>
              Show
            </button>
            <button type="button" aria-pressed={!walls} onClick={() => twinStore.set({ walls: false })}>
              Hide
            </button>
          </div>
        </div>
      </section>
    </>
  )
}
