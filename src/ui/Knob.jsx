import { useRef } from 'react'

const SWEEP = 135
const STEPS = { ArrowUp: 1, ArrowRight: 1, PageUp: 2, ArrowDown: -1, ArrowLeft: -1, PageDown: -2 }

export function Knob({ label, value, min, max, step, ticks, marks = [], valueText, onChange }) {
  const ref = useRef(null)
  const turn = (amount) => -SWEEP + ((amount - min) / (max - min)) * SWEEP * 2
  const settle = (amount) => Number(Math.min(max, Math.max(min, min + Math.round((amount - min) / step) * step)).toFixed(2))

  const follow = (event) => {
    const box = ref.current.getBoundingClientRect()
    const x = event.clientX - box.left - box.width / 2
    const y = box.top + box.height / 2 - event.clientY
    const angle = (Math.atan2(x, y) * 180) / Math.PI
    if (Math.abs(angle) <= SWEEP) onChange(settle(min + ((angle + SWEEP) / (SWEEP * 2)) * (max - min)))
  }

  const onKeyDown = (event) => {
    let next = null
    if (event.key === 'Home') next = min
    else if (event.key === 'End') next = max
    else if (STEPS[event.key]) next = settle(value + STEPS[event.key] * step)
    if (next === null) return
    event.preventDefault()
    onChange(next)
  }

  return (
    <div
      ref={ref}
      className="knob"
      role="slider"
      tabIndex={0}
      aria-label={label}
      aria-valuemin={min}
      aria-valuemax={max}
      aria-valuenow={value}
      aria-valuetext={valueText(value)}
      onKeyDown={onKeyDown}
      onPointerDown={(event) => {
        event.currentTarget.setPointerCapture(event.pointerId)
        follow(event)
      }}
      onPointerMove={(event) => {
        if (event.currentTarget.hasPointerCapture(event.pointerId)) follow(event)
      }}
    >
      <svg viewBox="-50 -50 100 100" aria-hidden="true">
        {ticks.map((tick) => (
          <line key={tick} className="knob-tick" y1={-33} y2={-38} transform={`rotate(${turn(tick)})`} />
        ))}
        {marks.map(([mark, text]) => {
          const angle = (turn(mark) * Math.PI) / 180
          return (
            <text
              key={mark}
              className={mark === value ? 'knob-mark knob-mark-on' : 'knob-mark'}
              x={Math.sin(angle) * 44}
              y={-Math.cos(angle) * 44}
            >
              {text}
            </text>
          )
        })}
        <circle className="knob-body" r={27} />
        <line className="knob-pointer" y1={-11} y2={-23} transform={`rotate(${turn(value)})`} />
      </svg>
    </div>
  )
}
