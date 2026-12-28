import { LINE_BREAK, linkLabel, linkUrl, type Guest } from './guests'
import { qrShape } from './qr'
import { labelsPerSheet, type LinkAlign, type Settings } from './settings'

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
  /** Posisi tepi kiri teks dalam mm dari tepi kiri-atas kertas. */
  x: number
  baselineY: number
  width: number
  align: LinkAlign
  /** Titik acuan horizontal sesuai perataan: tepi kiri, titik tengah, atau tepi kanan. */
  anchorX: number
}

export interface PlacedQr {
  /** Posisi kiri-atas dan sisi QR dalam mm dari tepi kiri-atas kertas. */
  x: number
  y: number
  size: number
  path: string
  modules: number
}

export interface PlacedLabel {
  slot: number
  x: number
  y: number
  width: number
  height: number
  guestIndex: number
  lines: PlacedLine[]
  qr: PlacedQr | null
  /** True bila teks tetap tidak muat meski sudah diperkecil sampai batas minimum. */
  overflow: boolean
}

export interface Page {
  labels: PlacedLabel[]
}

const MIN_FONT_PT = 5
const MIN_LINK_PT = 4
const CAP_HEIGHT = 0.7
const LINK_LINE_SPACING = 1.15
/** Jarak antara teks link dan isi label di atasnya (mm). */
const LINK_GAP = 0.8
/** Jarak antara QR code dan teks (mm); sekaligus menjadi quiet zone QR. */
const QR_GAP = 2

interface Rect {
  x: number
  y: number
  width: number
  height: number
}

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

/** Pecah link (tanpa spasi) menjadi 2 baris, sebisa mungkin setelah tanda / ? & = - _ . */
function breakUrl(text: string, widthOf: (t: string) => number, maxWidthPt: number): string[] {
  let cut = 0
  while (cut < text.length && widthOf(text.slice(0, cut + 1)) <= maxWidthPt) cut++
  if (cut >= text.length) return [text]
  const separator = Math.max(...['/', '?', '&', '=', '-', '_', '.'].map((c) => text.lastIndexOf(c, cut - 1)))
  const at = separator + 1 > cut * 0.5 ? separator + 1 : Math.max(1, cut)
  return [text.slice(0, at), text.slice(at)]
}

/** Teks link sebesar mungkin (≤ maxSize) dalam 1–2 baris. */
function fitLink(text: string, maxSize: number, maxWidthPt: number, metrics: TextMetrics): { block: Block; fits: boolean } {
  let lines: string[] = [text]
  for (let size = maxSize; size >= MIN_LINK_PT; size = Math.round((size - 0.25) * 100) / 100) {
    const widthOf = (t: string) => metrics.widthOf(t, size, false)
    lines = breakUrl(text, widthOf, maxWidthPt)
    if (lines.length <= 2 && lines.every((l) => widthOf(l) <= maxWidthPt)) {
      return { block: { lines, sizePt: size, bold: false }, fits: true }
    }
  }
  return { block: { lines: lines.slice(0, 2), sizePt: MIN_LINK_PT, bold: false }, fits: false }
}

/**
 * Susun satu label: teks (Nama / [baris tambahan] / di / Lokasi), lalu bila tamu punya link,
 * QR code di samping teks dan teks link kecil di bagian bawah (sesuai pengaturan).
 */
export function layoutLabelText(
  guest: Guest,
  box: Rect,
  settings: Settings,
  metrics: TextMetrics,
): { lines: PlacedLine[]; qr: PlacedQr | null; overflow: boolean } {
  const pad = Math.max(0, Math.min(settings.text.padding, box.width / 2 - 1, box.height / 2 - 1))
  const inner: Rect = { x: box.x + pad, y: box.y + pad, width: box.width - pad * 2, height: box.height - pad * 2 }
  const link = guest.link.trim()
  const q = settings.qr

  // 1. Teks link di bagian bawah, selebar label.
  const linkLines: PlacedLine[] = []
  let linkFits = true
  let content = inner
  if (link && q.showLinkText) {
    const fit = fitLink(metrics.sanitize(linkLabel(link)), q.linkTextSize, inner.width * PT_PER_MM, metrics)
    linkFits = fit.fits
    const lineHeight = (fit.block.sizePt * LINK_LINE_SPACING) / PT_PER_MM
    const stripHeight = fit.block.lines.length * lineHeight
    content = { ...inner, height: Math.max(0, inner.height - stripHeight - LINK_GAP) }
    linkLines.push(...placeBlocks([fit.block], inner, inner.y + inner.height - stripHeight, LINK_LINE_SPACING, q.linkTextAlign, metrics))
  }

  // 2. QR code di samping teks, sebesar mungkin sampai ukuran yang diatur.
  let qr: PlacedQr | null = null
  let textRect = content
  if (link && q.showQr) {
    const size = Math.max(0, Math.min(q.qrSize, content.height, content.width * 0.6))
    const shape = qrShape(linkUrl(link))
    const onRight = q.qrPosition === 'right'
    qr = {
      x: onRight ? content.x + content.width - size : content.x,
      y: content.y + (content.height - size) / 2,
      size,
      ...shape,
    }
    const textWidth = Math.max(1, content.width - size - QR_GAP)
    textRect = { ...content, x: onRight ? content.x : content.x + size + QR_GAP, width: textWidth }
  }

  // 3. Teks undangan di sisa ruang.
  const text = layoutTextBlock(guest, textRect, settings, metrics)
  return { lines: [...text.lines, ...linkLines], qr, overflow: text.overflow || !linkFits }
}

/** Susun Nama / [baris tambahan] / di / Lokasi di tengah-tengah kotak (tanpa padding tambahan). */
function layoutTextBlock(
  guest: Guest,
  rect: Rect,
  settings: Settings,
  metrics: TextMetrics,
): { lines: PlacedLine[]; overflow: boolean } {
  const t = settings.text
  const maxWidthPt = rect.width * PT_PER_MM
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
    if (blockHeightMm(blocks, spacing) <= rect.height) break
  }

  const totalHeight = blockHeightMm(blocks, spacing)
  const overflow = !fits || totalHeight > rect.height + 0.01
  const top = rect.y + (rect.height - totalHeight) / 2
  return { lines: placeBlocks(blocks, rect, top, spacing, t.align, metrics), overflow }
}

/** Ubah blok teks menjadi baris-baris berposisi, dimulai dari `top`. */
function placeBlocks(
  blocks: Block[],
  rect: Rect,
  top: number,
  spacing: number,
  align: LinkAlign,
  metrics: TextMetrics,
): PlacedLine[] {
  const anchorX = align === 'left' ? rect.x : align === 'right' ? rect.x + rect.width : rect.x + rect.width / 2
  let cursor = top
  const lines: PlacedLine[] = []
  for (const block of blocks) {
    const lineHeight = (block.sizePt * spacing) / PT_PER_MM
    for (const text of block.lines) {
      const width = metrics.widthOf(text, block.sizePt, block.bold) / PT_PER_MM
      const x = align === 'left' ? anchorX : align === 'right' ? anchorX - width : anchorX - width / 2
      const baselineY = cursor + lineHeight / 2 + (block.sizePt * CAP_HEIGHT) / 2 / PT_PER_MM
      lines.push({ text, sizePt: block.sizePt, bold: block.bold, x, baselineY, width, align, anchorX })
      cursor += lineHeight
    }
  }
  return lines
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
    const { lines, qr, overflow } = layoutLabelText(guest, box, settings, metrics)
    pages[pageIndex].labels.push({ slot, ...box, guestIndex, lines, qr, overflow })
  })

  return pages
}
