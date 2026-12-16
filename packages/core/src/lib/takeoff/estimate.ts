import type { TakeoffMeasurements, TakeoffWall } from './measure'

/**
 * Metraj ve maliyet tahmini.
 *
 * Bu modül bir mimari ön metraj aracıdır: geometriden malzeme miktarı çıkarır.
 * Statik/betonarme hesap DEĞİLDİR; donatı gibi kalemler yalnızca kullanıcının
 * verdiği oranla yaklaşık tahmin edilir. Her kalem, hesap formülünü ve
 * varsayımlarını açıkça taşır.
 */

export type FloorFinish = 'seramik' | 'parke' | 'mermer' | 'yok'

export type TakeoffSettings = {
  currency: string
  /** Bu kalınlığa eşit ya da daha ince standart duvarlar alçıpan bölme sayılır (m). */
  drywallMaxThickness: number
  /** Alçıpan levha boyutu (m). 1,20 × 2,50 standart levha. */
  boardWidth: number
  boardHeight: number
  /** Bölme duvarda C (CW) dikme aralığı (m). */
  studSpacing: number
  /** Bölme duvarda her yüzdeki levha kat sayısı. */
  boardLayersPerFace: number
  /** Asma tavanda taşıyıcı profil (CD) aralığı (m). */
  ceilingProfileSpacing: number
  /** Asma tavanda askı aralığı, profil boyunca (m). */
  ceilingHangerSpacing: number
  /** Boya: kat sayısı ve bir litrenin kat başına örttüğü alan (m²/L). */
  paintCoats: number
  paintCoverage: number
  /** Astar örtme oranı (m²/L), tek kat. */
  primerCoverage: number
  /** Duvar bloğu: tek bloğun ön yüz alanı (m²). Gazbeton 60×25 = 0,15 m². */
  blockFaceArea: number
  /** Donatı oranı, kg / m³ beton. Yaklaşık değer; statik proje yerine geçmez. */
  rebarKgPerM3: number
  /** Dış yüzey yalıtımı (mantolama) dübel sayısı / m². */
  insulationAnchorsPerM2: number
  /** Oda kimliğine göre zemin kaplaması; yoksa varsayılan. */
  defaultFloorFinish: FloorFinish
  floorFinishByRoom: Record<string, FloorFinish>
  /** Kalem kimliğine göre fire oranı (0,10 = %10), birim fiyat ve işçilik. */
  waste: Record<string, number>
  unitPrice: Record<string, number>
  laborPrice: Record<string, number>
}

export const DEFAULT_TAKEOFF_SETTINGS: TakeoffSettings = {
  currency: 'TRY',
  drywallMaxThickness: 0.15,
  boardWidth: 1.2,
  boardHeight: 2.5,
  studSpacing: 0.6,
  boardLayersPerFace: 1,
  ceilingProfileSpacing: 0.5,
  ceilingHangerSpacing: 1.0,
  paintCoats: 2,
  paintCoverage: 10,
  primerCoverage: 12,
  blockFaceArea: 0.15,
  rebarKgPerM3: 100,
  insulationAnchorsPerM2: 6,
  defaultFloorFinish: 'seramik',
  floorFinishByRoom: {},
  waste: {
    'alcipan-levha': 0.1,
    'cw-profil': 0.05,
    'uw-profil': 0.05,
    'tavan-levha': 0.1,
    'cd-profil': 0.05,
    'ud-profil': 0.05,
    'ic-boya': 0.05,
    astar: 0.05,
    'dis-boya': 0.05,
    mantolama: 0.05,
    'duvar-blok': 0.05,
    beton: 0.03,
    donati: 0.05,
    seramik: 0.1,
    parke: 0.08,
    mermer: 0.12,
    'pvc-profil': 0.08,
    'galvaniz-sac': 0.05,
    cam: 0.03,
    'cam-cephe': 0.03,
  },
  // Fiyatlar kullanıcıya aittir: piyasa fiyatı uydurulmaz, hepsi 0 ile başlar.
  unitPrice: {},
  laborPrice: {},
}

