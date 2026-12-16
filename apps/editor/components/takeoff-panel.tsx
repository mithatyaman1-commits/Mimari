'use client'

import {
  DEFAULT_TAKEOFF_SETTINGS,
  estimateTakeoff,
  type FloorFinish,
  measureTakeoff,
  type TakeoffEstimate,
  type TakeoffSettings,
  takeoffToCsv,
  useScene,
} from '@pascal-app/core'
import { ChevronDown, ChevronRight, Download, Printer } from 'lucide-react'
import { useParams } from 'next/navigation'
import { useDeferredValue, useEffect, useMemo, useState } from 'react'

const STORAGE_PREFIX = 'mimari.takeoff.'

const FINISH_LABELS: Record<FloorFinish, string> = {
  seramik: 'Seramik',
  parke: 'Parke',
  mermer: 'Mermer',
  yok: 'Kaplama yok',
}

function loadSettings(key: string): TakeoffSettings {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return DEFAULT_TAKEOFF_SETTINGS
    const saved = JSON.parse(raw) as Partial<TakeoffSettings>
    return {
      ...DEFAULT_TAKEOFF_SETTINGS,
      ...saved,
      waste: { ...DEFAULT_TAKEOFF_SETTINGS.waste, ...saved.waste },
      unitPrice: { ...saved.unitPrice },
      laborPrice: { ...saved.laborPrice },
      floorFinishByRoom: { ...saved.floorFinishByRoom },
    }
  } catch {
    return DEFAULT_TAKEOFF_SETTINGS
  }
}

const qty = (value: number) =>
  value.toLocaleString('tr-TR', { maximumFractionDigits: value < 10 ? 2 : 1 })

function money(value: number, currency: string) {
  try {
    return value.toLocaleString('tr-TR', { style: 'currency', currency, maximumFractionDigits: 2 })
  } catch {
    return `${value.toLocaleString('tr-TR', { maximumFractionDigits: 2 })} ${currency}`
  }
}

function parseNumber(text: string): number {
  const value = Number.parseFloat(text.replace(/\./g, '').replace(',', '.'))
  return Number.isFinite(value) && value >= 0 ? value : 0
}

function NumberField({
  value,
  onChange,
  className,
  title,
}: {
  value: number
  onChange: (value: number) => void
  className?: string
  title?: string
}) {
  const [text, setText] = useState(() => (value ? String(value).replace('.', ',') : ''))
  useEffect(() => {
    if (parseNumber(text) !== value) setText(value ? String(value).replace('.', ',') : '')
    // biome-ignore lint/correctness/useExhaustiveDependencies: sync only when the stored value moves
  }, [value])
  return (
    <input
      className={`h-7 rounded-md border border-border/60 bg-background px-1.5 text-right text-xs tabular-nums outline-none focus:border-primary ${className ?? 'w-20'}`}
      inputMode="decimal"
      onBlur={() => onChange(parseNumber(text))}
      onChange={(event) => setText(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === 'Enter') (event.target as HTMLInputElement).blur()
      }}
      placeholder="0"
      title={title}
      value={text}
    />
  )
}

function Section({
  title,
  children,
  defaultOpen = true,
}: {
  title: string
  children: React.ReactNode
  defaultOpen?: boolean
}) {
  const [open, setOpen] = useState(defaultOpen)
  return (
    <section className="border-border/50 border-b py-2">
      <button
        className="flex w-full items-center gap-1 py-1 font-medium text-sm"
        onClick={() => setOpen((value) => !value)}
        type="button"
      >
        {open ? <ChevronDown className="h-4 w-4" /> : <ChevronRight className="h-4 w-4" />}
        {title}
      </button>
      {open && <div className="pt-1">{children}</div>}
    </section>
  )
}

function download(name: string, content: string, type: string) {
  const url = URL.createObjectURL(new Blob([content], { type }))
  const link = document.createElement('a')
  link.href = url
  link.download = name
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}

