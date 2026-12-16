import { describe, expect, test } from 'bun:test'
import {
  type AnyNode,
  CeilingNode,
  DoorNode,
  LevelNode,
  SlabNode,
  WallNode,
  WindowNode,
  ZoneNode,
} from '../../schema'
import {
  DEFAULT_TAKEOFF_SETTINGS,
  estimateTakeoff,
  measureTakeoff,
  type TakeoffSettings,
  takeoffToCsv,
} from './index'

const polygon: Array<[number, number]> = [
  [0, 0],
  [4, 0],
  [4, 3],
  [0, 3],
]

function record(nodes: AnyNode[]): Record<string, AnyNode> {
  return Object.fromEntries(nodes.map((node) => [node.id, node]))
}

/** 4 × 3 m oda, 2,5 m duvarlar (0,2 m kagir), bir kapı, bir pencere, 0,15 m döşeme, tavan. */
function room(opts: { thickness?: number } = {}) {
  const level = LevelNode.parse({ id: 'level_main', level: 0, children: [] })
  const zone = ZoneNode.parse({ id: 'zone_room', name: 'Salon', parentId: level.id, polygon })
  const slab = SlabNode.parse({ id: 'slab_room', parentId: level.id, polygon, thickness: 0.15 })
  const ceiling = CeilingNode.parse({
    id: 'ceiling_room',
    parentId: level.id,
    polygon,
    height: 2.5,
  })
  const walls = polygon.map((start, index) =>
    WallNode.parse({
      id: `wall_${index}`,
      parentId: level.id,
      start,
      end: polygon[(index + 1) % polygon.length],
      height: 2.5,
      thickness: opts.thickness ?? 0.2,
      frontSide: 'interior',
      backSide: 'exterior',
    }),
  )
  const door = DoorNode.parse({
    id: 'door_1',
    parentId: walls[0]!.id,
    wallId: walls[0]!.id,
    width: 1,
    height: 2,
  })
  const window = WindowNode.parse({
    id: 'window_1',
    parentId: walls[1]!.id,
    wallId: walls[1]!.id,
    width: 1.5,
    height: 1.2,
  })
  return record([level, zone, slab, ceiling, ...walls, door, window] as AnyNode[])
}

const line = (estimate: ReturnType<typeof estimateTakeoff>, id: string) =>
  estimate.lines.find((entry) => entry.id === id)

describe('measureTakeoff', () => {
  test('measures walls, openings, slabs, ceilings and rooms', () => {
    const m = measureTakeoff(room())
    expect(m.walls).toHaveLength(4)
    const total = m.walls.reduce((acc, wall) => acc + wall.length, 0)
    expect(total).toBeCloseTo(14)
    for (const wall of m.walls) expect(wall.height).toBeCloseTo(2.5)

    const gross = m.walls.reduce((acc, wall) => acc + wall.grossFaceArea, 0)
    expect(gross).toBeCloseTo(35)
    const openings = m.walls.reduce((acc, wall) => acc + wall.openingArea, 0)
    expect(openings).toBeCloseTo(2 + 1.8)

    expect(m.openings.map((o) => o.kind).sort()).toEqual(['door', 'window'])
    expect(m.openings.find((o) => o.kind === 'window')!.perimeter).toBeCloseTo(5.4)
    expect(m.slabs[0]!.volume).toBeCloseTo(12 * 0.15)
    expect(m.ceilings[0]!.area).toBeCloseTo(12)
    expect(m.ceilings[0]!.perimeter).toBeCloseTo(14)
    expect(m.rooms[0]!.floorArea).toBeCloseTo(12)
  })

  test('measures a curved wall along its arc', () => {
    const level = LevelNode.parse({ id: 'level_main', children: [] })
    const wall = WallNode.parse({
      id: 'wall_arc',
      parentId: level.id,
      start: [0, 0],
      end: [4, 0],
      curveOffset: 2,
      height: 2.5,
    })
    const m = measureTakeoff(record([level, wall] as AnyNode[]))
    // Yarım daire: π × r = π × 2
    expect(m.walls[0]!.length).toBeCloseTo(Math.PI * 2, 1)
  })
})

