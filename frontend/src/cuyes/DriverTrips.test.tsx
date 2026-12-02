import { fireEvent, render, screen, within } from '@testing-library/react'
import { useState } from 'react'
import { vi } from 'vitest'
import { DriverTrips } from './DriverTrips'
import type { Sale } from './salesTypes'

function trip(id: string, state: string): Sale {
  return {
    id, code: `CUY-${id}`, center_id: 'center', center: 'Kotosh', mode: 'PUNTO',
    point: { id: 'point', name: 'Punto Unheval' }, driver: null, state, display_state: state,
    stage: 3, version: 1, shortage: false, financial_hold: false, client: { name: 'Cliente de prueba' },
    lines: [], actions: [], updated_at: '2026-11-30T18:00:00Z', reservation: null, preparation: null,
    dispatch: null, deliveries: [], ready_to_dispatch: false,
  }
}

it('filtra viajes, confirma la llegada autorizada y vuelve a la misma bandeja', () => {
  const orders = [trip('01', 'EN_PREPARACION'), { ...trip('02', 'EN_RUTA'), actions: ['SALE_ARRIVE'] }, trip('03', 'ENTREGADO')]
  const perform = vi.fn().mockResolvedValue(true)
  function Harness() {
    const [selected, choose] = useState('')
    return <DriverTrips orders={orders} selected={selected} order={orders.find(order => order.id === selected)}
      choose={choose} online mock={false} loading={false} busy={false} refresh={() => {}} perform={perform} feedback={null} />
  }
  render(<Harness />)
  const list = () => within(screen.getByRole('table', { name: 'Viajes asignados' }))
  expect(list().getAllByRole('row')).toHaveLength(4)
  fireEvent.click(screen.getByRole('button', { name: 'En ruta' }))
  expect(list().getAllByRole('row')).toHaveLength(2)
  fireEvent.click(list().getByRole('button', { name: 'Ver viaje CUY-02' }))
  expect(screen.getByRole('heading', { name: 'Detalle del viaje' })).toHaveFocus()
  const arrive = screen.getByRole('button', { name: 'Confirmar llegada al punto de venta' })
  expect(arrive).toBeDisabled()
  fireEvent.change(screen.getByLabelText('Motivo de la acción'), { target: { value: 'Llegada verificada' } })
  fireEvent.change(screen.getByLabelText('Quién realiza físicamente la entrega'), { target: { value: 'Conductor' } })
  fireEvent.change(screen.getByLabelText('Referencia de conformidad del cliente / entrega'), { target: { value: 'Recepción 02' } })
  fireEvent.click(arrive)
  expect(perform).toHaveBeenCalledWith('SALE_ARRIVE', {
    reason: 'Llegada verificada', physical_responsible: 'Conductor', reference: 'Recepción 02', delivered_to_client: false,
  })
  fireEvent.click(screen.getByRole('button', { name: 'Volver a viajes' }))
  expect(screen.getByRole('button', { name: 'En ruta' })).toHaveAttribute('aria-pressed', 'true')
  expect(list().getByRole('button', { name: 'Ver viaje CUY-02' })).toBeVisible()
})

it('envía la conformidad con la preparación y ronda autorizadas', () => {
  const order = { ...trip('01', 'EN_PREPARACION'), actions: ['SALE_PICKUP'],
    preparation: { id: 'prep', round: 2, items: [], other_allocations: [], conformities: [] } }
  const perform = vi.fn().mockResolvedValue(true)
  render(<DriverTrips orders={[order]} selected={order.id} order={order} choose={() => {}} online mock={false}
    loading={false} busy={false} refresh={() => {}} perform={perform} feedback={null} />)
  fireEvent.change(screen.getByLabelText('Motivo de la acción'), { target: { value: 'Conteo conforme' } })
  fireEvent.click(screen.getByRole('button', { name: 'Estoy conforme con las cantidades a recoger' }))
  expect(perform).toHaveBeenCalledWith('SALE_PICKUP', { preparation_id: 'prep', round: 2, shed_ids: [], reason: 'Conteo conforme' })
})
