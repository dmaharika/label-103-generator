import { PT_PER_MM, slotBox, type Page } from '../lib/layout'
import { CSS_FONTS } from '../lib/pdf'
import { labelsPerSheet, type Settings } from '../lib/settings'

export function SheetPreview({ page, settings, pageIndex, startSlot, onSlotClick }: {
  page: Page | undefined
  settings: Settings
  pageIndex: number
  startSlot: number
  onSlotClick?: (slot: number) => void
}) {
  const p = settings.paper
  const total = labelsPerSheet(p)
  const slots = Array.from({ length: total }, (_, slot) => slotBox(slot, settings))
  const used = new Map(page?.labels.map((l) => [l.slot, l]))
  const family = CSS_FONTS[settings.text.fontFamily]
  const clickable = pageIndex === 0 && onSlotClick

  return (
    <svg
      viewBox={`0 0 ${p.paperWidth} ${p.paperHeight}`}
      className="h-auto w-full rounded-sm bg-white shadow-[0_1px_3px_rgba(0,0,0,0.12),0_8px_24px_rgba(0,0,0,0.08)]"
      role="img"
      aria-label={`Pratinjau lembar ${pageIndex + 1}`}
    >
      {slots.map((b, slot) => {
        const label = used.get(slot)
        const skipped = pageIndex === 0 && slot < startSlot
        return (
          <g
            key={slot}
            onClick={clickable ? () => onSlotClick(slot) : undefined}
            className={clickable ? 'cursor-pointer' : undefined}
          >
            <title>
              {skipped
                ? `Label ${slot + 1}: dilewati (sudah terpakai)`
                : clickable
                  ? `Label ${slot + 1}: klik untuk mulai mencetak dari sini`
                  : `Label ${slot + 1}`}
            </title>
            <rect
              x={b.x}
              y={b.y}
              width={b.width}
              height={b.height}
              rx={1.5}
              fill={label?.overflow ? '#fef2f2' : skipped ? '#f5f5f4' : label ? '#f0fdfa' : '#fafaf9'}
              stroke={label?.overflow ? '#ef4444' : label ? '#5eead4' : '#d6d3d1'}
              strokeWidth={0.3}
              strokeDasharray={label ? undefined : '1 1'}
            />
            {skipped && (
              <path
                d={`M${b.x + 2} ${b.y + 2} L${b.x + b.width - 2} ${b.y + b.height - 2} M${b.x + b.width - 2} ${b.y + 2} L${b.x + 2} ${b.y + b.height - 2}`}
                stroke="#d6d3d1"
                strokeWidth={0.3}
              />
            )}
            {label?.qr && (
              <path
                d={label.qr.path}
                transform={`translate(${label.qr.x} ${label.qr.y}) scale(${label.qr.size / label.qr.modules})`}
                fill="#1c1917"
                shapeRendering="crispEdges"
              />
            )}
            {label?.lines.map((line, i) => (
              <text
                key={i}
                x={settings.text.align === 'center' ? line.centerX : line.x}
                y={line.baselineY}
                textAnchor={settings.text.align === 'center' ? 'middle' : 'start'}
                fontFamily={family}
                fontSize={line.sizePt / PT_PER_MM}
                fontWeight={line.bold ? 700 : 400}
                fill="#1c1917"
                // Paksa lebar sama dengan PDF, karena font pengganti di browser bisa lebih lebar/sempit.
                textLength={line.width}
                lengthAdjust="spacingAndGlyphs"
              >
                {line.text}
              </text>
            ))}
          </g>
        )
      })}
    </svg>
  )
}
