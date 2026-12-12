import { describe, expect, it } from 'vitest'

describe('Testing environment', () => {
  it('provides a browser-like DOM environment', () => {
    expect(document.body).toBeInTheDocument()
  })

  it('supports DOM assertions', () => {
    const element = document.createElement('div')

    element.textContent = 'HandwerkFlow'

    expect(element).toHaveTextContent('HandwerkFlow')
  })
})
