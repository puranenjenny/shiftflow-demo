import { renderToString } from 'react-dom/server'
import { describe, expect, it } from 'vitest'
import App from '../App'
import { AppProvider } from '../state/AppProvider'

describe('App render smoke test', () => {
  const html = renderToString(
    <AppProvider>
      <App />
    </AppProvider>,
  )

  it('renders the header with the renamed reset button', () => {
    expect(html).toContain('ShiftFlow')
    expect(html).toContain('Palauta alkutilaan</button>')
    expect(html).not.toContain('Palauta demo')
  })

  it('renders the accessible confirmation dialog markup', () => {
    expect(html).toContain('<dialog')
    expect(html).toContain('aria-labelledby="confirm-dialog-title"')
    expect(html).toContain('aria-describedby="confirm-dialog-description"')
    expect(html).toContain('Peruuta')
    expect(html).toContain('alkuperäinen kuvitteellinen demodata palautetaan')
  })
})
