/** Semua ukuran dalam milimeter, ukuran font dalam point (pt). */
export interface PaperSettings {
  paperWidth: number
  paperHeight: number
  labelWidth: number
  labelHeight: number
  columns: number
  rows: number
  /** Jarak tepi atas kertas ke tepi atas label baris pertama. */
  marginTop: number
  /** Jarak tepi kiri kertas ke tepi kiri label kolom pertama. */
  marginLeft: number
  /** Jarak antar kolom label. */
  gapX: number
  /** Jarak antar baris label. */
  gapY: number
  /** Kalibrasi printer: geser seluruh cetakan (positif = ke kanan / ke bawah). */
  offsetX: number
  offsetY: number
}

export type FontFamily = 'sans' | 'serif'
export type TextAlign = 'center' | 'left'
export type LinkAlign = 'left' | 'center' | 'right'
/** Gaya baris setelah tanda \ di kolom nama: lebih kecil (mis. jabatan) atau sama seperti nama. */
export type ExtraLineStyle = 'sub' | 'same'

export interface TextSettings {
  fontFamily: FontFamily
  align: TextAlign
  nameSize: number
  nameBold: boolean
  extraLineStyle: ExtraLineStyle
  extraLineSize: number
  middleText: string
  middleSize: number
  locationSize: number
  defaultLocation: string
  /** Jarak dalam label agar teks tidak terlalu mepet ke tepi. */
  padding: number
  /** Pengali tinggi baris (1 = rapat). */
  lineSpacing: number
}

export type QrPosition = 'right' | 'left'

/** Hanya berlaku untuk tamu yang punya link. */
export interface QrSettings {
  showQr: boolean
  /** Sisi QR code (mm); diperkecil otomatis bila ruang label tidak cukup. */
  qrSize: number
  qrPosition: QrPosition
  /** Teks link kecil di bagian bawah label, untuk yang tidak bisa memindai QR. */
  showLinkText: boolean
  linkTextSize: number
  linkTextAlign: LinkAlign
}

export interface Settings {
  paper: PaperSettings
  text: TextSettings
  qr: QrSettings
}

/**
 * Ukuran label 103 (32 × 64 mm, 12 per lembar) sudah pasti.
 * Ukuran lembar, margin, dan jarak antar label berbeda per merek: ini hanya perkiraan awal
 * yang harus dikonfirmasi pengguna dengan mengukur kertasnya.
 */
export const DEFAULT_PAPER: PaperSettings = {
  paperWidth: 165,
  paperHeight: 200,
  labelWidth: 64,
  labelHeight: 32,
  columns: 2,
  rows: 6,
  marginTop: 4,
  marginLeft: 16.5,
  gapX: 4,
  gapY: 0,
  offsetX: 0,
  offsetY: 0,
}

export const DEFAULT_TEXT: TextSettings = {
  fontFamily: 'serif',
  align: 'center',
  nameSize: 12,
  nameBold: true,
  extraLineStyle: 'sub',
  extraLineSize: 10,
  middleText: 'di',
  middleSize: 10,
  locationSize: 11,
  defaultLocation: 'Tempat',
  padding: 3,
  lineSpacing: 1.25,
}

export const DEFAULT_QR: QrSettings = {
  showQr: true,
  qrSize: 18,
  qrPosition: 'right',
  showLinkText: false,
  linkTextSize: 5.5,
  linkTextAlign: 'center',
}

export const DEFAULT_SETTINGS: Settings = { paper: DEFAULT_PAPER, text: DEFAULT_TEXT, qr: DEFAULT_QR }

const STORAGE_KEY = 'label-103-settings-v1'

export function loadSettings(): Settings {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return DEFAULT_SETTINGS
    const parsed = JSON.parse(raw) as Partial<Settings>
    return {
      paper: { ...DEFAULT_PAPER, ...parsed.paper },
      text: { ...DEFAULT_TEXT, ...parsed.text },
      qr: { ...DEFAULT_QR, ...parsed.qr },
    }
  } catch {
    return DEFAULT_SETTINGS
  }
}

export function saveSettings(settings: Settings): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(settings))
  } catch {
    // localStorage bisa tidak tersedia (mode privat); pengaturan tetap berlaku selama sesi.
  }
}

export function labelsPerSheet(paper: PaperSettings): number {
  return Math.max(1, paper.columns) * Math.max(1, paper.rows)
}

/** Daftar masalah tata letak yang membuat label keluar dari kertas. */
export function validatePaper(p: PaperSettings): string[] {
  const issues: string[] = []
  const usedWidth = p.marginLeft + p.columns * p.labelWidth + (p.columns - 1) * p.gapX
  const usedHeight = p.marginTop + p.rows * p.labelHeight + (p.rows - 1) * p.gapY
  if (usedWidth > p.paperWidth + 0.01) {
    issues.push(
      `Label melebihi lebar kertas (${fmt(usedWidth)} mm dari ${fmt(p.paperWidth)} mm).`,
    )
  }
  if (usedHeight > p.paperHeight + 0.01) {
    issues.push(
      `Label melebihi tinggi kertas (${fmt(usedHeight)} mm dari ${fmt(p.paperHeight)} mm).`,
    )
  }
  return issues
}

/** Hitung margin agar susunan label berada tepat di tengah kertas. */
export function centeredMargins(p: PaperSettings): Pick<PaperSettings, 'marginLeft' | 'marginTop'> {
  const usedWidth = p.columns * p.labelWidth + (p.columns - 1) * p.gapX
  const usedHeight = p.rows * p.labelHeight + (p.rows - 1) * p.gapY
  return {
    marginLeft: round1(Math.max(0, (p.paperWidth - usedWidth) / 2)),
    marginTop: round1(Math.max(0, (p.paperHeight - usedHeight) / 2)),
  }
}

function round1(n: number): number {
  return Math.round(n * 10) / 10
}

function fmt(n: number): string {
  return round1(n).toLocaleString('id-ID')
}
