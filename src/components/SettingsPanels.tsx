import type { ReactNode } from 'react'
import {
  DEFAULT_PAPER,
  DEFAULT_QR,
  DEFAULT_TEXT,
  centeredMargins,
  validatePaper,
  type PaperSettings,
  type QrSettings,
  type TextSettings,
} from '../lib/settings'
import { Button, Card, NumberField, Segmented, TextField } from './ui'

export function PaperPanel({ paper, onChange, onTestPrint }: {
  paper: PaperSettings
  onChange: (paper: PaperSettings) => void
  onTestPrint: () => void
}) {
  const set = <K extends keyof PaperSettings>(key: K) => (value: PaperSettings[K]) =>
    onChange({ ...paper, [key]: value })
  const issues = validatePaper(paper)

  return (
    <Card
      step={2}
      title="Ukuran Kertas & Margin"
      actions={
        <Button variant="ghost" onClick={() => window.confirm('Kembalikan ukuran kertas ke nilai awal?') && onChange(DEFAULT_PAPER)}>
          Reset
        </Button>
      }
    >
      <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs leading-relaxed text-amber-900">
        Ukuran lembar dan margin bisa berbeda antar merek walau labelnya sama-sama 103 (32 × 64 mm).
        Ukur kertas label Anda dengan penggaris dan sesuaikan angka di bawah.
      </p>

      <Group title="Lembar kertas">
        <NumberField label="Lebar kertas" value={paper.paperWidth} onChange={set('paperWidth')} min={10} />
        <NumberField label="Tinggi kertas" value={paper.paperHeight} onChange={set('paperHeight')} min={10} />
      </Group>

      <Group title="Label">
        <NumberField label="Lebar label" value={paper.labelWidth} onChange={set('labelWidth')} min={5} />
        <NumberField label="Tinggi label" value={paper.labelHeight} onChange={set('labelHeight')} min={5} />
        <NumberField label="Jumlah kolom" value={paper.columns} onChange={(v) => set('columns')(clampInt(v))} step={1} min={1} suffix="" />
        <NumberField label="Jumlah baris" value={paper.rows} onChange={(v) => set('rows')(clampInt(v))} step={1} min={1} suffix="" />
      </Group>

      <Group
        title="Margin & jarak"
        action={
          <button
            type="button"
            className="text-xs font-medium text-teal-700 hover:underline"
            onClick={() => onChange({ ...paper, ...centeredMargins(paper) })}
          >
            Hitung margin agar di tengah
          </button>
        }
      >
        <NumberField label="Margin atas" value={paper.marginTop} onChange={set('marginTop')} min={0} hint="Tepi atas kertas → label pertama" />
        <NumberField label="Margin kiri" value={paper.marginLeft} onChange={set('marginLeft')} min={0} hint="Tepi kiri kertas → label pertama" />
        <NumberField label="Jarak antar kolom" value={paper.gapX} onChange={set('gapX')} min={0} />
        <NumberField label="Jarak antar baris" value={paper.gapY} onChange={set('gapY')} min={0} />
      </Group>

      {issues.length > 0 && (
        <ul className="mb-4 space-y-1 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700">
          {issues.map((i) => (
            <li key={i}>{i}</li>
          ))}
        </ul>
      )}

      <Group title="Kalibrasi printer">
        <NumberField label="Geser horizontal" value={paper.offsetX} onChange={set('offsetX')} hint="+ ke kanan, − ke kiri" />
        <NumberField label="Geser vertikal" value={paper.offsetY} onChange={set('offsetY')} hint="+ ke bawah, − ke atas" />
      </Group>
      <div className="flex flex-wrap items-center gap-3 rounded-lg bg-stone-50 p-3">
        <Button onClick={onTestPrint}>Unduh PDF uji cetak</Button>
        <p className="flex-1 text-xs leading-relaxed text-stone-500">
          Cetak di kertas HVS biasa, tumpuk dengan lembar label di depan cahaya, lalu atur geseran bila posisinya meleset.
        </p>
      </div>
    </Card>
  )
}

