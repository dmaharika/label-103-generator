import { describe, expect, it } from 'vitest'
import { guestsFromRows, guestsFromText, guestsToText, isLink, linkLabel, linkUrl } from './guests'
import { layoutPages, type TextMetrics } from './layout'
import { getMetrics } from './pdf'
import { DEFAULT_SETTINGS, centeredMargins, validatePaper, type Settings } from './settings'

const g = (name: string, location = '', link = '') => ({ name, location, link })
const LINK = 'https://undangan.example.com/ahmad-siti?to=Bapak+Ahmad'

describe('guestsFromText', () => {
  it('membaca nama dan lokasi dengan pemisah | atau Tab', () => {
    expect(guestsFromText('Bapak Ahmad | Bandung\n\nIbu Siti\nSdr. Budi\tBekasi')).toEqual([
      g('Bapak Ahmad', 'Bandung'),
      g('Ibu Siti', ''),
      g('Sdr. Budi', 'Bekasi'),
    ])
  })
})

describe('link', () => {
  it('mengenali link dan bukan nama tempat', () => {
    for (const t of [LINK, 'http://a.co', 'www.undangan.id', 'undangan.id/ahmad-siti', 'ahmadsiti.com']) expect(isLink(t), t).toBe(true)
    for (const t of ['Bandung', 'Jl. Melati No. 5', 'Kel.Cempaka', 'Bogor\\Jawa Barat', 'S.H.']) expect(isLink(t), t).toBe(false)
  })

  it('link QR selalu lengkap, teks link tanpa https://', () => {
    expect(linkUrl('undangan.id/a')).toBe('https://undangan.id/a')
    expect(linkUrl('http://a.co')).toBe('http://a.co')
    expect(linkLabel('https://undangan.id/a/')).toBe('undangan.id/a')
  })

  it('input manual: link paling akhir, lokasi boleh dilewati', () => {
    expect(guestsFromText(`Ahmad | Bandung | ${LINK}\nSiti | undangan.id/siti\nBudi | Bekasi\nDewi |  | www.a.id`)).toEqual([
      g('Ahmad', 'Bandung', LINK),
      g('Siti', '', 'undangan.id/siti'),
      g('Budi', 'Bekasi'),
      g('Dewi', '', 'www.a.id'),
    ])
  })

  it('bolak-balik teks tidak mengubah data', () => {
    const guests = [g('A', 'X', LINK), g('B', '', 'undangan.id/b'), g('C', 'Y'), g('D')]
    expect(guestsFromText(guestsToText(guests))).toEqual(guests)
  })
})

describe('guestsFromRows', () => {
  it('mencari baris judul Nama/Lokasi dan melewati nama kosong', () => {
    const rows = [['Daftar undangan'], ['No', 'Nama', 'Lokasi'], [1, 'Ahmad', 'Bandung'], [2, '', 'X'], [3, 'Siti', '']]
    expect(guestsFromRows(rows)).toEqual([
      g('Ahmad', 'Bandung'),
      g('Siti', ''),
    ])
  })

  it('Alt+Enter di dalam sel menjadi tanda pindah baris', () => {
    expect(guestsFromRows([['Nama', 'Lokasi'], ['Bapak Hendra\r\n Kepala Dinas', 'Bogor\nJawa Barat']])).toEqual([
      g('Bapak Hendra\\Kepala Dinas', 'Bogor\\Jawa Barat'),
    ])
  })

  it('tanpa judul memakai kolom A, B, C', () => {
    expect(guestsFromRows([['Ahmad', 'Bogor']])).toEqual([g('Ahmad', 'Bogor')])
    expect(guestsFromRows([['Ahmad', 'Bogor', LINK]])).toEqual([g('Ahmad', 'Bogor', LINK)])
  })

  it('membaca kolom Link berdasarkan judul, urutan kolom bebas, tanpa spasi', () => {
    const rows = [['Link Undangan', 'Nama', 'Lokasi'], [` ${LINK} `, 'Ahmad', 'Bandung'], ['', 'Siti', '']]
    expect(guestsFromRows(rows)).toEqual([g('Ahmad', 'Bandung', LINK), g('Siti')])
    // Tanpa kolom lokasi, kolom Link di sebelah Nama tidak dibaca sebagai lokasi.
    expect(guestsFromRows([['Nama', 'Link'], ['Ahmad', LINK]])).toEqual([g('Ahmad', '', LINK)])
  })
})

