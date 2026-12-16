import { describe, expect, it } from 'vitest'
import {
  formatDuration,
  normalizeQuantity,
  reportInput,
  totalMinutes,
  validMaterials,
  validTimeRows,
} from './reportForm'
import type { TimeRow } from './reportForm'
const time: TimeRow = {
  key: 1,
  date: '2000-01-01',
  kind: 'labor',
  minutes: '90',
  description: ' Repair ',
}
describe('report form', () => {
  it('validates integer minutes and date totals', () => {
    expect(validTimeRows([time], '2000-01-01')).toBe(true)
    expect(validTimeRows([{ ...time, minutes: '1440' }, time], '2000-01-01')).toBe(false)
    expect(validTimeRows([{ ...time, minutes: '1.5' }], '2000-01-01')).toBe(false)
    expect(validTimeRows([{ ...time, date: '2000-02-30' }], '2000-12-31')).toBe(false)
    expect(validTimeRows([time], '1999-12-31')).toBe(false)
  })
  it('normalizes decimal commas but rejects invalid or excessive quantities', () => {
    const material = { key: 1, description: 'Copper pipe', quantity: '2,5', unit: 'm' }
    expect(normalizeQuantity(material.quantity)).toBe('2.5')
    expect(validMaterials([material])).toBe(true)
    for (const quantity of ['0', '-1', '1.0001', '1000000', '1e2'])
      expect(validMaterials([{ ...material, quantity }])).toBe(false)
  })
  it('builds the API input without row keys', () => {
    const form = new FormData()
    form.set('summary', ' Fixed heating ')
    form.set('outcome', 'completed')
    expect(
      reportInput(form, [time], [{ key: 2, description: ' Pipe ', quantity: '2,5', unit: ' m ' }]),
    ).toEqual({
      outcome: 'completed',
      summary: 'Fixed heating',
      notes: null,
      time_entries: [{ date: time.date, kind: 'labor', minutes: 90, description: 'Repair' }],
      materials: [{ description: 'Pipe', quantity: '2.5', unit: 'm' }],
    })
  })
  it('calculates and displays the recorded duration', () => {
    expect(totalMinutes([time, { ...time, minutes: '15' }])).toBe(105)
    expect(formatDuration(105, 'h', 'min')).toBe('1 h 45 min')
    expect(formatDuration(15, 'h', 'min')).toBe('15 min')
  })
})