describe('estimateTakeoff', () => {
  test('derives masonry, paint, insulation, concrete, floor and PVC quantities', () => {
    const estimate = estimateTakeoff(measureTakeoff(room()))
    const netFace = 35 - 3.8

    expect(line(estimate, 'duvar-blok')!.quantity).toBeCloseTo(netFace / 0.15)
    expect(line(estimate, 'duvar-hacim')!.quantity).toBeCloseTo(netFace * 0.2)
    // İç yüz + tavan, 2 kat, 10 m²/L
    expect(line(estimate, 'ic-boya')!.quantity).toBeCloseTo(((netFace + 12) * 2) / 10)
    expect(line(estimate, 'mantolama')!.quantity).toBeCloseTo(netFace)
    expect(line(estimate, 'beton')!.quantity).toBeCloseTo(1.8)
    expect(line(estimate, 'donati')!.quantity).toBeCloseTo(180)
    expect(line(estimate, 'seramik')!.quantity).toBeCloseTo(12)
    expect(line(estimate, 'pvc-profil')!.quantity).toBeCloseTo(5.4)
    expect(line(estimate, 'galvaniz-sac')!.quantity).toBeCloseTo(5.4)
    expect(line(estimate, 'cam')!.quantity).toBeCloseTo(1.8)
    expect(line(estimate, 'tavan-levha')!.quantity).toBeCloseTo(12 / 3)
    expect(line(estimate, 'cd-profil')!.quantity).toBeCloseTo(24)
    expect(line(estimate, 'ud-profil')!.quantity).toBeCloseTo(14)
    // Kagir oda: alçıpan bölme kalemi yok
    expect(line(estimate, 'alcipan-levha')).toBeUndefined()
  })

  test('treats thin walls as drywall partitions with boards and profiles', () => {
    const estimate = estimateTakeoff(measureTakeoff(room({ thickness: 0.1 })))
    const netFace = 35 - 3.8
    expect(line(estimate, 'alcipan-levha')!.quantity).toBeCloseTo((netFace * 2) / 3)
    // Fire %10, adet yukarı yuvarlanır
    expect(line(estimate, 'alcipan-levha')!.orderQuantity).toBe(
      Math.ceil(((netFace * 2) / 3) * 1.1),
    )
    expect(line(estimate, 'uw-profil')!.quantity).toBeCloseTo(28)
    // 4 m duvar: ⌈4/0,6⌉+1 = 8 dikme; 3 m: ⌈3/0,6⌉+1 = 6 dikme; × 2,5 m
    expect(line(estimate, 'cw-profil')!.quantity).toBeCloseTo((8 + 6 + 8 + 6) * 2.5)
    expect(line(estimate, 'duvar-blok')).toBeUndefined()
  })

  test('applies user prices, labour and waste; labour ignores waste', () => {
    const settings: TakeoffSettings = {
      ...DEFAULT_TAKEOFF_SETTINGS,
      unitPrice: { beton: 3000 },
      laborPrice: { beton: 500 },
      waste: { ...DEFAULT_TAKEOFF_SETTINGS.waste, beton: 0.1 },
    }
    const estimate = estimateTakeoff(measureTakeoff(room()), settings)
    const beton = line(estimate, 'beton')!
    expect(beton.orderQuantity).toBeCloseTo(1.98)
    expect(beton.materialCost).toBeCloseTo(1.98 * 3000)
    expect(beton.laborCost).toBeCloseTo(1.8 * 500)
    expect(estimate.totals.grand).toBeCloseTo(1.98 * 3000 + 1.8 * 500)
  })

  test('routes room floors to the chosen finish', () => {
    const estimate = estimateTakeoff(measureTakeoff(room()), {
      ...DEFAULT_TAKEOFF_SETTINGS,
      floorFinishByRoom: { zone_room: 'parke' },
    })
    expect(line(estimate, 'parke')!.quantity).toBeCloseTo(12)
    expect(line(estimate, 'seramik')).toBeUndefined()
  })

  test('writes a semicolon CSV with a BOM and a grand total row', () => {
    const csv = takeoffToCsv(estimateTakeoff(measureTakeoff(room())))
    expect(csv.startsWith('\uFEFFKategori;Kalem;')).toBe(true)
    expect(csv).toContain('GENEL TOPLAM')
    expect(csv).toContain('Döşeme betonu;m³;1,8;')
  })
})
