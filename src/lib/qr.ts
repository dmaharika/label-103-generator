import QRCode from 'qrcode'

export interface QrShape {
  /** Path SVG dalam satuan modul (1 modul = 1 unit), titik asal kiri-atas, tanpa quiet zone. */
  path: string
  /** Jumlah modul per sisi. */
  modules: number
}

const cache = new Map<string, QrShape>()

/**
 * Buat bentuk QR code sebagai satu path vektor agar tajam di PDF dan ringan di pratinjau.
 * Modul gelap yang berdampingan dalam satu baris digabung menjadi satu persegi panjang.
 * Quiet zone tidak disertakan: jarak tepi label dan jarak ke teks yang menjadi ruang kosongnya.
 */
export function qrShape(url: string): QrShape {
  const cached = cache.get(url)
  if (cached) return cached

  // Level M: tahan sedikit noda/kerutan label tanpa membuat modul terlalu kecil.
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' })
  const n = qr.modules.size
  const data = qr.modules.data
  let path = ''
  for (let y = 0; y < n; y++) {
    let x = 0
    while (x < n) {
      if (!data[y * n + x]) {
        x++
        continue
      }
      const start = x
      while (x < n && data[y * n + x]) x++
      path += `M${start} ${y}h${x - start}v1h${start - x}z`
    }
  }

  const shape = { path, modules: n }
  if (cache.size > 2000) cache.clear()
  cache.set(url, shape)
  return shape
}