export type TakeoffCategory =
  | 'Alçıpan bölme duvar'
  | 'Asma tavan'
  | 'Boya'
  | 'Yalıtım'
  | 'Duvar'
  | 'Beton'
  | 'Zemin kaplaması'
  | 'Kapı ve pencere'

export type TakeoffLine = {
  id: string
  category: TakeoffCategory
  name: string
  unit: 'm²' | 'm' | 'm³' | 'adet' | 'L' | 'kg'
  /** Geometriden gelen net miktar, firesiz. */
  quantity: number
  waste: number
  /** quantity × (1 + waste), adetli kalemlerde yukarı yuvarlanır. */
  orderQuantity: number
  unitPrice: number
  laborPrice: number
  /** orderQuantity × unitPrice */
  materialCost: number
  /** quantity × laborPrice (işçilik fireye uygulanmaz) */
  laborCost: number
  total: number
  /** Okunabilir hesap formülü, değerleri yerine konmuş hâli ile. */
  formula: string
}

export type TakeoffEstimate = {
  lines: TakeoffLine[]
  totals: { material: number; labor: number; grand: number }
  assumptions: string[]
}

const fmt = (value: number, digits = 2) =>
  value.toLocaleString('tr-TR', { minimumFractionDigits: 0, maximumFractionDigits: digits })

function isDrywall(wall: TakeoffWall, settings: TakeoffSettings) {
  return wall.wallType === 'standard' && wall.thickness <= settings.drywallMaxThickness + 1e-9
}

const isExterior = (side: string) => side === 'exterior'

type Draft = Omit<
  TakeoffLine,
  'waste' | 'orderQuantity' | 'unitPrice' | 'laborPrice' | 'materialCost' | 'laborCost' | 'total'
>

