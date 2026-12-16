/**
 * Örnek proje: modern iki katlı villa.
 *
 * Gerçek, düzenlenebilir Pascal düğümleri üretir (site → bina → katlar →
 * duvar, kapı, pencere, döşeme, tavan, oda). Kabul testlerinde ve metraj
 * modülünün elle doğrulanmasında kullanılır.
 *
 *   bun scripts/mimari/samples/villa.ts > villa.json
 *   bun scripts/mimari/samples/villa.ts --post http://127.0.0.1:3002
 */
import {
  type AnyNode,
  BuildingNode,
  CeilingNode,
  DoorNode,
  LevelNode,
  SiteNode,
  SlabNode,
  WallNode,
  WindowNode,
  ZoneNode,
} from '@pascal-app/core/schema'

type P = [number, number]
const nodes: AnyNode[] = []
const add = <T extends AnyNode>(node: T): T => {
  nodes.push(node)
  return node
}

const site = add(SiteNode.parse({ id: 'site_villa', children: [] }) as AnyNode) as AnyNode & {
  children: string[]
}
const building = add(
  BuildingNode.parse({ id: 'building_villa', parentId: site.id, children: [] }) as AnyNode,
) as AnyNode & { children: string[] }
site.children.push(building.id)

const STOREY = 3.0
const EXT = 0.25
const INT = 0.1

function rect(x0: number, z0: number, x1: number, z1: number): P[] {
  return [
    [x0, z0],
    [x1, z0],
    [x1, z1],
    [x0, z1],
  ]
}

function storey(index: number, name: string) {
  const level = add(
    LevelNode.parse({
      id: `level_${index}`,
      name,
      parentId: building.id,
      level: index,
      height: STOREY,
      children: [],
    }) as AnyNode,
  ) as AnyNode & { children: string[] }
  building.children.push(level.id)
  const child = <T extends AnyNode>(node: T) => {
    level.children.push(node.id)
    return add(node)
  }

  const wall = (id: string, start: P, end: P, thickness: number, exterior: boolean) =>
    child(
      WallNode.parse({
        id: `wall_${index}_${id}`,
        parentId: level.id,
        start,
        end,
        thickness,
        height: STOREY,
        frontSide: 'interior',
        backSide: exterior ? 'exterior' : 'interior',
        children: [],
      }) as AnyNode,
    ) as AnyNode & { id: string; children: string[] }

  const opening = (
    kind: 'door' | 'window',
    host: AnyNode & { children: string[] },
    at: number,
    width: number,
    height: number,
    sill = 0,
  ) => {
    const id = `${kind}_${host.id}_${host.children.length}`
    const schema = kind === 'door' ? DoorNode : WindowNode
    const node = schema.parse({
      id,
      parentId: host.id,
      wallId: host.id,
      width,
      height,
      position: [at, sill + height / 2, 0],
    }) as AnyNode
    host.children.push(id)
    add(node)
  }

  return { level, child, wall, opening }
}

// Plan: 12 × 9 m, salon + mutfak + çalışma odası zemin katta; üç yatak odası üst katta.
const outline = rect(0, 0, 12, 9)

for (const [index, name] of [
  [0, 'Zemin kat'],
  [1, 'Birinci kat'],
] as const) {
  const { child, wall, opening } = storey(index, name)
  const ext = outline.map((start, i) => wall(`ext${i}`, start, outline[(i + 1) % 4]!, EXT, true))
  // Cephe pencereleri
  opening('window', ext[0]!, 2.5, 1.8, 1.5, 0.9)
  opening('window', ext[0]!, 8.5, 1.8, 1.5, 0.9)
  opening('window', ext[1]!, 4.5, 1.2, 1.5, 0.9)
  opening('window', ext[2]!, 3, 2.4, 2.2, 0.3)
  opening('window', ext[2]!, 9, 1.2, 1.5, 0.9)
  opening('window', ext[3]!, 4.5, 1.2, 1.5, 0.9)
  if (index === 0) opening('door', ext[0]!, 6, 1.1, 2.3)

  // İç bölmeler (alçıpan)
  const p1 = wall('int0', [7, 0], [7, 9], INT, false)
  const p2 = wall('int1', [7, 5], [12, 5], INT, false)
  opening('door', p1, 6.5, 0.9, 2.1)
  opening('door', p2, 2.5, 0.9, 2.1)

  child(
    SlabNode.parse({
      id: `slab_${index}`,
      parentId: `level_${index}`,
      polygon: outline,
      thickness: index === 0 ? 0.2 : 0.15,
    }) as AnyNode,
  )
  child(
    CeilingNode.parse({
      id: `ceiling_${index}`,
      parentId: `level_${index}`,
      polygon: outline,
      height: 2.7,
    }) as AnyNode,
  )
  const rooms =
    index === 0
      ? [
          ['Salon', rect(0, 0, 7, 9)],
          ['Mutfak', rect(7, 0, 12, 5)],
          ['Çalışma odası', rect(7, 5, 12, 9)],
        ]
      : [
          ['Ebeveyn yatak odası', rect(0, 0, 7, 9)],
          ['Yatak odası 1', rect(7, 0, 12, 5)],
          ['Yatak odası 2', rect(7, 5, 12, 9)],
        ]
  rooms.forEach(([roomName, polygon], r) => {
    child(
      ZoneNode.parse({
        id: `zone_${index}_${r}`,
        name: roomName,
        parentId: `level_${index}`,
        polygon,
      }) as AnyNode,
    )
  })
}

const graph = {
  nodes: Object.fromEntries(nodes.map((node) => [node.id, node])),
  rootNodeIds: [site.id],
}

const postIndex = process.argv.indexOf('--post')
if (postIndex >= 0) {
  const base = process.argv[postIndex + 1] ?? 'http://127.0.0.1:3002'
  const response = await fetch(`${base}/api/scenes`, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ name: 'Modern iki katlı villa', graph }),
  })
  console.log(response.status, await response.text())
} else {
  console.log(JSON.stringify(graph, null, 2))
}
