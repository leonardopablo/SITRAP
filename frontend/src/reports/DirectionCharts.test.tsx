import { render, screen, within } from '@testing-library/react'
import { expect, it } from 'vitest'
import { DirectionChart } from './DirectionCharts'

const series = [{ key: 'value', name: 'Litros', color: '#148262' }]

it('destaca el total si solo hay un mes, sin dibujar una tendencia', () => {
  const { container } = render(<DirectionChart title="Producción de leche" subtitle="Litros por mes" type="area" unit="L"
    data={[{ name: 'nov. 26', value: 924.6 }]} series={series} />)
  expect(screen.getByText('924.6 L')).toBeVisible()
  expect(screen.getByText(/Solo hay un mes con datos/)).toBeVisible()
  expect(container.querySelector('.recharts-surface')).toBeNull()
})

it('muestra el valor de cada vaca y conserva su proporción sin depender del cursor', () => {
  const { container } = render(<DirectionChart title="Producción por vaca" subtitle="Litros" type="horizontal" unit="L"
    data={[{ name: 'KOT-V001', value: 100 }, { name: 'KOT-V002', value: 50 }]} series={series} />)
  expect(within(screen.getByRole('list')).getByText('50 L')).toBeVisible()
  expect([...container.querySelectorAll<HTMLElement>('.dir-inline-track span')].map(bar => bar.style.width)).toEqual(['100%', '50%'])
})

it('expresa la participación de uno o varios turnos respecto al total', () => {
  const chart = (morning: number, afternoon?: number) => <DirectionChart title="Producción por turno" subtitle="Litros" type="distribution" unit="L"
    data={[{ name: 'Mañana', value: morning }, ...(afternoon === undefined ? [] : [{ name: 'Tarde', value: afternoon }])]} series={series} />
  const { rerender } = render(chart(100))
  expect(screen.getByText('100 % del total')).toBeVisible()
  rerender(chart(75, 25))
  expect(screen.getByText('75 % del total')).toBeVisible()
  expect(screen.getByText('25 % del total')).toBeVisible()
  rerender(chart(0, 0))
  expect(screen.queryByText(/% del total/)).not.toBeInTheDocument()
})