describe('layoutPages', () => {
  it('membagi 12 label per lembar dan menghormati label awal', async () => {
    const metrics: TextMetrics = await getMetrics('serif')
    const guests = Array.from({ length: 15 }, (_, i) => (g(`Tamu ${i + 1}`, '')))
    const pages = layoutPages(guests, DEFAULT_SETTINGS, metrics, 10)
    expect(pages).toHaveLength(3)
    expect(pages[0].labels.map((l) => l.slot)).toEqual([10, 11])
    expect(pages[1].labels).toHaveLength(12)
    expect(pages[2].labels).toHaveLength(1)
  })

  it('memakai lokasi default "Tempat" dan menjaga teks di dalam label', async () => {
    const metrics = await getMetrics('serif')
    const long = 'Bapak Prof. Dr. H. Muhammad Abdurrahman Wicaksono Hadiningrat, S.H., M.Kn. & Keluarga Besar'
    const [page] = layoutPages([g(long, '')], DEFAULT_SETTINGS, metrics)
    const label = page.labels[0]
    expect(label.lines.at(-1)?.text).toBe('Tempat')
    expect(label.lines.at(-2)?.text).toBe('di')
    for (const line of label.lines) {
      expect(line.x).toBeGreaterThanOrEqual(label.x)
      expect(line.x + line.width).toBeLessThanOrEqual(label.x + label.width)
      expect(line.baselineY).toBeLessThanOrEqual(label.y + label.height)
    }
  })

  it('tanda \\ memecah nama dan lokasi menjadi baris tambahan', async () => {
    const metrics = await getMetrics('serif')
    const [page] = layoutPages(
      [g('Bapak Hendra \\ Kepala Dinas Pendidikan\\', 'Jl. Melati 5\\Bogor')],
      DEFAULT_SETTINGS,
      metrics,
    )
    const lines = page.labels[0].lines
    expect(lines.map((l) => l.text)).toEqual(['Bapak Hendra', 'Kepala Dinas Pendidikan', 'di', 'Jl. Melati 5', 'Bogor'])
    // Gaya default: baris tambahan tidak tebal dan lebih kecil dari nama.
    expect(lines[0].bold).toBe(true)
    expect(lines[1].bold).toBe(false)
    expect(lines[1].sizePt).toBeLessThan(lines[0].sizePt)
  })

  it('gaya "sama seperti nama" memakai ukuran dan ketebalan nama', async () => {
    const metrics = await getMetrics('serif')
    const same: Settings = { ...DEFAULT_SETTINGS, text: { ...DEFAULT_SETTINGS.text, extraLineStyle: 'same' } }
    const [page] = layoutPages([g('Bapak Prof. Dr. H. Muhammad\\Abdurrahman Wicaksono', '')], same, metrics)
    const [first, second] = page.labels[0].lines
    expect(second.text).toBe('Abdurrahman Wicaksono')
    expect(second.bold).toBe(true)
    expect(second.sizePt).toBe(first.sizePt)
  })

  it('nama, jabatan, dan lokasi panjang tetap muat di label', async () => {
    const metrics = await getMetrics('sans')
    const [page] = layoutPages(
      [
        g(
          'Bapak Prof. Dr. Ir. H. Muhammad Abdurrahman Wicaksono, M.Sc., Ph.D.\\Kepala Dinas Pekerjaan Umum dan Penataan Ruang Provinsi Jawa Barat',
          'Jl. Melati Raya No. 125, Cempaka Putih, Bekasi',
        ),
      ],
      DEFAULT_SETTINGS,
      metrics,
    )
    const label = page.labels[0]
    expect(label.overflow).toBe(false)
    for (const line of label.lines) {
      expect(line.x + line.width).toBeLessThanOrEqual(label.x + label.width)
      expect(line.baselineY).toBeLessThanOrEqual(label.y + label.height)
    }
  })

  it('QR code di kanan teks, hanya untuk tamu yang punya link', async () => {
    const metrics = await getMetrics('serif')
    const [page] = layoutPages([g('Bapak Ahmad Fauzi & Keluarga', 'Bandung', LINK), g('Ibu Siti')], DEFAULT_SETTINGS, metrics)
    const [withLink, without] = page.labels
    expect(without.qr).toBeNull()
    const qr = withLink.qr!
    expect(qr.size).toBe(DEFAULT_SETTINGS.qr.qrSize)
    expect(qr.modules).toBeGreaterThanOrEqual(21)
    expect(qr.x + qr.size).toBeLessThanOrEqual(withLink.x + withLink.width)
    expect(qr.y).toBeGreaterThanOrEqual(withLink.y)
    expect(qr.y + qr.size).toBeLessThanOrEqual(withLink.y + withLink.height)
    // Teks tidak menimpa QR.
    for (const line of withLink.lines) expect(line.x + line.width).toBeLessThanOrEqual(qr.x)
    expect(withLink.overflow).toBe(false)
  })

  it('QR di kiri, dan bisa dimatikan', async () => {
    const metrics = await getMetrics('serif')
    const left: Settings = { ...DEFAULT_SETTINGS, qr: { ...DEFAULT_SETTINGS.qr, qrPosition: 'left' } }
    const [page] = layoutPages([g('Bapak Ahmad', '', LINK)], left, metrics)
    const label = page.labels[0]
    for (const line of label.lines) expect(line.x).toBeGreaterThanOrEqual(label.qr!.x + label.qr!.size)
    const off: Settings = { ...DEFAULT_SETTINGS, qr: { ...DEFAULT_SETTINGS.qr, showQr: false } }
    expect(layoutPages([g('Bapak Ahmad', '', LINK)], off, metrics)[0].labels[0].qr).toBeNull()
  })

  it('teks link kecil di bagian bawah, di bawah QR dan teks lainnya', async () => {
    const metrics = await getMetrics('sans')
    const settings: Settings = { ...DEFAULT_SETTINGS, qr: { ...DEFAULT_SETTINGS.qr, showLinkText: true } }
    const longLink = 'https://undangan-pernikahan.example.com/ahmad-dan-siti/2027?to=Bapak+Prof.+Dr.+Muhammad+Abdurrahman+Wicaksono'
    const [page] = layoutPages([g('Bapak Ahmad', 'Bandung', LINK), g('Bapak Muhammad', '', longLink)], settings, metrics)
    const [short, long] = page.labels
    const linkLine = short.lines.at(-1)!
    expect(linkLine.text).toBe('undangan.example.com/ahmad-siti?to=Bapak+Ahmad')
    expect(linkLine.sizePt).toBeLessThanOrEqual(settings.qr.linkTextSize)
    expect(linkLine.baselineY).toBeGreaterThan(short.qr!.y + short.qr!.size)
    for (const line of short.lines.slice(0, -1)) expect(line.baselineY).toBeLessThan(linkLine.baselineY)
    // Link panjang dipecah jadi 2 baris dan tetap di dalam label.
    const parts = long.lines.slice(-2).map((l) => l.text)
    expect(parts.join('')).toBe(longLink.replace('https://', ''))
    expect(long.overflow).toBe(false)
    for (const label of [short, long]) {
      for (const line of label.lines) {
        expect(line.x).toBeGreaterThanOrEqual(label.x)
        expect(line.x + line.width).toBeLessThanOrEqual(label.x + label.width)
        expect(line.baselineY).toBeLessThanOrEqual(label.y + label.height)
      }
    }
  })

  it('teks link bisa rata kiri, tengah, atau kanan', async () => {
    const metrics = await getMetrics('sans')
    const pad = DEFAULT_SETTINGS.text.padding
    const linkLine = (linkTextAlign: 'left' | 'center' | 'right') => {
      const settings: Settings = { ...DEFAULT_SETTINGS, qr: { ...DEFAULT_SETTINGS.qr, showLinkText: true, linkTextAlign } }
      const label = layoutPages([g('Bapak Ahmad', '', LINK)], settings, metrics)[0].labels[0]
      return { line: label.lines.at(-1)!, label }
    }
    const left = linkLine('left')
    expect(left.line.align).toBe('left')
    expect(left.line.x).toBeCloseTo(left.label.x + pad)
    const right = linkLine('right')
    expect(right.line.x + right.line.width).toBeCloseTo(right.label.x + right.label.width - pad)
    expect(right.line.anchorX).toBeCloseTo(right.label.x + right.label.width - pad)
    const center = linkLine('center')
    expect(center.line.x + center.line.width / 2).toBeCloseTo(center.label.x + center.label.width / 2)
    // Perataan teks nama tidak ikut berubah.
    expect(right.label.lines[0].align).toBe('center')
  })

  it('mengganti karakter yang tidak didukung font PDF', async () => {
    const metrics = await getMetrics('sans')
    expect(metrics.sanitize('Ibu Şükriye “Ani” 李')).toBe('Ibu Sükriye “Ani” ?')
  })
})

describe('settings', () => {
  it('default muat di kertas dan pusatkan margin dengan benar', () => {
    expect(validatePaper(DEFAULT_SETTINGS.paper)).toEqual([])
    expect(centeredMargins(DEFAULT_SETTINGS.paper)).toEqual({ marginLeft: 16.5, marginTop: 4 })
  })
})
