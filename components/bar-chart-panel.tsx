'use client'

import { Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export type BarDatum = { label: string; value: number }

const TICK_STYLE = { fill: 'var(--muted-foreground)', fontSize: 12 }

export function BarChartPanel({
  data,
  seriesLabel,
  description,
}: {
  data: BarDatum[]
  seriesLabel: string
  description: string
}) {
  return (
    <div role="img" aria-label={`${seriesLabel} chart. ${description}`} className="h-64 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid vertical={false} stroke="var(--border)" />
          <XAxis dataKey="label" tickLine={false} axisLine={false} tick={TICK_STYLE} />
          <YAxis domain={[0, 100]} tickLine={false} axisLine={false} tick={TICK_STYLE} unit="%" />
          <Tooltip
            cursor={{ fill: 'var(--muted)' }}
            contentStyle={{
              backgroundColor: 'var(--popover)',
              borderColor: 'var(--border)',
              color: 'var(--popover-foreground)',
              borderRadius: 'var(--radius)',
            }}
            formatter={(value) => [`${Number(value)}%`, seriesLabel]}
          />
          <Bar dataKey="value" fill="var(--primary)" radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
