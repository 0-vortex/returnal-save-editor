import { Link } from '@tanstack/react-router'

export function NotFound() {
  return (
    <main className="band simple">
      <div className="wrap">
        <h1>Page not found</h1>
        <p className="sub">That page isn't here.</p>
        <Link to="/" className="btn pri">
          Back to the editor
        </Link>
      </div>
    </main>
  )
}