export function TextPanel({ text, onChange }: {
  text: TextSettings
  onChange: (text: TextSettings) => void
}) {
  const set = <K extends keyof TextSettings>(key: K) => (value: TextSettings[K]) =>
    onChange({ ...text, [key]: value })

  return (
    <Card
      step={3}
      title="Tampilan Teks"
      actions={
        <Button variant="ghost" onClick={() => onChange(DEFAULT_TEXT)}>
          Reset
        </Button>
      }
    >
      <div className="mb-4 grid grid-cols-2 gap-3">
        <Segmented
          label="Jenis huruf"
          value={text.fontFamily}
          onChange={set('fontFamily')}
          options={[
            { value: 'serif', label: 'Serif' },
            { value: 'sans', label: 'Sans' },
          ]}
        />
        <Segmented
          label="Perataan"
          value={text.align}
          onChange={set('align')}
          options={[
            { value: 'center', label: 'Tengah' },
            { value: 'left', label: 'Kiri' },
          ]}
        />
      </div>

      <div className="mb-4">
        <Segmented
          label="Baris setelah tanda \ pada nama (mis. jabatan)"
          value={text.extraLineStyle}
          onChange={set('extraLineStyle')}
          options={[
            { value: 'sub', label: 'Lebih kecil, tidak tebal' },
            { value: 'same', label: 'Sama seperti nama' },
          ]}
        />
      </div>

      <Group title="Ukuran huruf (maksimum)">
        <NumberField label="Nama" value={text.nameSize} onChange={set('nameSize')} min={5} max={40} suffix="pt" />
        {text.extraLineStyle === 'sub' && (
          <NumberField label="Baris tambahan" value={text.extraLineSize} onChange={set('extraLineSize')} min={5} max={40} suffix="pt" />
        )}
        <NumberField label={`Baris "${text.middleText || 'di'}"`} value={text.middleSize} onChange={set('middleSize')} min={5} max={40} suffix="pt" />
        <NumberField label="Lokasi" value={text.locationSize} onChange={set('locationSize')} min={5} max={40} suffix="pt" />
      </Group>
      <label className="mb-4 flex items-center gap-2 text-sm text-stone-700">
        <input
          type="checkbox"
          className="size-4 accent-teal-700"
          checked={text.nameBold}
          onChange={(e) => set('nameBold')(e.target.checked)}
        />
        Nama dicetak tebal
      </label>
      <p className="-mt-2 mb-4 text-[11px] leading-snug text-stone-400">
        Teks yang terlalu panjang otomatis dipecah jadi 2 baris dan diperkecil agar muat di label.
      </p>

      <Group title="Isi teks">
        <TextField label="Baris tengah" value={text.middleText} onChange={set('middleText')} />
        <TextField label="Lokasi bila kosong" value={text.defaultLocation} onChange={set('defaultLocation')} />
      </Group>

      <Group title="Jarak" last>
        <NumberField label="Jarak tepi dalam label" value={text.padding} onChange={set('padding')} min={0} />
        <NumberField label="Jarak antar baris" value={text.lineSpacing} onChange={set('lineSpacing')} step={0.05} min={1} max={3} suffix="" />
      </Group>
    </Card>
  )
}

export function QrPanel({ qr, onChange, linkCount, guestCount }: {
  qr: QrSettings
  onChange: (qr: QrSettings) => void
  linkCount: number
  guestCount: number
}) {
  const set = <K extends keyof QrSettings>(key: K) => (value: QrSettings[K]) =>
    onChange({ ...qr, [key]: value })

  return (
    <Card
      step={4}
      title="QR Code & Link (opsional)"
      actions={
        <Button variant="ghost" onClick={() => onChange(DEFAULT_QR)}>
          Reset
        </Button>
      }
    >
      <p className="mb-4 rounded-lg bg-stone-50 px-3 py-2 text-xs leading-relaxed text-stone-600">
        Hanya untuk tamu yang punya link undangan digital (kolom <b>Link</b> di Excel, atau{' '}
        <code className="rounded bg-stone-100 px-1">Nama | Lokasi | Link</code> di daftar).{' '}
        <b className="tabular-nums">
          {linkCount} dari {guestCount}
        </b>{' '}
        tamu punya link. Tamu tanpa link tetap dicetak seperti biasa.
      </p>

      <Check label="Cantumkan QR code" checked={qr.showQr} onChange={set('showQr')} />
      {qr.showQr && (
        <div className="mt-3 mb-4 ml-6 grid grid-cols-2 gap-3">
          <NumberField
            label="Ukuran QR (maksimum)"
            value={qr.qrSize}
            onChange={set('qrSize')}
            min={8}
            max={30}
            hint="Disarankan minimal 15 mm agar mudah dipindai"
          />
          <Segmented
            label="Posisi QR"
            value={qr.qrPosition}
            onChange={set('qrPosition')}
            options={[
              { value: 'left', label: 'Kiri' },
              { value: 'right', label: 'Kanan' },
            ]}
          />
        </div>
      )}

      <div className={qr.showQr ? '' : 'mt-3'}>
        <Check
          label="Tampilkan teks link di bagian bawah label"
          checked={qr.showLinkText}
          onChange={set('showLinkText')}
        />
      </div>
      {qr.showLinkText && (
        <div className="mt-3 ml-6 grid grid-cols-2 gap-3">
          <NumberField
            label="Ukuran huruf link (maksimum)"
            value={qr.linkTextSize}
            onChange={set('linkTextSize')}
            step={0.5}
            min={4}
            max={10}
            suffix="pt"
            hint="Untuk yang tidak bisa memindai QR. Tanpa https:// agar ringkas."
          />
          <Segmented
            label="Perataan link"
            value={qr.linkTextAlign}
            onChange={set('linkTextAlign')}
            options={[
              { value: 'left', label: 'Kiri' },
              { value: 'center', label: 'Tengah' },
              { value: 'right', label: 'Kanan' },
            ]}
          />
        </div>
      )}

      <p className="mt-4 text-[11px] leading-snug text-stone-400">
        Pindai QR hasil uji cetak dengan ponsel sebelum mencetak semua label.
      </p>
    </Card>
  )
}

function Check({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex items-center gap-2 text-sm font-medium text-stone-700">
      <input type="checkbox" className="size-4 accent-teal-700" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  )
}

function Group({ title, children, action, last }: {
  title: string
  children: ReactNode
  action?: ReactNode
  last?: boolean
}) {
  return (
    <div className={last ? "" : "mb-4"}>
      <div className="mb-2 flex items-center justify-between">
        <h3 className="text-xs font-semibold tracking-wide text-stone-400 uppercase">{title}</h3>
        {action}
      </div>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 [&:has(>:nth-child(3):last-child)]:sm:grid-cols-3 [&:has(>:nth-child(2):last-child)]:sm:grid-cols-2">
        {children}
      </div>
    </div>
  )
}

function clampInt(v: number): number {
  return Math.max(1, Math.min(20, Math.round(v)))
}
