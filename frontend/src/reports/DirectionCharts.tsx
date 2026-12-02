import { useId } from 'react'
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'

export const directionNumber = (value: number | string) => Number(value).toLocaleString('es-PE', { maximumFractionDigits: 3 })
export const directionMonth = (value: string) => {
  const [year, month] = value.split('-').map(Number)
  return new Intl.DateTimeFormat('es-PE', { month: 'short', year: '2-digit', timeZone: 'UTC' }).format(new Date(Date.UTC(year, month - 1)))
}

type ChartRow = { name: string; [key: string]: string | number }
type Series = { key: string; name: string; color: string }

export function DirectionChart({ title, subtitle, data, series, type = 'bar', unit = '', wide = false }: {
  title: string; subtitle: string; data: ChartRow[]; series: Series[]; type?: 'area' | 'bar' | 'horizontal' | 'distribution'; unit?: string; wide?: boolean
}) {
  const id = useId().replaceAll(':', '')
  const axes = { axisLine: false, tickLine: false, tick: { fill: 'var(--color-chart-axis)', fontSize: 12 } }
  const format = (value: number | string) => `${directionNumber(value)}${unit ? ` ${unit}` : ''}`
  const tooltip = <Tooltip cursor={{ fill: 'var(--color-chart-cursor)', stroke: 'var(--color-border-control)' }}
    contentStyle={{ background: 'var(--color-surface-elevated, var(--color-surface))', color: 'var(--color-text)', border: '1px solid var(--color-border-control)', borderRadius: '.65rem', boxShadow: '0 4px 12px var(--color-shadow)' }}
    labelStyle={{ color: 'var(--color-text)' }}
    formatter={value => value == null ? 'Sin dato' : format(String(value))} />
  const metric = series[0]
  const singlePeriod = type === 'area' && data.length === 1
  const inline = type === 'horizontal' || type === 'distribution'
  const maximum = Math.max(0, ...data.map(row => Number(row[metric.key])))
  const total = type === 'distribution' ? data.reduce((sum, row) => sum + Number(row[metric.key]), 0) : 0
  return <section className={`dir-surface dir-chart${wide ? ' dir-chart--wide' : ''}`} aria-labelledby={`title-${id}`}>
    <header className="dir-chart-heading"><h3 id={`title-${id}`}>{title}</h3><p>{subtitle}</p></header>
    {!data.length ? <div className="dir-empty">Sin registros en el período.</div> : <>
      {series.length > 1 && <ul className="dir-chart-legend" aria-label="Series del gráfico">
        {series.map(s => <li key={s.key}><span style={{ background: s.color }} aria-hidden="true" />{s.name}</li>)}
      </ul>}
      {singlePeriod ? <div className="dir-chart-stat">
        <span>{data[0].name}</span><strong>{format(data[0][metric.key])}</strong>
        <p>Solo hay un mes con datos. Selecciona un período más amplio para comparar.</p>
      </div> : inline ? <ul className="dir-inline-bars">
        {data.map(row => {
          const value = Number(row[metric.key])
          const scale = type === 'distribution' ? total : maximum
          const percent = scale > 0 ? value / scale * 100 : 0
          return <li key={row.name}>
            <span>{row.name}</span><strong>{format(value)}{type === 'distribution' && total > 0 && <small>{directionNumber(Math.round(percent * 10) / 10)} % del total</small>}</strong>
            <div className="dir-inline-track" aria-hidden="true"><span style={{ width: `${percent}%`, background: metric.color }} /></div>
          </li>
        })}
      </ul> : <div className="dir-chart-canvas">
        <ResponsiveContainer width="100%" height="100%" initialDimension={{ width: 320, height: 240 }}>
          {type === 'area' ? <AreaChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }}>
            <defs><linearGradient id={`fill-${id}`} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={series[0].color} stopOpacity={0.32} /><stop offset="100%" stopColor={series[0].color} stopOpacity={0.03} />
            </linearGradient></defs>
            <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" /><XAxis dataKey="name" minTickGap={16} {...axes} />
            <YAxis width={48} {...axes} />{tooltip}
            <Area type="monotone" dataKey={series[0].key} name={series[0].name} stroke={series[0].color}
              fill={`url(#fill-${id})`} strokeWidth={3} dot={{ r: 3 }} activeDot={{ r: 6 }} isAnimationActive={false} />
          </AreaChart> : <BarChart data={data} margin={{ top: 12, right: 16, left: 0, bottom: 0 }} barGap={3}>
            <CartesianGrid vertical={false} stroke="var(--color-chart-grid)" />
            <XAxis dataKey="name" minTickGap={16} {...axes} /><YAxis width={48} {...axes} />
            {tooltip}
            {series.map(s => <Bar key={s.key} dataKey={s.key} name={s.name} fill={s.color} radius={[5, 5, 0, 0]}
              maxBarSize={32} isAnimationActive={false} />)}
          </BarChart>}
        </ResponsiveContainer>
      </div>}
      <details className="dir-data"><summary>Ver valores exactos</summary><div className="dir-table-scroll">
        <table><thead><tr><th scope="col">Grupo</th>{series.map(s => <th scope="col" key={s.key}>{s.name}{unit ? ` (${unit})` : ''}</th>)}</tr></thead>
          <tbody>{data.map((row, i) => <tr key={`${row.name}-${i}`}><th scope="row">{row.name}</th>{series.map(s => <td key={s.key}>{directionNumber(row[s.key])}</td>)}</tr>)}</tbody>
        </table>
      </div></details>
    </>}
  </section>
}
