import { NextResponse } from 'next/server'
import { attendanceRecordsForExport, gradeRecordsForExport } from '@/lib/reports'
import { authorize } from '@/lib/session'

const EXPORTS = {
  attendance: { load: attendanceRecordsForExport, filename: 'attendance-report.csv' },
  grades: { load: gradeRecordsForExport, filename: 'grades-report.csv' },
} as const

type ExportType = keyof typeof EXPORTS

function isExportType(value: string | null): value is ExportType {
  return value === 'attendance' || value === 'grades'
}

// Quotes a CSV cell when needed, and neutralizes spreadsheet formula injection.
function csvCell(value: unknown): string {
  if (value === null || value === undefined) return ''
  let text = value instanceof Date ? value.toISOString() : String(value)
  if (/^[=+\-@]/.test(text)) text = `'${text}`
  return /[",\n\r]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function toCsv(rows: Record<string, unknown>[]): string {
  if (rows.length === 0) return ''
  const headers = Object.keys(rows[0])
  const lines = rows.map((row) => headers.map((header) => csvCell(row[header])).join(','))
  return [headers.join(','), ...lines].join('\n')
}

export async function GET(request: Request) {
  const actor = await authorize(['admin'])
  if (!actor) return NextResponse.json({ message: 'Not allowed.' }, { status: 403 })

  const type = new URL(request.url).searchParams.get('type')
  if (!isExportType(type)) {
    return NextResponse.json({ message: 'Unknown export type.' }, { status: 400 })
  }

  const rows = await EXPORTS[type].load()
  return new NextResponse(toCsv(rows as Record<string, unknown>[]), {
    headers: {
      'Content-Type': 'text/csv; charset=utf-8',
      'Content-Disposition': `attachment; filename="${EXPORTS[type].filename}"`,
      'Cache-Control': 'no-store',
    },
  })
}
