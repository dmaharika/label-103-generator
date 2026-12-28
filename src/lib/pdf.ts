import { PDFDocument, StandardFonts, rgb, type PDFFont } from 'pdf-lib'
import type { Guest } from './guests'
import { PT_PER_MM, layoutPages, slotBox, type Page, type TextMetrics } from './layout'
import { labelsPerSheet, type FontFamily, type Settings } from './settings'

const FONT_NAMES: Record<FontFamily, { regular: StandardFonts; bold: StandardFonts }> = {
  sans: { regular: StandardFonts.Helvetica, bold: StandardFonts.HelveticaBold },
  serif: { regular: StandardFonts.TimesRoman, bold: StandardFonts.TimesRomanBold },
}

/** Nama font CSS yang metriknya paling mirip dengan font PDF, untuk preview. */
export const CSS_FONTS: Record<FontFamily, string> = {
  sans: 'Helvetica, Arial, "Liberation Sans", sans-serif',
  serif: '"Times New Roman", Times, "Liberation Serif", serif',
}

interface Fonts {
  regular: PDFFont
  bold: PDFFont
}

const REPLACEMENTS: Record<string, string> = {
  '\u2018': "'",
  '\u2019': "'",
  '\u201C': '"',
  '\u201D': '"',
  '\u2013': '-',
  '\u2014': '-',
  '\u00A0': ' ',
}

function metricsFromFonts(fonts: Fonts): TextMetrics {
  const supported = new Set(fonts.regular.getCharacterSet())
  const sanitize = (text: string) =>
    Array.from(text)
      .map((ch) => {
        if (supported.has(ch.codePointAt(0)!)) return ch
        if (REPLACEMENTS[ch]) return REPLACEMENTS[ch]
        // Huruf beraksen yang tidak didukung: pakai huruf dasarnya.
        const base = ch.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        return Array.from(base).every((c) => supported.has(c.codePointAt(0)!)) ? base : '?'
      })
      .join('')
  return {
    sanitize,
    widthOf: (text, size, bold) => (bold ? fonts.bold : fonts.regular).widthOfTextAtSize(text, size),
  }
}

async function embedFonts(doc: PDFDocument, family: FontFamily): Promise<Fonts> {
  const names = FONT_NAMES[family]
  const [regular, bold] = await Promise.all([doc.embedFont(names.regular), doc.embedFont(names.bold)])
  return { regular, bold }
}

const metricsCache = new Map<FontFamily, Promise<TextMetrics>>()

/** Metrik font untuk preview (tanpa membuat PDF sungguhan). */
export function getMetrics(family: FontFamily): Promise<TextMetrics> {
  let cached = metricsCache.get(family)
  if (!cached) {
    cached = PDFDocument.create().then((doc) => embedFonts(doc, family).then(metricsFromFonts))
    metricsCache.set(family, cached)
  }
  return cached
}

export interface PdfOptions {
  startSlot: number
  /** Gambar garis tepi label (untuk uji cetak di kertas biasa). */
  showOutlines: boolean
}

function drawPages(doc: PDFDocument, pages: Page[], settings: Settings, fonts: Fonts, outlines: boolean) {
  const p = settings.paper
  const pageW = p.paperWidth * PT_PER_MM
  const pageH = p.paperHeight * PT_PER_MM
  const textColor = rgb(0, 0, 0)

  for (const pageData of pages) {
    const page = doc.addPage([pageW, pageH])
    if (outlines) drawOutlines(page, settings)
    for (const label of pageData.labels) {
      if (label.qr) {
        // Path SVG: titik asal di kiri-atas QR, sumbu y ke bawah (dibalik otomatis oleh pdf-lib).
        page.drawSvgPath(label.qr.path, {
          x: label.qr.x * PT_PER_MM,
          y: pageH - label.qr.y * PT_PER_MM,
          scale: (label.qr.size * PT_PER_MM) / label.qr.modules,
          color: textColor,
        })
      }
      for (const line of label.lines) {
        page.drawText(line.text, {
          x: line.x * PT_PER_MM,
          y: pageH - line.baselineY * PT_PER_MM,
          size: line.sizePt,
          font: line.bold ? fonts.bold : fonts.regular,
          color: textColor,
        })
      }
    }
  }
}

function drawOutlines(page: ReturnType<PDFDocument['addPage']>, settings: Settings) {
  const pageH = settings.paper.paperHeight * PT_PER_MM
  const total = labelsPerSheet(settings.paper)
  for (let slot = 0; slot < total; slot++) {
    const b = slotBox(slot, settings)
    page.drawRectangle({
      x: b.x * PT_PER_MM,
      y: pageH - (b.y + b.height) * PT_PER_MM,
      width: b.width * PT_PER_MM,
      height: b.height * PT_PER_MM,
      borderColor: rgb(0.6, 0.6, 0.6),
      borderWidth: 0.4,
      borderDashArray: [2, 2],
    })
  }
}

export async function generatePdf(guests: Guest[], settings: Settings, options: PdfOptions): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  doc.setTitle('Label Undangan 103')
  doc.setCreator('Label Undangan 103')
  const fonts = await embedFonts(doc, settings.text.fontFamily)
  const pages = layoutPages(guests, settings, metricsFromFonts(fonts), options.startSlot)
  drawPages(doc, pages, settings, fonts, options.showOutlines)
  return doc.save()
}

/** Satu lembar penuh berisi garis label dan contoh teks, untuk mengecek posisi sebelum memakai kertas label. */
export async function generateTestPdf(settings: Settings): Promise<Uint8Array> {
  const sample: Guest = { name: 'Bapak Contoh Nama Tamu & Keluarga', location: '', link: '' }
  const withLink: Guest = { ...sample, link: 'https://undangan.example.com/ahmad-siti?to=Bapak+Contoh+Nama+Tamu' }
  const useLinks = settings.qr.showQr || settings.qr.showLinkText
  // Selang-seling dengan dan tanpa link agar kedua tampilan bisa dicek (termasuk memindai QR).
  const guests = Array.from({ length: labelsPerSheet(settings.paper) }, (_, i) =>
    useLinks && i % 2 === 0 ? withLink : sample,
  )
  const doc = await PDFDocument.create()
  doc.setTitle('Uji Cetak Label 103')
  const fonts = await embedFonts(doc, settings.text.fontFamily)
  const pages = layoutPages(guests, settings, metricsFromFonts(fonts), 0)
  drawPages(doc, pages, settings, fonts, true)
  return doc.save()
}

export function downloadBytes(bytes: Uint8Array, filename: string): void {
  const blob = new Blob([bytes as BlobPart], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 10_000)
}
