import { gradeFor, percentageOf } from '@/lib/grading'
import { tableCellClass, tableHeadClass } from '@/lib/ui'

export type ResultRow = {
  resultId: number
  studentName: string
  examTitle: string
  term: string
  examDate: string
  subjectName: string
  marks: string
  maxMarks: number
  remarks: string | null
}

export function ResultsTable({ rows, showStudent = false }: { rows: ResultRow[]; showStudent?: boolean }) {
  if (rows.length === 0) {
    return <p className="text-sm text-muted-foreground">No published results yet.</p>
  }

  return (
    <div className="overflow-x-auto rounded-lg border">
      <table className="w-full min-w-[640px] border-collapse">
        <caption className="sr-only">Published exam results</caption>
        <thead className="bg-muted/50">
          <tr>
            {showStudent ? <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Student</th> : null}
            <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Subject</th>
            <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Exam</th>
            <th scope="col" className={`${tableHeadClass} px-3 py-2.5`}>Date</th>
            <th scope="col" className={`${tableHeadClass} px-3 py-2.5 text-right`}>Score</th>
            <th scope="col" className={`${tableHeadClass} px-3 py-2.5 text-right`}>Grade</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const marks = Number(row.marks)
            const percentage = percentageOf(marks, row.maxMarks)
            return (
              <tr key={row.resultId}>
                {showStudent ? <td className={tableCellClass}>{row.studentName}</td> : null}
                <td className={tableCellClass}>{row.subjectName}</td>
                <td className={tableCellClass}>
                  <span className="block">{row.examTitle}</span>
                  <span className="text-xs text-muted-foreground">{row.term}</span>
                  {row.remarks ? <span className="block text-xs text-muted-foreground">{row.remarks}</span> : null}
                </td>
                <td className={`${tableCellClass} whitespace-nowrap`}>
                  {new Date(`${row.examDate}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })}
                </td>
                <td className={`${tableCellClass} text-right tabular-nums`}>
                  {marks} / {row.maxMarks} <span className="text-muted-foreground">({percentage}%)</span>
                </td>
                <td className={`${tableCellClass} text-right font-semibold`}>{gradeFor(percentage)}</td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
