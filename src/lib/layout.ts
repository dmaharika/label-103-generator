import { LINE_BREAK, type Guest } from './guests'
import { labelsPerSheet, type Settings } from './settings'

export const PT_PER_MM = 72 / 25.4

/** Pengukur lebar teks. Diisi dari metrik font PDF agar preview sama dengan hasil cetak. */
export interface TextMetrics {
  /** Lebar teks dalam pt. */
  widthOf(text: string, sizePt: number, bold: boolean): number
  /** Ganti karakter yang tidak bisa dicetak font PDF standar. */
  sanitize(text: string): string
}

export interface PlacedLine {
  text: string
  sizePt: number
  bold: boolean
  /** Posisi dalam mm dari tepi kiri-atas kertas. */
  x: number
  baselineY: number
  width: number
  /** Titik tengah horizontal label, untuk teks rata tengah. */
  centerX: number
}

export interface PlacedLabel {
  slot: number
  x: number
  y: number
  width: number
  height: number
  guestIndex: number
  lines: PlacedLine[]
  /** True bila teks tetap tidak muat meski sudah diperkecil sampai batas minimum. */
  overflow: boolean
}

export interface Page {
  labels: PlacedLabel[]
}

const MIN_FONT_PT = 5
const CAP_HEIGHT = 0.7

interface Block {
  lines: string[]
  sizePt: number
  bold: boolean
}

/** Pecah teks menjadi 2 baris dengan potongan yang paling seimbang. */
function splitBalanced(text: string, widthOf: (t: string) => number): string[] {
  const words = text.split(' ')
  if (words.length < 2) return [text]
  let best: string[] = [text]
  let bestWidth = Infinity
  for (let i = 1; i < words.length; i++) {
    const a = words.slice(0, i).join(' ')
    const b = words.slice(i).join(' ')
    const w = Math.max(widthOf(a), widthOf(b))
    if (w < bestWidth) {
      bestWidth = w
      best = [a, b]
    }
  }
  return best
}

/** Cari ukuran font terbesar (≤ maxSize) agar teks muat dalam lebar, boleh 1–2 baris. */
function fitText(
  text: string,
  maxSize: number,
  bold: boolean,
  maxWidthPt: number,
  metrics: TextMetrics,
  maxLines: number,
): { block: Block; fits: boolean } {
  for (let size = maxSize; size >= MIN_FONT_PT; size = Math.round((size - 0.25) * 100) / 100) {
    const widthOf = (t: string) => metrics.widthOf(t, size, bold)
    if (widthOf(text) <= maxWidthPt) return { block: { lines: [text], sizePt: size, bold }, fits: true }
    if (maxLines >= 2) {
      const lines = splitBalanced(text, widthOf)
      if (lines.length === 2 && Math.max(...lines.map(widthOf)) <= maxWidthPt) {
        return { block: { lines, sizePt: size, bold }, fits: true }
      }
    }
  }
  const widthOf = (t: string) => metrics.widthOf(t, MIN_FONT_PT, bold)
  const lines = maxLines >= 2 ? splitBalanced(text, widthOf) : [text]
  return { block: { lines, sizePt: MIN_FONT_PT, bold }, fits: false }
}

/** Pecah teks di tanda pindah baris; bagian kosong diabaikan. */
export function splitLines(text: string): string[] {
  return text
    .split(LINE_BREAK)
    .map((part) => part.trim())
    .filter(Boolean)
}

/** Sesuaikan beberapa teks sekaligus dengan satu ukuran font yang sama (yang terkecil). */
function fitGroup(
  texts: string[],
  maxSize: number,
  bold: boolean,
  maxWidthPt: number,
  metrics: TextMetrics,
): { blocks: Block[]; fits: boolean; sizePt: number } {
  if (texts.length === 0) return { blocks: [], fits: true, sizePt: maxSize }
  const first = texts.map((t) => fitText(t, maxSize, bold, maxWidthPt, metrics, 2))
  const size = Math.min(...first.map((f) => f.block.sizePt))
  const fitted = size === maxSize ? first : texts.map((t) => fitText(t, size, bold, maxWidthPt, metrics, 2))
  return { blocks: fitted.map((f) => f.block), fits: fitted.every((f) => f.fits), sizePt: size }
}

