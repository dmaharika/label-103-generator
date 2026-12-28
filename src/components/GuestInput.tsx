import { useRef, useState, type DragEvent } from 'react'
import { downloadTemplate, guestsFromFile, guestsToText } from '../lib/guests'
import { Button, Card } from './ui'

export function GuestInput({ text, onTextChange, guestCount }: {
  text: string
  onTextChange: (text: string) => void
  guestCount: number
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const [message, setMessage] = useState<{ kind: 'ok' | 'error'; text: string } | null>(null)

  async function handleFile(file: File | undefined) {
    if (!file) return
    try {
      const guests = await guestsFromFile(file)
      if (guests.length === 0) {
        setMessage({ kind: 'error', text: `Tidak ada nama yang terbaca dari "${file.name}". Pastikan kolom "Nama" terisi.` })
        return
      }
      const append =
        text.trim().length > 0 &&
        window.confirm('Daftar sudah berisi nama. Tambahkan nama dari file ke daftar ini?\n\nOK = tambahkan, Batal = ganti daftar.')
      const imported = guestsToText(guests)
      onTextChange(append ? `${text.trimEnd()}\n${imported}` : imported)
      setMessage({ kind: 'ok', text: `${guests.length} nama dimuat dari "${file.name}".` })
    } catch {
      setMessage({ kind: 'error', text: `File "${file.name}" tidak bisa dibaca. Gunakan file .xlsx, .xls, atau .csv.` })
    } finally {
      if (fileInput.current) fileInput.current.value = ''
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault()
    setDragging(false)
    void handleFile(e.dataTransfer.files[0])
  }

  return (
    <Card step={1} title="Daftar Tamu">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="rounded-xl bg-stone-50 p-4">
          <p className="text-sm font-medium text-stone-700">Belum punya file?</p>
          <p className="mt-1 text-xs leading-relaxed text-stone-500">
            Unduh format Excel, salin daftar nama ke kolom <b>Nama</b>, <b>Lokasi</b>, dan <b>Link</b> (opsional),
            lalu unggah kembali.
          </p>
          <div className="mt-3">
            <Button onClick={() => void downloadTemplate()}>
              <DownloadIcon /> Unduh format Excel
            </Button>
          </div>
        </div>

        <div
          onDragOver={(e) => {
            e.preventDefault()
            setDragging(true)
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          onClick={() => fileInput.current?.click()}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
            dragging ? 'border-teal-600 bg-teal-50' : 'border-stone-300 hover:border-teal-500 hover:bg-teal-50/40'
          }`}
        >
          <UploadIcon />
          <p className="mt-2 text-sm font-medium text-stone-700">Unggah file Excel</p>
          <p className="text-xs text-stone-500">Klik atau seret file ke sini (.xlsx, .xls, .csv)</p>
          <input
            ref={fileInput}
            type="file"
            accept=".xlsx,.xls,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel,text/csv"
            className="hidden"
            onChange={(e) => void handleFile(e.target.files?.[0])}
          />
        </div>
      </div>

      {message && (
        <p
          role="status"
          className={`mt-3 rounded-lg px-3 py-2 text-sm ${
            message.kind === 'ok' ? 'bg-teal-50 text-teal-800' : 'bg-red-50 text-red-700'
          }`}
        >
          {message.text}
        </p>
      )}

      <label className="mt-4 block">
        <span className="flex items-baseline justify-between">
          <span className="text-sm font-medium text-stone-700">Atau ketik / edit daftar di sini</span>
          <span className="text-xs tabular-nums text-stone-500">{guestCount} nama</span>
        </span>
        <textarea
          className="mt-1.5 h-56 w-full resize-y rounded-lg border border-stone-300 px-3 py-2 font-mono text-[13px] leading-relaxed outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-600/20"
          placeholder={'Bapak Ahmad Fauzi & Keluarga | Bandung | https://undangan.example.com/ahmad-siti?to=Ahmad\nIbu Siti Rahmawati\nBapak Dr. Hendra Wijaya\\Kepala Dinas Pendidikan | Bogor'}
          value={text}
          onChange={(e) => onTextChange(e.target.value)}
          spellCheck={false}
        />
      </label>
      <div className="mt-1.5 flex items-start justify-between gap-3">
        <div className="space-y-1 text-xs leading-relaxed text-stone-500">
          <p>
            Satu nama per baris. Tulis lokasi setelah tanda <Kbd>|</Kbd>. Tanpa lokasi, label otomatis berisi{' '}
            <i>"Tempat"</i>. Bisa juga tempel langsung kolom-kolom dari Excel.
          </p>
          <p>
            Link undangan digital (opsional) ditulis paling akhir: <Kbd>Nama | Lokasi | Link</Kbd>, atau{' '}
            <Kbd>Nama | Link</Kbd> bila tanpa lokasi. Atur QR code dan teks link di langkah 4.
          </p>
          <p>
            Pakai tanda <Kbd>\</Kbd> untuk pindah baris di dalam label, misalnya untuk jabatan:{' '}
            <Kbd>Bapak Hendra\Kepala Dinas | Bogor</Kbd>. Di Excel bisa juga dengan Alt+Enter di dalam sel.
          </p>
        </div>
        {text && (
          <Button variant="ghost" onClick={() => window.confirm('Kosongkan seluruh daftar?') && onTextChange('')}>
            Kosongkan
          </Button>
        )}
      </div>
    </Card>
  )
}

function Kbd({ children }: { children: string }) {
  return <code className="rounded bg-stone-100 px-1 font-mono text-stone-700">{children}</code>
}

function DownloadIcon() {
  return (
    <svg className="size-4" viewBox="0 0 20 20" fill="currentColor" aria-hidden>
      <path d="M10 3a1 1 0 0 1 1 1v7.59l2.3-2.3a1 1 0 1 1 1.4 1.42l-4 4a1 1 0 0 1-1.4 0l-4-4a1 1 0 1 1 1.4-1.42L9 11.6V4a1 1 0 0 1 1-1ZM4 15a1 1 0 0 1 1 1h10a1 1 0 1 1 0 2H5a2 2 0 0 1-2-2 1 1 0 0 1 1-1Z" />
    </svg>
  )
}

function UploadIcon() {
  return (
    <svg className="size-8 text-teal-700" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <path d="M12 16V4m0 0-4 4m4-4 4 4M5 15v3a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-3" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  )
}
