export function percentageOf(marks: number, maxMarks: number): number {
  if (maxMarks <= 0) return 0
  return Math.round((marks / maxMarks) * 1000) / 10
}

export function gradeFor(percentage: number): string {
  if (percentage >= 90) return 'A'
  if (percentage >= 80) return 'B'
  if (percentage >= 70) return 'C'
  if (percentage >= 60) return 'D'
  if (percentage >= 50) return 'E'
  return 'F'
}

export function attendanceRate(counts: { present: number; late: number; total: number }): number {
  if (counts.total === 0) return 0
  return Math.round(((counts.present + counts.late) / counts.total) * 1000) / 10
}