/** Susun teks satu label (Nama / [baris tambahan] / di / Lokasi) di dalam kotak label. */
export function layoutLabelText(
  guest: Guest,
  box: { x: number; y: number; width: number; height: number },
  settings: Settings,
  metrics: TextMetrics,
): { lines: PlacedLine[]; overflow: boolean } {
  const t = settings.text
  const pad = Math.max(0, Math.min(t.padding, box.width / 2 - 1, box.height / 2 - 1))
  const innerWidth = box.width - pad * 2
  const innerHeight = box.height - pad * 2
  const maxWidthPt = innerWidth * PT_PER_MM
  const spacing = Math.max(1, t.lineSpacing)

  const [name = '', ...extraLines] = splitLines(metrics.sanitize(guest.name))
  const locationLines = splitLines(metrics.sanitize(guest.location))
  if (locationLines.length === 0) locationLines.push(metrics.sanitize(t.defaultLocation))
  const middle = metrics.sanitize(t.middleText).trim()
  const sameStyle = t.extraLineStyle === 'same'

  let blocks: Block[] = []
  let fits = true

  // Perkecil semua ukuran bersama-sama sampai tinggi totalnya muat di label.
  for (let scale = 1; scale >= 0.3; scale = Math.round((scale - 0.05) * 100) / 100) {
    // Gaya "sama seperti nama": semua baris nama memakai satu ukuran yang sama.
    const nameFit = fitGroup(sameStyle ? [name, ...extraLines] : [name], t.nameSize * scale, t.nameBold, maxWidthPt, metrics)
    // Bila nama harus diperkecil, baris lain ikut mengecil sebanding agar tetap seimbang.
    const ratio = nameFit.sizePt / t.nameSize
    const sized = (size: number) => Math.max(MIN_FONT_PT, size * ratio)
    const extraFit = sameStyle
      ? null
      : fitGroup(extraLines, sized(t.extraLineSize), false, maxWidthPt, metrics)
    const middleFit = middle ? fitText(middle, sized(t.middleSize), false, maxWidthPt, metrics, 1) : null
    const locationFit = fitGroup(locationLines, sized(t.locationSize), false, maxWidthPt, metrics)
    blocks = [
      ...nameFit.blocks,
      ...(extraFit?.blocks ?? []),
      ...(middleFit ? [middleFit.block] : []),
      ...locationFit.blocks,
    ]
    fits = nameFit.fits && (extraFit?.fits ?? true) && (middleFit?.fits ?? true) && locationFit.fits
    if (blockHeightMm(blocks, spacing) <= innerHeight) break
  }

  const totalHeight = blockHeightMm(blocks, spacing)
  const overflow = !fits || totalHeight > innerHeight + 0.01
  const centerX = box.x + box.width / 2
  let cursor = box.y + pad + (innerHeight - totalHeight) / 2

  const lines: PlacedLine[] = []
  for (const block of blocks) {
    const lineHeight = (block.sizePt * spacing) / PT_PER_MM
    for (const text of block.lines) {
      const width = metrics.widthOf(text, block.sizePt, block.bold) / PT_PER_MM
      const x = t.align === 'center' ? centerX - width / 2 : box.x + pad
      const baselineY = cursor + lineHeight / 2 + (block.sizePt * CAP_HEIGHT) / 2 / PT_PER_MM
      lines.push({ text, sizePt: block.sizePt, bold: block.bold, x, baselineY, width, centerX })
      cursor += lineHeight
    }
  }
  return { lines, overflow }
}

function blockHeightMm(blocks: Block[], spacing: number): number {
  return blocks.reduce((sum, b) => sum + (b.lines.length * b.sizePt * spacing) / PT_PER_MM, 0)
}

/** Posisi kotak label untuk nomor slot tertentu (0-based) pada satu lembar. */
export function slotBox(slot: number, settings: Settings) {
  const p = settings.paper
  const col = slot % p.columns
  const row = Math.floor(slot / p.columns)
  return {
    x: p.offsetX + p.marginLeft + col * (p.labelWidth + p.gapX),
    y: p.offsetY + p.marginTop + row * (p.labelHeight + p.gapY),
    width: p.labelWidth,
    height: p.labelHeight,
  }
}

/**
 * Bagi daftar tamu ke halaman-halaman.
 * @param startSlot posisi label pertama di lembar pertama (0-based), untuk lembar yang sebagian sudah terpakai.
 */
export function layoutPages(
  guests: Guest[],
  settings: Settings,
  metrics: TextMetrics,
  startSlot = 0,
): Page[] {
  const perSheet = labelsPerSheet(settings.paper)
  const start = Math.max(0, Math.min(startSlot, perSheet - 1))
  const pages: Page[] = []

  guests.forEach((guest, guestIndex) => {
    const position = start + guestIndex
    const pageIndex = Math.floor(position / perSheet)
    const slot = position % perSheet
    while (pages.length <= pageIndex) pages.push({ labels: [] })
    const box = slotBox(slot, settings)
    const { lines, overflow } = layoutLabelText(guest, box, settings, metrics)
    pages[pageIndex].labels.push({ slot, ...box, guestIndex, lines, overflow })
  })

  return pages
}
