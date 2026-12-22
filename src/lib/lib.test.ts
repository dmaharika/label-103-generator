import { describe, expect, it } from 'vitest'
import { guestsFromRows, guestsFromText } from './guests'
import { layoutPages, type TextMetrics } from './layout'
import { getMetrics } from './pdf'
import { DEFAULT_SETTINGS, centeredMargins, validatePaper } from './settings'

describe('guestsFromText', () => {
  it('membaca nama dan lokasi dengan pemisah | atau Tab', () => {
    expect(guestsFromText('Bapak Ahmad | Bandung\n\nIbu Siti\nSdr. Budi\tBekasi')).toEqual([
      { name: 'Bapak Ahmad', location: 'Bandung' },
      { name: 'Ibu Siti', location: '' },
      { name: 'Sdr. Budi', location: 'Bekasi' },
    ])
  })
})

describe('guestsFromRows', () => {
  it('mencari baris judul Nama/Lokasi dan melewati nama kosong', () => {
    const rows = [['Daftar undangan'], ['No', 'Nama', 'Lokasi'], [1, 'Ahmad', 'Bandung'], [2, '', 'X'], [3, 'Siti', '']]
    expect(guestsFromRows(rows)).toEqual([
      { name: 'Ahmad', location: 'Bandung' },
      { name: 'Siti', location: '' },
    ])
  })

  it('tanpa judul memakai kolom A dan B', () => {
    expect(guestsFromRows([['Ahmad', 'Bogor']])).toEqual([{ name: 'Ahmad', location: 'Bogor' }])
  })
})

describe('layoutPages', () => {
  it('membagi 12 label per lembar dan menghormati label awal', async () => {
    const metrics: TextMetrics = await getMetrics('serif')
    const guests = Array.from({ length: 15 }, (_, i) => ({ name: `Tamu ${i + 1}`, location: '' }))
    const pages = layoutPages(guests, DEFAULT_SETTINGS, metrics, 10)
    expect(pages).toHaveLength(3)
    expect(pages[0].labels.map((l) => l.slot)).toEqual([10, 11])
    expect(pages[1].labels).toHaveLength(12)
    expect(pages[2].labels).toHaveLength(1)
  })

  it('memakai lokasi default "Tempat" dan menjaga teks di dalam label', async () => {
    const metrics = await getMetrics('serif')
    const long = 'Bapak Prof. Dr. H. Muhammad Abdurrahman Wicaksono Hadiningrat, S.H., M.Kn. & Keluarga Besar'
    const [page] = layoutPages([{ name: long, location: '' }], DEFAULT_SETTINGS, metrics)
    const label = page.labels[0]
    expect(label.lines.at(-1)?.text).toBe('Tempat')
    expect(label.lines.at(-2)?.text).toBe('di')
    for (const line of label.lines) {
      expect(line.x).toBeGreaterThanOrEqual(label.x)
      expect(line.x + line.width).toBeLessThanOrEqual(label.x + label.width)
      expect(line.baselineY).toBeLessThanOrEqual(label.y + label.height)
    }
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