export function estimateTakeoff(
  measurements: TakeoffMeasurements,
  settings: TakeoffSettings = DEFAULT_TAKEOFF_SETTINGS,
): TakeoffEstimate {
  const drafts: Draft[] = []
  const add = (draft: Draft) => {
    if (draft.quantity > 1e-9) drafts.push(draft)
  }
  const s = settings

  // --- Alçıpan bölme duvar -------------------------------------------------
  const drywalls = measurements.walls.filter((wall) => isDrywall(wall, s))
  const dwNetFace = drywalls.reduce((acc, wall) => acc + wall.netFaceArea, 0)
  const dwLength = drywalls.reduce((acc, wall) => acc + wall.length, 0)
  const boardArea = s.boardWidth * s.boardHeight
  const boardSurface = dwNetFace * 2 * s.boardLayersPerFace
  add({
    id: 'alcipan-levha',
    category: 'Alçıpan bölme duvar',
    name: `Alçıpan levha ${fmt(s.boardWidth)}×${fmt(s.boardHeight)} m`,
    unit: 'adet',
    quantity: boardSurface / boardArea,
    formula: `net yüzey ${fmt(dwNetFace)} m² × 2 yüz × ${s.boardLayersPerFace} kat ÷ levha ${fmt(boardArea)} m²`,
  })
  const studMeters = drywalls.reduce(
    (acc, wall) => acc + (Math.ceil(wall.length / s.studSpacing) + 1) * wall.height,
    0,
  )
  add({
    id: 'cw-profil',
    category: 'Alçıpan bölme duvar',
    name: 'C (CW) dikme profili',
    unit: 'm',
    quantity: studMeters,
    formula: `her duvarda (⌈uzunluk ÷ ${fmt(s.studSpacing)}⌉ + 1) dikme × duvar yüksekliği, toplam`,
  })
  add({
    id: 'uw-profil',
    category: 'Alçıpan bölme duvar',
    name: 'U (UW) taban ve tavan profili',
    unit: 'm',
    quantity: dwLength * 2,
    formula: `duvar uzunluğu ${fmt(dwLength)} m × 2 (alt + üst)`,
  })

  // --- Asma tavan ----------------------------------------------------------
  const ceilingArea = measurements.ceilings.reduce((acc, c) => acc + c.area, 0)
  const ceilingPerimeter = measurements.ceilings.reduce((acc, c) => acc + c.perimeter, 0)
  add({
    id: 'tavan-levha',
    category: 'Asma tavan',
    name: `Asma tavan alçıpan levha ${fmt(s.boardWidth)}×${fmt(s.boardHeight)} m`,
    unit: 'adet',
    quantity: ceilingArea / boardArea,
    formula: `tavan alanı ${fmt(ceilingArea)} m² ÷ levha ${fmt(boardArea)} m²`,
  })
  add({
    id: 'cd-profil',
    category: 'Asma tavan',
    name: 'CD 60 taşıyıcı profil',
    unit: 'm',
    quantity: ceilingArea / s.ceilingProfileSpacing,
    formula: `tavan alanı ${fmt(ceilingArea)} m² ÷ profil aralığı ${fmt(s.ceilingProfileSpacing)} m`,
  })
  add({
    id: 'ud-profil',
    category: 'Asma tavan',
    name: 'UD 28 çevre profili',
    unit: 'm',
    quantity: ceilingPerimeter,
    formula: `tavan çevresi ${fmt(ceilingPerimeter)} m`,
  })
  add({
    id: 'aski',
    category: 'Asma tavan',
    name: 'Tavan askı seti',
    unit: 'adet',
    quantity: ceilingArea / (s.ceilingProfileSpacing * s.ceilingHangerSpacing),
    formula: `tavan alanı ${fmt(ceilingArea)} m² ÷ (${fmt(s.ceilingProfileSpacing)} m × ${fmt(s.ceilingHangerSpacing)} m)`,
  })

  // --- Boya ve yalıtım -----------------------------------------------------
  let interiorFace = 0
  let exteriorFace = 0
  for (const wall of measurements.walls) {
    if (wall.wallType !== 'standard') continue
    for (const side of wall.faces) {
      if (isExterior(side)) exteriorFace += wall.netFaceArea
      else interiorFace += wall.netFaceArea
    }
  }
  const paintSurface = interiorFace + ceilingArea
  add({
    id: 'ic-boya',
    category: 'Boya',
    name: `İç cephe boyası (${s.paintCoats} kat)`,
    unit: 'L',
    quantity: (paintSurface * s.paintCoats) / s.paintCoverage,
    formula: `(iç duvar yüzü ${fmt(interiorFace)} m² + tavan ${fmt(ceilingArea)} m²) × ${s.paintCoats} kat ÷ ${fmt(s.paintCoverage)} m²/L`,
  })
  add({
    id: 'astar',
    category: 'Boya',
    name: 'Astar (tek kat)',
    unit: 'L',
    quantity: paintSurface / s.primerCoverage,
    formula: `boyanacak yüzey ${fmt(paintSurface)} m² ÷ ${fmt(s.primerCoverage)} m²/L`,
  })
  add({
    id: 'dis-boya',
    category: 'Boya',
    name: `Dış cephe boyası (${s.paintCoats} kat)`,
    unit: 'L',
    quantity: (exteriorFace * s.paintCoats) / s.paintCoverage,
    formula: `dış duvar yüzü ${fmt(exteriorFace)} m² × ${s.paintCoats} kat ÷ ${fmt(s.paintCoverage)} m²/L`,
  })
  add({
    id: 'mantolama',
    category: 'Yalıtım',
    name: 'Dış cephe ısı yalıtımı (mantolama levhası)',
    unit: 'm²',
    quantity: exteriorFace,
    formula: `dış duvar net yüzeyi ${fmt(exteriorFace)} m²`,
  })
  add({
    id: 'mantolama-dubel',
    category: 'Yalıtım',
    name: 'Yalıtım dübeli',
    unit: 'adet',
    quantity: exteriorFace * s.insulationAnchorsPerM2,
    formula: `${fmt(exteriorFace)} m² × ${s.insulationAnchorsPerM2} adet/m²`,
  })

  // --- Kagir duvar ---------------------------------------------------------
  const masonry = measurements.walls.filter(
    (wall) => wall.wallType === 'standard' && !isDrywall(wall, s),
  )
  const masonryFace = masonry.reduce((acc, wall) => acc + wall.netFaceArea, 0)
  const masonryVolume = masonry.reduce((acc, wall) => acc + wall.netVolume, 0)
  add({
    id: 'duvar-blok',
    category: 'Duvar',
    name: 'Duvar bloğu (gazbeton/tuğla)',
    unit: 'adet',
    quantity: masonryFace / s.blockFaceArea,
    formula: `kagir duvar net yüzeyi ${fmt(masonryFace)} m² ÷ blok yüzü ${fmt(s.blockFaceArea)} m²`,
  })
  add({
    id: 'duvar-hacim',
    category: 'Duvar',
    name: 'Kagir duvar hacmi',
    unit: 'm³',
    quantity: masonryVolume,
    formula: 'Σ net yüz alanı × duvar kalınlığı',
  })

  // --- Beton ---------------------------------------------------------------
  const concrete = measurements.slabs.reduce((acc, slab) => acc + slab.volume, 0)
  add({
    id: 'beton',
    category: 'Beton',
    name: 'Döşeme betonu',
    unit: 'm³',
    quantity: concrete,
    formula: 'Σ döşeme alanı × döşeme kalınlığı',
  })
  add({
    id: 'donati',
    category: 'Beton',
    name: 'Betonarme donatısı (yaklaşık)',
    unit: 'kg',
    quantity: concrete * s.rebarKgPerM3,
    formula: `${fmt(concrete)} m³ × ${s.rebarKgPerM3} kg/m³ (statik proje değildir)`,
  })

  // --- Zemin kaplaması ------------------------------------------------------
  const finishArea: Record<FloorFinish, number> = { seramik: 0, parke: 0, mermer: 0, yok: 0 }
  for (const room of measurements.rooms) {
    const finish = s.floorFinishByRoom[room.id] ?? s.defaultFloorFinish
    finishArea[finish] += room.floorArea
  }
  const finishNames: Record<Exclude<FloorFinish, 'yok'>, string> = {
    seramik: 'Seramik zemin kaplaması',
    parke: 'Parke zemin kaplaması',
    mermer: 'Mermer zemin kaplaması',
  }
  for (const finish of ['seramik', 'parke', 'mermer'] as const) {
    add({
      id: finish,
      category: 'Zemin kaplaması',
      name: finishNames[finish],
      unit: 'm²',
      quantity: finishArea[finish],
      formula: `"${finish}" seçili odaların zemin alanı toplamı ${fmt(finishArea[finish])} m²`,
    })
  }

  // --- Kapı ve pencere (PVC) -------------------------------------------------
  const windows = measurements.openings.filter((opening) => opening.kind === 'window')
  const doors = measurements.openings.filter((opening) => opening.kind === 'door')
  const windowPerimeter = windows.reduce((acc, w) => acc + w.perimeter, 0)
  const windowArea = windows.reduce((acc, w) => acc + w.area, 0)
  add({
    id: 'pencere-adet',
    category: 'Kapı ve pencere',
    name: 'Pencere',
    unit: 'adet',
    quantity: windows.length,
    formula: `sahnedeki pencere sayısı`,
  })
  add({
    id: 'kapi-adet',
    category: 'Kapı ve pencere',
    name: 'Kapı',
    unit: 'adet',
    quantity: doors.length,
    formula: `sahnedeki kapı sayısı`,
  })
  add({
    id: 'pvc-profil',
    category: 'Kapı ve pencere',
    name: 'PVC pencere kasa profili',
    unit: 'm',
    quantity: windowPerimeter,
    formula: `Σ 2 × (genişlik + yükseklik) = ${fmt(windowPerimeter)} m (kanat ve kayıt profili hariç)`,
  })
  add({
    id: 'galvaniz-sac',
    category: 'Kapı ve pencere',
    name: 'PVC profil içi galvanizli çelik destek sacı',
    unit: 'm',
    quantity: windowPerimeter,
    formula: `kasa profili boyu ${fmt(windowPerimeter)} m`,
  })
  add({
    id: 'cam',
    category: 'Kapı ve pencere',
    name: 'Pencere camı',
    unit: 'm²',
    quantity: windowArea,
    formula: `Σ genişlik × yükseklik = ${fmt(windowArea)} m² (çerçeve payı düşülmedi)`,
  })
  const curtainArea = measurements.walls
    .filter((wall) => wall.wallType === 'curtain')
    .reduce((acc, wall) => acc + wall.grossFaceArea, 0)
  add({
    id: 'cam-cephe',
    category: 'Kapı ve pencere',
    name: 'Cam cephe',
    unit: 'm²',
    quantity: curtainArea,
    formula: 'Σ cam cephe duvarı uzunluk × yükseklik',
  })

  const lines = drafts.map((draft): TakeoffLine => {
    const waste = s.waste[draft.id] ?? 0
    const raw = draft.quantity * (1 + waste)
    const orderQuantity = draft.unit === 'adet' ? Math.ceil(raw - 1e-9) : raw
    const unitPrice = s.unitPrice[draft.id] ?? 0
    const laborPrice = s.laborPrice[draft.id] ?? 0
    const materialCost = orderQuantity * unitPrice
    const laborCost = draft.quantity * laborPrice
    return {
      ...draft,
      waste,
      orderQuantity,
      unitPrice,
      laborPrice,
      materialCost,
      laborCost,
      total: materialCost + laborCost,
    }
  })

  const material = lines.reduce((acc, line) => acc + line.materialCost, 0)
  const labor = lines.reduce((acc, line) => acc + line.laborCost, 0)

  return {
    lines,
    totals: { material, labor, grand: material + labor },
    assumptions: [
      'Duvar alanları eksen uzunluğu × etkin yükseklik ile hesaplanır; köşe bindirmeleri düşülmez.',
      'Kapı ve pencere boşlukları bağlı oldukları duvarın her iki yüzünden düşülür.',
      `Kalınlığı ${fmt(s.drywallMaxThickness)} m ve altındaki standart duvarlar alçıpan bölme, kalın olanlar kagir duvar sayılır.`,
      'Yüzü "dış" olarak sınıflanmış duvar yüzleri dış cephe, diğerleri iç yüz kabul edilir.',
      'Zemin alanı, döşemeyle kanıtlanmışsa oda döşeme yüzeyinden, değilse oda taban alanından alınır.',
      'Fire yalnızca malzemeye uygulanır; işçilik net miktar üzerinden hesaplanır.',
      'Donatı miktarı kullanıcının verdiği kg/m³ oranıyla yaklaşık bulunur; statik hesap yerine geçmez.',
      'Birim fiyatlar kullanıcı tarafından girilir; uygulama piyasa fiyatı varsaymaz.',
    ],
  }
}

