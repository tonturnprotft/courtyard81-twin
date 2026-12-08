import { Color, MathUtils } from 'three'

const LATITUDE = MathUtils.degToRad(13.82)
const LONGITUDE = 100.51
const ZONE = 7
const BACK_HEADING = MathUtils.degToRad(224)
const TILT = MathUtils.degToRad(23.44)
const DAY = 86400000
const SKY_DAY = new Color('#cfe0ec')
const SKY_GLOW = new Color('#e9c3a4')
const SKY_DUSK = new Color('#7d7a99')
const SKY_NIGHT = new Color('#1d2533')

export function skyColor(altitude, target) {
  const rise = (from, to) => MathUtils.smoothstep(altitude, from, to)
  return target.copy(SKY_NIGHT).lerp(SKY_DUSK, rise(-10, -4)).lerp(SKY_GLOW, rise(-4, 0)).lerp(SKY_DAY, rise(0, 12))
}

export function sunDirection(date, hours, target) {
  const year = date.getFullYear()
  const day = (Date.UTC(year, date.getMonth(), date.getDate()) - Date.UTC(year, 0, 0)) / DAY
  const season = (2 * Math.PI * (day - 81)) / 365
  const declination = TILT * Math.sin(season)
  const equation = 9.87 * Math.sin(2 * season) - 7.53 * Math.cos(season) - 1.5 * Math.sin(season)
  const solar = hours + (LONGITUDE - ZONE * 15) / 15 + equation / 60
  const hour = MathUtils.degToRad(15 * (solar - 12))
  const altitude = Math.asin(Math.sin(LATITUDE) * Math.sin(declination) + Math.cos(LATITUDE) * Math.cos(declination) * Math.cos(hour))
  const azimuth = Math.atan2(Math.sin(hour), Math.cos(hour) * Math.sin(LATITUDE) - Math.tan(declination) * Math.cos(LATITUDE)) + Math.PI
  const turn = azimuth - BACK_HEADING
  return target.set(Math.cos(altitude) * Math.sin(turn), Math.sin(altitude), -Math.cos(altitude) * Math.cos(turn))
}
