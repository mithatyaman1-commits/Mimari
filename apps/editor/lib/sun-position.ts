/**
 * Güneşin gökyüzündeki konumu (NOAA güneş hesabı, ± ~0,5° doğruluk).
 *
 * `date` UTC anını taşır; yerel saat, çağıran tarafından saat dilimi
 * farkıyla UTC'ye çevrilmelidir.
 */
export type SunPosition = {
  /** Ufuktan yükseklik, derece (negatif = ufkun altında). */
  elevation: number
  /** Kuzeyden saat yönünde azimut, derece (0 = kuzey, 90 = doğu). */
  azimuth: number
}

const rad = Math.PI / 180

export function sunPosition(latitude: number, longitude: number, date: Date): SunPosition {
  const jd = date.getTime() / 86400000 + 2440587.5
  const t = (jd - 2451545) / 36525

  const meanLong = (280.46646 + t * (36000.76983 + t * 0.0003032)) % 360
  const meanAnom = 357.52911 + t * (35999.05029 - 0.0001537 * t)
  const ecc = 0.016708634 - t * (0.000042037 + 0.0000001267 * t)
  const center =
    Math.sin(meanAnom * rad) * (1.914602 - t * (0.004817 + 0.000014 * t)) +
    Math.sin(2 * meanAnom * rad) * (0.019993 - 0.000101 * t) +
    Math.sin(3 * meanAnom * rad) * 0.000289
  const trueLong = meanLong + center
  const omega = 125.04 - 1934.136 * t
  const appLong = trueLong - 0.00569 - 0.00478 * Math.sin(omega * rad)
  const obliqMean = 23 + (26 + (21.448 - t * (46.815 + t * (0.00059 - t * 0.001813))) / 60) / 60
  const obliq = obliqMean + 0.00256 * Math.cos(omega * rad)
  const declination = Math.asin(Math.sin(obliq * rad) * Math.sin(appLong * rad)) / rad

  const y = Math.tan((obliq / 2) * rad) ** 2
  const equationOfTime =
    (4 / rad) *
    (y * Math.sin(2 * meanLong * rad) -
      2 * ecc * Math.sin(meanAnom * rad) +
      4 * ecc * y * Math.sin(meanAnom * rad) * Math.cos(2 * meanLong * rad) -
      0.5 * y * y * Math.sin(4 * meanLong * rad) -
      1.25 * ecc * ecc * Math.sin(2 * meanAnom * rad))

  const utcMinutes = date.getUTCHours() * 60 + date.getUTCMinutes() + date.getUTCSeconds() / 60
  let trueSolarTime = (utcMinutes + equationOfTime + 4 * longitude) % 1440
  if (trueSolarTime < 0) trueSolarTime += 1440
  let hourAngle = trueSolarTime / 4 - 180
  if (hourAngle < -180) hourAngle += 360

  const cosZenith =
    Math.sin(latitude * rad) * Math.sin(declination * rad) +
    Math.cos(latitude * rad) * Math.cos(declination * rad) * Math.cos(hourAngle * rad)
  const zenith = Math.acos(Math.min(1, Math.max(-1, cosZenith))) / rad

  const azDen = Math.cos(latitude * rad) * Math.sin(zenith * rad)
  let azimuth: number
  if (Math.abs(azDen) < 1e-9) {
    azimuth = latitude > 0 ? 180 : 0
  } else {
    const cosAz =
      (Math.sin(latitude * rad) * Math.cos(zenith * rad) - Math.sin(declination * rad)) / azDen
    const angle = Math.acos(Math.min(1, Math.max(-1, cosAz))) / rad
    azimuth = hourAngle > 0 ? (angle + 180) % 360 : (540 - angle) % 360
  }

  return { elevation: 90 - zenith, azimuth }
}

/**
 * Güneş yönünü sahne koordinatlarına çevirir: +Y yukarı, plan kuzeyi −Z, doğu +X
 * (Pascal planının varsayılan yönü). Birim vektör, güneşe doğru.
 */
export function sunDirection({ elevation, azimuth }: SunPosition): [number, number, number] {
  const el = elevation * rad
  const az = azimuth * rad
  return [Math.cos(el) * Math.sin(az), Math.sin(el), -Math.cos(el) * Math.cos(az)]
}