function escapeHtml(text: string) {
  return text.replace(
    /[&<>"]/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!,
  )
}

function printQuote(estimate: TakeoffEstimate, currency: string, title: string) {
  const rows = estimate.lines
    .map(
      (line) => `<tr><td>${escapeHtml(line.category)}</td><td>${escapeHtml(line.name)}</td>
<td class="n">${qty(line.orderQuantity)} ${line.unit}</td><td class="n">${money(line.unitPrice, currency)}</td>
<td class="n">${money(line.laborPrice, currency)}</td><td class="n">${money(line.total, currency)}</td></tr>`,
    )
    .join('')
  const date = new Date().toLocaleDateString('tr-TR')
  const html = `<!DOCTYPE html><html lang="tr"><head><meta charset="utf-8"><title>${escapeHtml(title)} - Teklif</title>
<style>body{font:12px/1.4 system-ui,sans-serif;margin:32px;color:#111}h1{font-size:20px;margin:0 0 4px}
table{width:100%;border-collapse:collapse;margin-top:16px}th,td{border-bottom:1px solid #ddd;padding:6px 4px;text-align:left}
th{background:#f4f4f4}.n{text-align:right;white-space:nowrap}tfoot td{font-weight:600}ul{color:#555;font-size:11px}</style></head>
<body><h1>Malzeme ve Maliyet Teklifi</h1><div>Proje: ${escapeHtml(title)} · Tarih: ${date}</div>
<table><thead><tr><th>Kategori</th><th>Kalem</th><th class="n">Miktar (fire dahil)</th><th class="n">Birim fiyat</th><th class="n">İşçilik birim</th><th class="n">Toplam</th></tr></thead>
<tbody>${rows}</tbody><tfoot>
<tr><td colspan="5">Malzeme toplamı</td><td class="n">${money(estimate.totals.material, currency)}</td></tr>
<tr><td colspan="5">İşçilik toplamı</td><td class="n">${money(estimate.totals.labor, currency)}</td></tr>
<tr><td colspan="5">GENEL TOPLAM</td><td class="n">${money(estimate.totals.grand, currency)}</td></tr></tfoot></table>
<h3>Varsayımlar</h3><ul>${estimate.assumptions.map((a) => `<li>${escapeHtml(a)}</li>`).join('')}</ul>
<script>window.onload=()=>window.print()</script></body></html>`
  const win = window.open('', '_blank')
  if (!win) return
  win.document.open()
  win.document.write(html)
  win.document.close()
}

/**
 * Metraj ve maliyet paneli: sahne grafiğinden malzeme miktarlarını hesaplar,
 * kullanıcının birim fiyat, işçilik ve fire oranlarıyla maliyet tablosu ve
 * yazdırılabilir teklif üretir. Ayarlar projeye özel olarak tarayıcıda saklanır.
 */
export function TakeoffPanel() {
  const params = useParams<{ id?: string }>()
  const storageKey = `${STORAGE_PREFIX}${params?.id ?? 'default'}`
  const nodes = useScene((state) => state.nodes)
  const deferredNodes = useDeferredValue(nodes)
  const [settings, setSettings] = useState<TakeoffSettings>(DEFAULT_TAKEOFF_SETTINGS)
  const [loaded, setLoaded] = useState(false)
  const [openFormula, setOpenFormula] = useState<string | null>(null)

  useEffect(() => {
    setSettings(loadSettings(storageKey))
    setLoaded(true)
  }, [storageKey])

  useEffect(() => {
    if (loaded) window.localStorage.setItem(storageKey, JSON.stringify(settings))
  }, [loaded, settings, storageKey])

  const measurements = useMemo(() => measureTakeoff(deferredNodes), [deferredNodes])
  const estimate = useMemo(() => estimateTakeoff(measurements, settings), [measurements, settings])

  const update = (patch: Partial<TakeoffSettings>) => setSettings((s) => ({ ...s, ...patch }))
  const setPrice = (field: 'unitPrice' | 'laborPrice' | 'waste', id: string, value: number) =>
    setSettings((s) => ({ ...s, [field]: { ...s[field], [id]: value } }))

  const levelName = new Map(measurements.levels.map((level) => [level.id, level.name]))
  const categories = [...new Set(estimate.lines.map((line) => line.category))]
  const title = typeof document !== 'undefined' ? document.title : 'Proje'

  return (
    <div className="flex h-full flex-col overflow-y-auto px-3 pb-6 text-sm">
      <div className="border-border/50 border-b py-3">
        <div className="font-semibold text-base">Metraj ve maliyet</div>
        <div className="mt-1 text-muted-foreground text-xs">
          Miktarlar sahnedeki duvar, döşeme, tavan, oda, kapı ve pencerelerden anlık hesaplanır.
          Birim fiyatları siz girersiniz.
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-center">
          <div className="rounded-lg bg-sidebar-accent p-2">
            <div className="text-muted-foreground text-[11px]">Malzeme</div>
            <div className="font-semibold text-xs tabular-nums">
              {money(estimate.totals.material, settings.currency)}
            </div>
          </div>
          <div className="rounded-lg bg-sidebar-accent p-2">
            <div className="text-muted-foreground text-[11px]">İşçilik</div>
            <div className="font-semibold text-xs tabular-nums">
              {money(estimate.totals.labor, settings.currency)}
            </div>
          </div>
          <div className="rounded-lg bg-primary/15 p-2">
            <div className="text-muted-foreground text-[11px]">Toplam</div>
            <div className="font-semibold text-xs tabular-nums">
              {money(estimate.totals.grand, settings.currency)}
            </div>
          </div>
        </div>
        <div className="mt-3 flex gap-2">
          <button
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border/60 py-1.5 text-xs hover:bg-sidebar-accent disabled:opacity-40"
            disabled={estimate.lines.length === 0}
            onClick={() =>
              download(
                'metraj.csv',
                takeoffToCsv(estimate, settings.currency),
                'text/csv;charset=utf-8',
              )
            }
            type="button"
          >
            <Download className="h-3.5 w-3.5" /> CSV indir
          </button>
          <button
            className="flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-border/60 py-1.5 text-xs hover:bg-sidebar-accent disabled:opacity-40"
            disabled={estimate.lines.length === 0}
            onClick={() => printQuote(estimate, settings.currency, title)}
            type="button"
          >
            <Printer className="h-3.5 w-3.5" /> Teklif yazdır
          </button>
        </div>
      </div>

      {estimate.lines.length === 0 ? (
        <div className="py-6 text-center text-muted-foreground text-xs">
          Henüz ölçülecek yapı elemanı yok. Yapı sekmesinden oda, duvar veya döşeme ekleyin.
        </div>
      ) : (
        categories.map((category) => (
          <Section key={category} title={category}>
            <div className="flex flex-col gap-2">
              {estimate.lines
                .filter((line) => line.category === category)
                .map((line) => (
                  <div className="rounded-lg border border-border/40 p-2" key={line.id}>
                    <button
                      className="flex w-full items-baseline justify-between gap-2 text-left"
                      onClick={() => setOpenFormula((id) => (id === line.id ? null : line.id))}
                      title="Hesap formülünü göster"
                      type="button"
                    >
                      <span className="text-xs">{line.name}</span>
                      <span className="whitespace-nowrap font-medium text-xs tabular-nums">
                        {qty(line.quantity)} {line.unit}
                      </span>
                    </button>
                    {openFormula === line.id && (
                      <div className="mt-1 rounded bg-sidebar-accent px-2 py-1 font-mono text-[11px] text-muted-foreground">
                        {line.formula}
                        <br />
                        sipariş = {qty(line.quantity)} × (1 + {qty(line.waste * 100)}% fire) ={' '}
                        {qty(line.orderQuantity)} {line.unit}
                      </div>
                    )}
                    <div className="mt-1.5 flex items-center justify-between gap-1 text-[11px] text-muted-foreground">
                      <label className="flex items-center gap-1">
                        Fire %
                        <NumberField
                          className="w-11"
                          onChange={(v) => setPrice('waste', line.id, v / 100)}
                          value={Math.round(line.waste * 1000) / 10}
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        Birim
                        <NumberField
                          className="w-16"
                          onChange={(v) => setPrice('unitPrice', line.id, v)}
                          title={`${settings.currency} / ${line.unit}`}
                          value={line.unitPrice}
                        />
                      </label>
                      <label className="flex items-center gap-1">
                        İşçilik
                        <NumberField
                          className="w-14"
                          onChange={(v) => setPrice('laborPrice', line.id, v)}
                          title={`${settings.currency} / ${line.unit}`}
                          value={line.laborPrice}
                        />
                      </label>
                    </div>
                    {line.total > 0 && (
                      <div className="mt-1 text-right font-medium text-xs tabular-nums">
                        {money(line.total, settings.currency)}
                      </div>
                    )}
                  </div>
                ))}
            </div>
          </Section>
        ))
      )}

      {measurements.rooms.length > 0 && (
        <Section defaultOpen={false} title="Oda zemin kaplamaları">
          <div className="flex flex-col gap-1.5">
            {measurements.rooms.map((room) => (
              <label className="flex items-center justify-between gap-2 text-xs" key={room.id}>
                <span className="truncate">
                  {room.name}
                  <span className="text-muted-foreground">
                    {' '}
                    · {qty(room.floorArea)} m²
                    {room.levelId && levelName.get(room.levelId)
                      ? ` · ${levelName.get(room.levelId)}`
                      : ''}
                  </span>
                </span>
                <select
                  className="h-7 rounded-md border border-border/60 bg-background px-1 text-xs"
                  onChange={(event) =>
                    update({
                      floorFinishByRoom: {
                        ...settings.floorFinishByRoom,
                        [room.id]: event.target.value as FloorFinish,
                      },
                    })
                  }
                  value={settings.floorFinishByRoom[room.id] ?? settings.defaultFloorFinish}
                >
                  {(Object.keys(FINISH_LABELS) as FloorFinish[]).map((finish) => (
                    <option key={finish} value={finish}>
                      {FINISH_LABELS[finish]}
                    </option>
                  ))}
                </select>
              </label>
            ))}
          </div>
        </Section>
      )}

      <Section defaultOpen={false} title="Hesap ayarları">
        <div className="flex flex-col gap-1.5 text-xs">
          {(
            [
              ['drywallMaxThickness', 'Alçıpan bölme sayılacak en kalın duvar (m)'],
              ['boardWidth', 'Alçıpan levha eni (m)'],
              ['boardHeight', 'Alçıpan levha boyu (m)'],
              ['studSpacing', 'CW dikme aralığı (m)'],
              ['boardLayersPerFace', 'Bölme duvarda yüz başına levha katı'],
              ['ceilingProfileSpacing', 'Asma tavan CD profil aralığı (m)'],
              ['ceilingHangerSpacing', 'Asma tavan askı aralığı (m)'],
              ['paintCoats', 'Boya kat sayısı'],
              ['paintCoverage', 'Boya örtme (m²/L, kat başına)'],
              ['primerCoverage', 'Astar örtme (m²/L)'],
              ['blockFaceArea', 'Duvar bloğu ön yüz alanı (m²)'],
              ['rebarKgPerM3', 'Donatı oranı (kg/m³, yaklaşık)'],
              ['insulationAnchorsPerM2', 'Yalıtım dübeli (adet/m²)'],
            ] as const
          ).map(([key, label]) => (
            <label className="flex items-center justify-between gap-2" key={key}>
              <span>{label}</span>
              <NumberField
                onChange={(value) => {
                  if (value > 0 || key === 'rebarKgPerM3' || key === 'insulationAnchorsPerM2')
                    update({ [key]: value } as Partial<TakeoffSettings>)
                }}
                value={settings[key]}
              />
            </label>
          ))}
          <label className="flex items-center justify-between gap-2">
            <span>Varsayılan zemin kaplaması</span>
            <select
              className="h-7 rounded-md border border-border/60 bg-background px-1 text-xs"
              onChange={(event) =>
                update({ defaultFloorFinish: event.target.value as FloorFinish })
              }
              value={settings.defaultFloorFinish}
            >
              {(Object.keys(FINISH_LABELS) as FloorFinish[]).map((finish) => (
                <option key={finish} value={finish}>
                  {FINISH_LABELS[finish]}
                </option>
              ))}
            </select>
          </label>
          <label className="flex items-center justify-between gap-2">
            <span>Para birimi (ISO kodu)</span>
            <input
              className="h-7 w-20 rounded-md border border-border/60 bg-background px-1.5 text-right text-xs uppercase"
              maxLength={3}
              onChange={(event) => {
                const code = event.target.value.toUpperCase()
                if (/^[A-Z]{3}$/.test(code)) update({ currency: code })
              }}
              defaultValue={settings.currency}
            />
          </label>
          <button
            className="mt-1 self-start rounded-md border border-border/60 px-2 py-1 hover:bg-sidebar-accent"
            onClick={() => setSettings(DEFAULT_TAKEOFF_SETTINGS)}
            type="button"
          >
            Varsayılanlara dön
          </button>
        </div>
      </Section>

      <Section defaultOpen={false} title="Varsayımlar">
        <ul className="list-disc space-y-1 pl-4 text-muted-foreground text-xs">
          {estimate.assumptions.map((assumption) => (
            <li key={assumption}>{assumption}</li>
          ))}
        </ul>
      </Section>
    </div>
  )
}
