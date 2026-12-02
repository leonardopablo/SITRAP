const states: Record<string, string> = {
  SOLICITADO: 'Solicitado', AJUSTE_PENDIENTE: 'Ajuste pendiente', RESERVADO: 'Reservado', PAGADO: 'Pagado',
  EN_PREPARACION: 'En preparación', LISTO_PARA_DESPACHAR: 'Listo para despachar', EN_RUTA: 'En ruta',
  EN_PUNTO: 'En el punto de venta', ENTREGADO: 'Entregado', RECHAZADO: 'Rechazado', CANCELADO: 'Cancelado',
  VENCIDO: 'Vencido', RESERVA_VENCIDA: 'Reserva vencida',
}
export const saleStateLabel = (state: string) => states[state] ?? 'Estado no disponible'