/** UTF-8 BOM'lu, noktalı virgülle ayrılmış CSV (Türkçe Excel ile doğrudan açılır). */
export function takeoffToCsv(estimate: TakeoffEstimate, currency = 'TRY'): string {
  const num = (value: number) =>
    value.toLocaleString('tr-TR', { useGrouping: false, maximumFractionDigits: 3 })
  const csvCell = (value: string) =>
    /[;"\n]/.test(value) ? `"${value.replace(/"/g, '""')}"` : value
  const header = [
    'Kategori',
    'Kalem',
    'Birim',
    'Net miktar',
    'Fire %',
    'Sipariş miktarı',
    `Birim fiyat (${currency})`,
    `İşçilik birim (${currency})`,
    `Malzeme (${currency})`,
    `İşçilik (${currency})`,
    `Toplam (${currency})`,
    'Formül',
  ]
  const rows = estimate.lines.map((line) => [
    line.category,
    line.name,
    line.unit,
    num(line.quantity),
    num(line.waste * 100),
    num(line.orderQuantity),
    num(line.unitPrice),
    num(line.laborPrice),
    num(line.materialCost),
    num(line.laborCost),
    num(line.total),
    line.formula,
  ])
  rows.push([
    '',
    'GENEL TOPLAM',
    '',
    '',
    '',
    '',
    '',
    '',
    num(estimate.totals.material),
    num(estimate.totals.labor),
    num(estimate.totals.grand),
    '',
  ])
  return `\uFEFF${[header, ...rows].map((row) => row.map((cell) => csvCell(String(cell))).join(';')).join('\n')}\n`
}
