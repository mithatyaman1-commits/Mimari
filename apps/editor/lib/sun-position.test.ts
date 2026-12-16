import { describe, expect, test } from 'bun:test'
import { sunDirection, sunPosition } from './sun-position'

// Beklenen değerler öğle yüksekliği formülünden türetilir: 90° − enlem + güneş sapması
// (gündönümlerinde ±23,44°).
describe('sunPosition', () => {
  test('İstanbul, yaz gündönümü öğle: güneş yüksek ve güneyde', () => {
    // Güneş öğlesi UTC ≈ 12:00 − 4 dk × boylam ± zaman denklemi
    const sun = sunPosition(41.01, 28.98, new Date(Date.UTC(2026, 5, 21, 10, 10)))
    expect(sun.elevation).toBeGreaterThan(71.5)
    expect(sun.elevation).toBeLessThan(73)
    expect(Math.abs(sun.azimuth - 180)).toBeLessThan(6)
  })

  test('İstanbul, kış gündönümü öğle: güneş alçak', () => {
    const sun = sunPosition(41.01, 28.98, new Date(Date.UTC(2026, 11, 21, 10, 2)))
    expect(sun.elevation).toBeGreaterThan(25)
    expect(sun.elevation).toBeLessThan(26)
  })

  test('Sabah güneş doğuda, akşam batıda; gece ufkun altında', () => {
    const morning = sunPosition(39.93, 32.85, new Date(Date.UTC(2026, 2, 20, 5, 0)))
    const evening = sunPosition(39.93, 32.85, new Date(Date.UTC(2026, 2, 20, 14, 0)))
    const night = sunPosition(39.93, 32.85, new Date(Date.UTC(2026, 2, 20, 22, 0)))
    expect(morning.azimuth).toBeGreaterThan(60)
    expect(morning.azimuth).toBeLessThan(120)
    expect(evening.azimuth).toBeGreaterThan(220)
    expect(evening.azimuth).toBeLessThan(290)
    expect(night.elevation).toBeLessThan(0)
  })

  test('sunDirection: güneyden gelen öğle güneşi +Z ve yukarı', () => {
    const [x, y, z] = sunDirection({ elevation: 45, azimuth: 180 })
    expect(x).toBeCloseTo(0)
    expect(y).toBeCloseTo(Math.SQRT1_2)
    expect(z).toBeCloseTo(Math.SQRT1_2)
    expect(Math.hypot(x, y, z)).toBeCloseTo(1)
  })
})
