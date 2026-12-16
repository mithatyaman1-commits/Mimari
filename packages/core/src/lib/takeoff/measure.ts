import type {
  AnyNode,
  CeilingNode,
  DoorNode,
  LevelNode,
  SlabNode,
  WallNode,
  WindowNode,
  ZoneNode,
} from '../../schema'
import { getWallTop } from '../../services/storey'
import { computeWallSlabSupport } from '../../systems/slab/slab-support'
import { sampleWallCenterline } from '../../systems/wall/wall-curve'
import { deriveZoneQuantityReport } from '../zone-quantities'

type Point2D = readonly [number, number]
type SceneNodes = Readonly<Record<string, AnyNode>>

/** Face of a wall as the structure kernel classified it. */
export type TakeoffFaceSide = 'interior' | 'exterior' | 'unknown'

export type TakeoffOpening = {
  id: string
  kind: 'door' | 'window'
  name: string
  levelId: string | null
  wallId: string | null
  width: number
  height: number
  /** width × height, m². */
  area: number
  /** 2 × (width + height), m: the frame's outer perimeter. */
  perimeter: number
}

export type TakeoffWall = {
  id: string
  name: string
  levelId: string | null
  wallType: 'standard' | 'curtain' | 'railing'
  /** Centreline length, m (arc length on a curved wall). */
  length: number
  /** Effective height above its support, m. */
  height: number
  thickness: number
  /** length × height, m², for one face. */
  grossFaceArea: number
  /** Door and window area cut through this wall, m². */
  openingArea: number
  /** grossFaceArea − openingArea, never negative, m². */
  netFaceArea: number
  /** netFaceArea × thickness, m³. */
  netVolume: number
  faces: readonly [TakeoffFaceSide, TakeoffFaceSide]
}

export type TakeoffSurface = {
  id: string
  name: string
  levelId: string | null
  /** Plan area after holes, m². */
  area: number
  /** Outer boundary length (holes excluded), m. */
  perimeter: number
}

export type TakeoffSlab = TakeoffSurface & { thickness: number; volume: number }

export type TakeoffRoom = TakeoffSurface & {
  /** Floor surface proven by slab coverage, else the zone footprint. */
  floorArea: number
  floorAreaSource: 'slab' | 'footprint'
}

export type TakeoffMeasurements = {
  levels: { id: string; name: string }[]
  walls: TakeoffWall[]
  openings: TakeoffOpening[]
  slabs: TakeoffSlab[]
  ceilings: TakeoffSurface[]
  rooms: TakeoffRoom[]
}

const DEFAULT_WALL_THICKNESS = 0.1
const CURVE_SAMPLES = 24

function ringArea(ring: readonly Point2D[]): number {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const [x1, z1] = ring[i]!
    const [x2, z2] = ring[(i + 1) % ring.length]!
    sum += x1 * z2 - x2 * z1
  }
  return Math.abs(sum) / 2
}

function ringPerimeter(ring: readonly Point2D[]): number {
  let sum = 0
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i]!
    const b = ring[(i + 1) % ring.length]!
    sum += Math.hypot(b[0] - a[0], b[1] - a[1])
  }
  return sum
}

function polygonArea(outer: readonly Point2D[], holes: readonly (readonly Point2D[])[] = []) {
  return Math.max(0, ringArea(outer) - holes.reduce((acc, hole) => acc + ringArea(hole), 0))
}

export function wallCenterlineLength(wall: WallNode): number {
  if (!wall.curveOffset) {
    return Math.hypot(wall.end[0] - wall.start[0], wall.end[1] - wall.start[1])
  }
  const points = sampleWallCenterline(wall, CURVE_SAMPLES)
  let length = 0
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!
    const b = points[i]!
    length += Math.hypot(b.x - a.x, b.y - a.y)
  }
  return length
}

function nodeName(node: AnyNode, fallback: string): string {
  const name = (node as { name?: unknown }).name
  return typeof name === 'string' && name.trim() ? name : fallback
}

/** The level a node sits on, walking up parents (walls and openings may be nested). */
function levelOf(node: AnyNode, nodes: SceneNodes): string | null {
  let current: AnyNode | undefined = node
  for (let guard = 0; current && guard < 32; guard++) {
    if (current.type === 'level') return current.id
    current = current.parentId ? nodes[current.parentId] : undefined
  }
  return null
}

/**
 * Geometric quantities of a scene, read from the scene graph only: no Three.js,
 * no rendering. Every value is in metres, square metres or cubic metres.
 */
