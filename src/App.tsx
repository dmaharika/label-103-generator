import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { GuestInput } from './components/GuestInput'
import { SheetPreview } from './components/Preview'
import { PaperPanel, QrPanel, TextPanel } from './components/SettingsPanels'
import { Button, Card } from './components/ui'
import { guestsFromText } from './lib/guests'
import { layoutPages, type TextMetrics } from './lib/layout'
import { downloadBytes, generatePdf, generateTestPdf, getMetrics } from './lib/pdf'
import { labelsPerSheet, loadSettings, saveSettings, validatePaper, type Settings } from './lib/settings'

const LIST_KEY = 'label-103-daftar-v1'

function loadList(): string {
  try {
    return localStorage.getItem(LIST_KEY) ?? ''
  } catch {
    return ''
  }
}

export default function App() {
  const [settings, setSettings] = useState<Settings>(loadSettings)
  const [text, setText] = useState(loadList)
  const [startSlot, setStartSlot] = useState(0)
  const [showOutlines, setShowOutlines] = useState(false)
  const [pageIndex, setPageIndex] = useState(0)
  const [metrics, setMetrics] = useState<{ family: string; value: TextMetrics } | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => saveSettings(settings), [settings])
  useEffect(() => {
    try {
      localStorage.setItem(LIST_KEY, text)
    } catch {
      // abaikan: daftar tetap ada selama halaman terbuka
    }
  }, [text])

  const family = settings.text.fontFamily
  useEffect(() => {
    let active = true
    void getMetrics(family).then((value) => active && setMetrics({ family, value }))
    return () => {
      active = false
    }
  }, [family])

  const guests = useMemo(() => guestsFromText(text), [text])
  const perSheet = labelsPerSheet(settings.paper)
  const start = Math.min(startSlot, perSheet - 1)
  const pages = useMemo(
    () => (metrics ? layoutPages(guests, settings, metrics.value, start) : []),
    [guests, settings, metrics, start],
  )
  const linkCount = useMemo(() => guests.filter((g) => g.link).length, [guests])
  const pageCount = Math.max(1, pages.length)
  const currentPage = Math.min(pageIndex, pageCount - 1)
  const overflowNames = pages.flatMap((p) => p.labels.filter((l) => l.overflow).map((l) => guests[l.guestIndex].name))
  const paperIssues = validatePaper(settings.paper)

  async function run(task: () => Promise<void>) {
    setBusy(true)
    setError(null)
    try {
      await task()
    } catch (e) {
      console.error(e)
      setError('PDF gagal dibuat. Periksa kembali pengaturan ukuran kertas.')
    } finally {
      setBusy(false)
    }
  }

  const download = () =>
    run(async () => {
      const bytes = await generatePdf(guests, settings, { startSlot: start, showOutlines })
      downloadBytes(bytes, `label-undangan-103-${guests.length}-nama.pdf`)
    })

  const downloadTest = () =>
    run(async () => downloadBytes(await generateTestPdf(settings), 'uji-cetak-label-103.pdf'))

  return (
    <div className="min-h-screen bg-stone-100 text-stone-900">
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-4 sm:px-6">
          <img src="/favicon.svg" alt="" className="size-9" />
          <div>
            <h1 className="text-lg leading-tight font-bold text-stone-900">Label Undangan 103</h1>
            <p className="text-xs text-stone-500">Buat PDF label nama tamu siap cetak untuk kertas label 103 (32 × 64 mm)</p>
          </div>
        </div>
      </header>

      <main className="mx-auto grid max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,440px)]">
        <div className="space-y-6">
          <GuestInput text={text} onTextChange={setText} guestCount={guests.length} />
          <PaperPanel paper={settings.paper} onChange={(paper) => setSettings((s) => ({ ...s, paper }))} onTestPrint={downloadTest} />
          <TextPanel text={settings.text} onChange={(t) => setSettings((s) => ({ ...s, text: t }))} />
          <QrPanel qr={settings.qr} onChange={(qr) => setSettings((s) => ({ ...s, qr }))} linkCount={linkCount} guestCount={guests.length} />
        </div>

        <aside className="space-y-6 lg:sticky lg:top-6 lg:self-start">
          <Card
            title="Pratinjau"
            actions={
              pageCount > 1 && (
                <div className="flex items-center gap-1 text-sm text-stone-600">
                  <PagerButton label="Lembar sebelumnya" disabled={currentPage === 0} onClick={() => setPageIndex(currentPage - 1)}>
                    ‹
                  </PagerButton>
                  <span className="min-w-20 text-center tabular-nums">
                    {currentPage + 1} / {pageCount}
                  </span>
                  <PagerButton label="Lembar berikutnya" disabled={currentPage >= pageCount - 1} onClick={() => setPageIndex(currentPage + 1)}>
                    ›
                  </PagerButton>
                </div>
              )
            }
          >
            <div className="rounded-xl bg-stone-200/70 p-4 sm:p-6">
              <div className="mx-auto max-w-[340px]">
                <SheetPreview
                  page={pages[currentPage]}
                  settings={settings}
                  pageIndex={currentPage}
                  startSlot={start}
                  onSlotClick={setStartSlot}
                />
              </div>
            </div>
            {guests.length === 0 && (
              <p className="mt-3 text-center text-sm text-stone-500">Isi daftar tamu untuk melihat pratinjau label.</p>
            )}
          </Card>

          <Card step={5} title="Unduh PDF">
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1 block text-xs font-medium text-stone-600">Mulai dari label ke-</span>
                <select
                  className="w-full rounded-lg border border-stone-300 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-teal-600"
                  value={start}
                  onChange={(e) => setStartSlot(Number(e.target.value))}
                >
                  {Array.from({ length: perSheet }, (_, i) => (
                    <option key={i} value={i}>
                      {i + 1}
                      {i === 0 ? ' (lembar baru)' : ''}
                    </option>
                  ))}
                </select>
              </label>
              <div className="rounded-lg bg-stone-50 px-3 py-2">
                <p className="text-xs text-stone-500">Total</p>
                <p className="text-sm font-semibold tabular-nums">
                  {guests.length} label · {guests.length ? pages.length : 0} lembar
                </p>
              </div>
            </div>
            <p className="mt-1.5 text-[11px] leading-snug text-stone-400">
              Untuk lembar yang sebagian labelnya sudah terpakai. Bisa juga klik label di pratinjau lembar pertama.
            </p>

            <label className="mt-3 flex items-center gap-2 text-sm text-stone-700">
              <input
                type="checkbox"
                className="size-4 accent-teal-700"
                checked={showOutlines}
                onChange={(e) => setShowOutlines(e.target.checked)}
              />
              Cetak garis tepi label (untuk uji di kertas biasa)
            </label>

            {overflowNames.length > 0 && (
              <div className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                <p className="font-medium">{overflowNames.length} nama terlalu panjang dan mungkin terpotong:</p>
                <p className="mt-0.5 line-clamp-2">{overflowNames.join(', ')}</p>
              </div>
            )}
            {paperIssues.length > 0 && (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
                Susunan label melebihi ukuran kertas. Periksa langkah 2.
              </p>
            )}
            {error && <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">{error}</p>}

            <div className="mt-4 grid">
              <Button variant="primary" onClick={download} disabled={busy || guests.length === 0}>
                {busy ? 'Membuat PDF…' : 'Unduh PDF Label'}
              </Button>
            </div>

            <div className="mt-4 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2.5 text-xs leading-relaxed text-teal-900">
              <p className="font-semibold">Saat mencetak:</p>
              <ul className="mt-1 list-disc space-y-0.5 pl-4">
                <li>
                  Pilih skala <b>Actual size / Ukuran sebenarnya / 100%</b>, jangan "Fit to page".
                </li>
                <li>
                  Atur ukuran kertas printer ke ukuran custom{' '}
                  <b className="tabular-nums">
                    {settings.paper.paperWidth} × {settings.paper.paperHeight} mm
                  </b>
                  .
                </li>
                <li>Uji dulu di kertas biasa sebelum memakai lembar label.</li>
              </ul>
            </div>
          </Card>

          <p className="px-2 text-center text-[11px] text-stone-400">
            Semua data diproses di browser Anda dan tidak dikirim ke server mana pun.
          </p>
        </aside>
      </main>
    </div>
  )
}

function PagerButton({ children, label, disabled, onClick }: {
  children: ReactNode
  label: string
  disabled: boolean
  onClick: () => void
}) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-7 place-items-center rounded-md text-lg leading-none hover:bg-stone-100 disabled:text-stone-300 disabled:hover:bg-transparent"
    >
      {children}
    </button>
  )
}
