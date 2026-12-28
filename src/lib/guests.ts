// SheetJS cukup besar, jadi baru dimuat saat file Excel dipakai.
const loadXlsx = () => import('xlsx')

/** Tanda pindah baris di dalam label, mis. `Bapak Ahmad\Kepala Dinas`. */
export const LINE_BREAK = '\\'

export interface Guest {
  /** Boleh berisi LINE_BREAK untuk baris tambahan (mis. jabatan). */
  name: string
  /** Kosong berarti memakai lokasi default ("Tempat"). */
  location: string
  /** Link undangan digital (opsional), untuk QR code dan teks link. */
  link: string
}

const NAME_HEADER = /^nama/i
const LOCATION_HEADER = /^(lokasi|tempat|alamat|kota|di)\b/i
const LINK_HEADER = /^(link|url|tautan|undangan)/i

/**
 * Apakah teks berupa link: diawali http(s):// atau www., atau berbentuk domain huruf kecil
 * seperti `undangan.id/ahmad`. Nama tempat ("Kel.Cempaka", "Jl. Melati") tidak cocok.
 */
export function isLink(text: string): boolean {
  return /^(https?:\/\/|www\.)\S+$/i.test(text) || /^[a-z0-9-]+(\.[a-z0-9-]+)*\.[a-z]{2,}(\/\S*)?$/.test(text)
}

/** Link lengkap untuk QR code (ditambah https:// bila belum ada) agar langsung terbuka di ponsel. */
export function linkUrl(link: string): string {
  return /^[a-z][a-z0-9+.-]*:\/\//i.test(link) ? link : `https://${link}`
}

/** Link versi pendek untuk dicetak sebagai teks: tanpa https:// dan garis miring di akhir. */
export function linkLabel(link: string): string {
  return link.replace(/^https?:\/\//i, '').replace(/\/$/, '')
}

function linkText(value: unknown): string {
  return value === null || value === undefined ? '' : String(value).replace(/\s+/g, '')
}

function cellText(value: unknown): string {
  if (value === null || value === undefined) return ''
  return (
    String(value)
      // Alt+Enter di dalam sel Excel = pindah baris di label.
      .replace(/\s*[\r\n]+\s*/g, LINE_BREAK)
      .replace(/\s+/g, ' ')
      .trim()
  )
}

/**
 * Ubah baris-baris tabel menjadi daftar tamu.
 * Mencari baris judul yang berisi "Nama" (serta "Lokasi" dan "Link" bila ada);
 * kalau tidak ada judul, kolom A = nama, B = lokasi, C = link.
 */
export function guestsFromRows(rows: unknown[][]): Guest[] {
  let headerIndex = -1
  let nameCol = 0
  let locationCol = 1
  let linkCol = 2

  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const cells = rows[r].map(cellText)
    const n = cells.findIndex((c) => NAME_HEADER.test(c))
    if (n !== -1) {
      headerIndex = r
      nameCol = n
      linkCol = cells.findIndex((c, i) => i !== n && LINK_HEADER.test(c))
      const l = cells.findIndex((c, i) => i !== n && i !== linkCol && LOCATION_HEADER.test(c))
      locationCol = l !== -1 ? l : n + 1 === linkCol ? -1 : n + 1
      break
    }
  }

  const guests: Guest[] = []
  for (let r = headerIndex + 1; r < rows.length; r++) {
    const row = rows[r] ?? []
    const name = cellText(row[nameCol])
    if (!name) continue
    guests.push({
      name,
      location: locationCol === -1 ? '' : cellText(row[locationCol]),
      link: linkCol === -1 ? '' : linkText(row[linkCol]),
    })
  }
  return guests
}

export async function guestsFromFile(file: File): Promise<Guest[]> {
  const XLSX = await loadXlsx()
  const data = await file.arrayBuffer()
  const workbook = XLSX.read(data, { type: 'array' })
  const sheetName =
    workbook.SheetNames.find((n) => n.toLowerCase().includes('daftar')) ?? workbook.SheetNames[0]
  if (!sheetName) return []
  const rows = XLSX.utils.sheet_to_json<unknown[]>(workbook.Sheets[sheetName], {
    header: 1,
    blankrows: false,
    defval: '',
  })
  return guestsFromRows(rows)
}

/**
 * Input manual: satu tamu per baris, `Nama | Lokasi | Link`, dipisah "|" atau Tab
 * (Tab muncul otomatis saat menempel kolom dari Excel). Lokasi dan link opsional;
 * link dikenali dari bentuknya, jadi `Nama | Link` tanpa lokasi juga bisa.
 */
export function guestsFromText(text: string): Guest[] {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const [name = '', ...rest] = line.split(/\t|\|/).map(cellText)
      const link = rest.find(isLink) ?? ''
      const location = rest.filter((f) => f && f !== link).join(' ')
      return { name, location, link }
    })
    .filter((g) => g.name.length > 0)
}

export function guestsToText(guests: Guest[]): string {
  return guests.map((g) => [g.name, g.location, g.link].filter(Boolean).join(' | ')).join('\n')
}

export async function downloadTemplate(): Promise<void> {
  const XLSX = await loadXlsx()
  const daftar = XLSX.utils.aoa_to_sheet([['Nama', 'Lokasi', 'Link']])
  daftar['!cols'] = [{ wch: 45 }, { wch: 30 }, { wch: 45 }]

  const petunjuk = XLSX.utils.aoa_to_sheet([
    ['Petunjuk pengisian'],
    [],
    ['1. Isi daftar tamu di sheet "Daftar Tamu", mulai baris ke-2. Jangan ubah judul kolom.'],
    ['2. Kolom Nama wajib diisi. Baris dengan Nama kosong akan dilewati.'],
    ['3. Kolom Lokasi boleh kosong: label akan otomatis berisi "Tempat".'],
    ['4. Untuk baris tambahan (mis. jabatan), ketik tanda \\ atau tekan Alt+Enter di dalam sel.'],
    ['5. Kolom Link boleh kosong. Bila diisi link undangan digital, label bisa diberi QR code dan teks link.'],
    ['6. Simpan file, lalu unggah kembali di aplikasi.'],
    [],
    ['Contoh pengisian:'],
    ['Nama', 'Lokasi', 'Link'],
    ['Bapak Ahmad Fauzi & Keluarga', 'Bandung', 'https://undangan.example.com/ahmad-siti?to=Bapak+Ahmad'],
    ['Ibu Siti Rahmawati', '', ''],
    ['Sdr. Budi Santoso', 'Jl. Melati No. 5, Bekasi', ''],
    ['Bapak Dr. Hendra Wijaya\\Kepala Dinas Pendidikan', 'Bogor', 'undangan.example.com/ahmad-siti?to=Hendra'],
    [],
    ['Hasil label contoh ke-2:', 'Ibu Siti Rahmawati / di / Tempat (tanpa QR)'],
    ['Hasil label contoh ke-4:', 'Bapak Dr. Hendra Wijaya / Kepala Dinas Pendidikan / di / Bogor + QR code'],
  ])
  petunjuk['!cols'] = [{ wch: 45 }, { wch: 35 }, { wch: 50 }]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, daftar, 'Daftar Tamu')
  XLSX.utils.book_append_sheet(workbook, petunjuk, 'Petunjuk')
  XLSX.writeFile(workbook, 'format-daftar-tamu-label-103.xlsx')
}