export function measureTakeoff(nodes: SceneNodes): TakeoffMeasurements {
  const all = Object.values(nodes)
  const byLevel = new Map<string | null, AnyNode[]>()
  for (const node of all) {
    const level = levelOf(node, nodes)
    const list = byLevel.get(level) ?? []
    list.push(node)
    byLevel.set(level, list)
  }

  const levels = all
    .filter((node): node is LevelNode => node.type === 'level')
    .sort((a, b) => (a.level ?? 0) - (b.level ?? 0))
    .map((level) => ({ id: level.id, name: nodeName(level, `Kat ${level.level ?? 0}`) }))

  const openings: TakeoffOpening[] = all
    .filter((node): node is DoorNode | WindowNode => node.type === 'door' || node.type === 'window')
    .map((node) => {
      const width = Math.max(0, node.width ?? 0)
      const height = Math.max(0, node.height ?? 0)
      return {
        id: node.id,
        kind: node.type,
        name: nodeName(node, node.type === 'door' ? 'Kapı' : 'Pencere'),
        levelId: levelOf(node, nodes),
        wallId:
          node.wallId ?? (nodes[node.parentId ?? '']?.type === 'wall' ? node.parentId! : null),
        width,
        height,
        area: width * height,
        perimeter: 2 * (width + height),
      }
    })

  const openingAreaByWall = new Map<string, number>()
  for (const opening of openings) {
    if (!opening.wallId) continue
    openingAreaByWall.set(
      opening.wallId,
      (openingAreaByWall.get(opening.wallId) ?? 0) + opening.area,
    )
  }

  const walls: TakeoffWall[] = []
  for (const [levelId, levelNodes] of byLevel) {
    const levelWalls = levelNodes.filter((node): node is WallNode => node.type === 'wall')
    const levelSlabs = levelNodes.filter((node): node is SlabNode => node.type === 'slab')
    for (const wall of levelWalls) {
      const support = computeWallSlabSupport(
        wall,
        levelSlabs,
        levelWalls,
        wall.supportSlabId,
        undefined,
        0,
        nodes,
      )
      const height = Math.max(
        0,
        getWallTop(wall, levelId ?? '', nodes as Record<string, AnyNode>, support.elevation, 0.5) -
          support.elevation,
      )
      const length = wallCenterlineLength(wall)
      const thickness = wall.thickness ?? DEFAULT_WALL_THICKNESS
      const grossFaceArea = length * height
      const openingArea = Math.min(grossFaceArea, openingAreaByWall.get(wall.id) ?? 0)
      const netFaceArea = grossFaceArea - openingArea
      walls.push({
        id: wall.id,
        name: nodeName(wall, 'Duvar'),
        levelId,
        wallType: wall.wallType ?? 'standard',
        length,
        height,
        thickness,
        grossFaceArea,
        openingArea,
        netFaceArea,
        netVolume: netFaceArea * thickness,
        faces: [wall.frontSide ?? 'unknown', wall.backSide ?? 'unknown'],
      })
    }
  }

  const slabs: TakeoffSlab[] = all
    .filter((node): node is SlabNode => node.type === 'slab')
    .map((slab) => {
      const area = polygonArea(slab.polygon, slab.holes)
      return {
        id: slab.id,
        name: nodeName(slab, 'Döşeme'),
        levelId: levelOf(slab, nodes),
        area,
        perimeter: ringPerimeter(slab.polygon),
        thickness: slab.thickness,
        volume: area * slab.thickness,
      }
    })

  const ceilings: TakeoffSurface[] = all
    .filter((node): node is CeilingNode => node.type === 'ceiling')
    .map((ceiling) => ({
      id: ceiling.id,
      name: nodeName(ceiling, 'Tavan'),
      levelId: levelOf(ceiling, nodes),
      area: polygonArea(ceiling.polygon, ceiling.holes),
      perimeter: ringPerimeter(ceiling.polygon),
    }))

  const rooms: TakeoffRoom[] = all
    .filter((node): node is ZoneNode => node.type === 'zone')
    .map((zone) => {
      const report = deriveZoneQuantityReport(zone, nodes)
      const footprint = polygonArea(zone.polygon, zone.holes ?? [])
      const proven = report.floorSurface.status === 'available'
      return {
        id: zone.id,
        name: nodeName(zone, 'Oda'),
        levelId: levelOf(zone, nodes),
        area: footprint,
        perimeter: ringPerimeter(zone.polygon),
        floorArea:
          report.floorSurface.status === 'available' ? report.floorSurface.value : footprint,
        floorAreaSource: proven ? 'slab' : 'footprint',
      }
    })

  return { levels, walls, openings, slabs, ceilings, rooms }
}
