import { Link } from 'react-router'

export default function NotFoundPage() {
  return (
    <main>
      <h1>404</h1>
      <h2>Seite nicht gefunden</h2>

      <p>Die angeforderte Seite konnte nicht gefunden werden.</p>

      <Link to="/">Zur Startseite</Link>
    </main>
  )
}
