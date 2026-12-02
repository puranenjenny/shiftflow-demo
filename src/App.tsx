import { Header } from './components/Header'
import { EmployeeView } from './views/EmployeeView'
import { SupervisorView } from './views/SupervisorView'
import { useApp } from './state/AppContext'
import type { Notice } from './state/appState'

const NOTICE_TEXT: Record<Notice, string> = {
  'week-refreshed':
    'Uusi viikko alkoi, joten kuvitteellinen demodata on päivitetty kuluvalle viikolle. Aiemmat muutokset on poistettu.',
  'storage-recovered':
    'Selaimen tallennettua demodataa ei voitu lukea, joten alkuperäinen demodata on palautettu.',
  'storage-outdated':
    'Sovellus on päivittynyt, eikä aiemmin tallennettu demodata ole enää yhteensopiva. Alkuperäinen demodata on palautettu.',
}

export default function App() {
  const { state, dispatch } = useApp()
  return (
    <>
      <a className="skip-link" href="#main">
        Siirry sisältöön
      </a>
      <Header />
      {state.notice && (
        <div className="notice" role="status">
          <p>{NOTICE_TEXT[state.notice]}</p>
          <button type="button" className="secondary-button" onClick={() => dispatch({ type: 'dismiss-notice' })}>
            Sulje
          </button>
        </div>
      )}
      <main id="main" tabIndex={-1}>
        {state.role === 'supervisor' ? <SupervisorView /> : <EmployeeView />}
      </main>
      <footer className="app-footer">
        <p className="app-footer-note">
          Demo: kaikki tiedot ovat kuvitteellisia. Viestit ja vastaukset simuloidaan samassa selaimessa.
        </p>
        <span>ShiftFlow · Demosovellus</span>
        <a href="https://github.com/puranenjenny/shiftflow-demo/blob/main/DEMO.md" target="_blank" rel="noopener noreferrer">
          Demo-ohjeet
        </a>
        <span>v{__APP_VERSION__}</span>
      </footer>
    </>
  )
}
