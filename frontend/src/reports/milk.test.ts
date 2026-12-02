import { cowTotals, type CowMetric } from './milk'

it('ordena por litros y distingue cero registrado de ausencia de datos', () => {
  const cow = (code: string, name: string, liters: string, recorded_days: number): CowMetric => ({
    animal_id: code, code, name, liters, recorded_days, days_present: 1,
    days_without_record: 1 - recorded_days, average_per_recorded_day: recorded_days ? liters : null,
  })
  const result = cowTotals([cow('A', '', '0.000', 0), cow('B', 'Nube', '0.000', 1), cow('C', ' Gloria ', '2.125', 1)])
  expect(result.map(({ code, name, total }) => ({ code, name, total }))).toEqual([
    { code: 'C', name: 'Gloria', total: 2.125 },
    { code: 'B', name: 'Nube', total: 0 },
    { code: 'A', name: '', total: null },
  ])
})
