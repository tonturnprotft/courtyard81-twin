export const FAN_RPM = [0, 120, 180, 240]

export const FOCUS = [
  ['overview', 'Overview'],
  ['seatingLeft', 'Seating left'],
  ['walkway', 'Walkway'],
  ['seatingRight', 'Seating right'],
]

export const CAMERAS = [
  ['perspective', 'Perspective'],
  ['isometric', 'Isometric'],
  ['walk', 'Walk'],
]

const KINDS = [
  { test: /^Fan_[LR]_\d\d$/, kind: 'fan', label: 'Ceiling fan' },
  { test: /^LedRow_[LR]_\d\d$/, kind: 'lamp', label: 'LED light row' },
  { test: /^GlobeLamp_[LR]$/, kind: 'lamp', label: 'Globe lamp' },
  { test: /^Tree_Front$/, kind: 'tree', label: 'Golden shower tree' },
  { test: /^Tree_Back$/, kind: 'tree', label: 'Tree' },
  { test: /^FanSwitch_[LR]_\d\d$/, kind: 'part', label: 'Fan switch' },
  { test: /^Outlet_[LR]_\d\d$/, kind: 'part', label: 'Power outlet' },
  { test: /^Conduit_/, kind: 'part', label: 'Electrical conduit' },
  { test: /^BinRack_\d\d$/, kind: 'part', label: 'Recycling bins' },
  { test: /^Tunnel$/, kind: 'part', label: 'Covered walkway' },
  { test: /^Table_[LR]_\d\d$/, kind: 'part', label: 'Picnic table' },
  { test: /^Bench_[LR]_\d\d[ab]$/, kind: 'part', label: 'Bench' },
  { test: /^WallFrame_[LR]$/, kind: 'part', label: 'Steel wall frame' },
]

const PART = { kind: 'part', label: 'Part of the courtyard' }

export function kindOf(name) {
  return KINDS.find((entry) => entry.test.test(name)) ?? PART
}

export function titleOf(name) {
  return name.replaceAll('_', ' ')
}

export function isOn(state, name) {
  const { kind } = kindOf(name)
  if (kind === 'fan') return (state.fans[name] ?? 0) > 0
  if (kind === 'lamp') return Boolean(state.lamps[name]?.on)
  return false
}

export function statusOf(state, name) {
  const { kind } = kindOf(name)
  if (kind === 'fan') {
    const speed = state.fans[name] ?? 0
    return speed ? `Speed ${speed}, ${FAN_RPM[speed]} rpm` : 'Off'
  }
  if (kind === 'lamp') {
    const lamp = state.lamps[name]
    return lamp?.on ? `On at ${Math.round(lamp.level * 100)}%` : 'Off'
  }
  if (kind === 'tree') return `Wind ${Math.round(state.wind * 100)}%`
  return ''
}

export function clock(hours) {
  const whole = Math.floor(hours)
  const minutes = Math.round((hours - whole) * 60)
  return `${String(whole).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
}
