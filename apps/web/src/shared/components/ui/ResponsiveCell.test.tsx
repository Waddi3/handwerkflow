import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { ResponsiveCell } from './ResponsiveCell'

describe('ResponsiveCell', () => {
  it('preserves the accessible table, the localized visible label and the original action', () => {
    render(
      <table role="table">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Arbeitsbericht
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup">
          <tr role="row">
            <ResponsiveCell label="Arbeitsbericht">
              <a href="/reports/1">Heizungsreparatur</a>
            </ResponsiveCell>
          </tr>
        </tbody>
      </table>,
    )
    expect(screen.getByRole('columnheader', { name: 'Arbeitsbericht' })).toBeVisible()
    const cell = screen.getByRole('cell')
    expect(within(cell).getByText('Arbeitsbericht')).toHaveAttribute('aria-hidden', 'true')
    expect(within(cell).getByRole('link', { name: 'Heizungsreparatur' })).toHaveAttribute(
      'href',
      '/reports/1',
    )
  })
})
