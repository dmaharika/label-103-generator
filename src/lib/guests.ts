// SheetJS cukup besar, jadi baru dimuat saat file Excel dipakai.
const loadXlsx = () => import('xlsx')

/** Tanda pindah baris di dalam label, mis. `Bapak Ahmad\Kepala Dinas`. */
export const LINE_BREAK = '\\'

export interface Guest {
  /** Boleh berisi LINE_BREAK untuk baris tambahan (mis. jabatan). */
  name: string
  /** Kosong berarti memakai lokasi default ("Tempat"). */
  location: string
}

const NAME_HEADER = /^nama/i
const LOCATION_HEADER = /^(lokasi|tempat|alamat|kota|di)\b/i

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
 * Mencari baris judul yang berisi "Nama"; kalau tidak ada, kolom A = nama dan kolom B = lokasi.
 */
export function guestsFromRows(rows: unknown[][]): Guest[] {
  let headerIndex = -1
  let nameCol = 0
  let locationCol = 1

  for (let r = 0; r < Math.min(rows.length, 20); r++) {
    const cells = rows[r].map(cellText)
    const n = cells.findIndex((c) => NAME_HEADER.test(c))
    if (n !== -1) {
      headerIndex = r
      nameCol = n
      const l = cells.findIndex((c, i) => i !== n && LOCATION_HEADER.test(c))
      locationCol = l !== -1 ? l : n + 1
      break
    }
  }

  const guests: Guest[] = []
  for (let r = headerIndex + 1; r < rows.length; r++) {
    const row = rows[r] ?? []
    const name = cellText(row[nameCol])
    if (!name) continue
    guests.push({ name, location: cellText(row[locationCol]) })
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
 * Input manual: satu tamu per baris. Lokasi opsional, dipisah dengan "|" atau Tab
 * (Tab muncul otomatis saat menempel dua kolom dari Excel).
 */
export function guestsFromText(text: string): Guest[] {
  return text
    .split(/\r?\n/)
    .map((line) => {
      const [name = '', ...rest] = line.split(/\t|\|/)
      return { name: cellText(name), location: cellText(rest.join(' ')) }
    })
    .filter((g) => g.name.length > 0)
}

export function guestsToText(guests: Guest[]): string {
  return guests.map((g) => (g.location ? `${g.name} | ${g.location}` : g.name)).join('\n')
}

export async function downloadTemplate(): Promise<void> {
  const XLSX = await loadXlsx()
  const daftar = XLSX.utils.aoa_to_sheet([['Nama', 'Lokasi']])
  daftar['!cols'] = [{ wch: 45 }, { wch: 30 }]

  const petunjuk = XLSX.utils.aoa_to_sheet([
    ['Petunjuk pengisian'],
    [],
    ['1. Isi daftar tamu di sheet "Daftar Tamu", mulai baris ke-2. Jangan ubah judul kolom.'],
    ['2. Kolom Nama wajib diisi. Baris dengan Nama kosong akan dilewati.'],
    ['3. Kolom Lokasi boleh kosong: label akan otomatis berisi "Tempat".'],
    ['4. Untuk baris tambahan (mis. jabatan), ketik tanda \\ atau tekan Alt+Enter di dalam sel.'],
    ['5. Simpan file, lalu unggah kembali di aplikasi.'],
    [],
    ['Contoh pengisian:'],
    ['Nama', 'Lokasi'],
    ['Bapak Ahmad Fauzi & Keluarga', 'Bandung'],
    ['Ibu Siti Rahmawati', ''],
    ['Sdr. Budi Santoso', 'Jl. Melati No. 5, Bekasi'],
    ['Bapak Dr. Hendra Wijaya\\Kepala Dinas Pendidikan', 'Bogor'],
    [],
    ['Hasil label contoh ke-2:', 'Ibu Siti Rahmawati / di / Tempat'],
    ['Hasil label contoh ke-4:', 'Bapak Dr. Hendra Wijaya / Kepala Dinas Pendidikan / di / Bogor'],
  ])
  petunjuk['!cols'] = [{ wch: 45 }, { wch: 35 }]

  const workbook = XLSX.utils.book_new()
  XLSX.utils.book_append_sheet(workbook, daftar, 'Daftar Tamu')
  XLSX.utils.book_append_sheet(workbook, petunjuk, 'Petunjuk')
  XLSX.writeFile(workbook, 'format-daftar-tamu-label-103.xlsx')
}
