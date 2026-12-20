import { Link, rootRouteId, useMatch, useRouter } from '@tanstack/react-router'
import type { ErrorComponentProps } from '@tanstack/react-router'

export function DefaultCatchBoundary({ error }: ErrorComponentProps) {
  const router = useRouter()
  const isRoot = useMatch({ strict: false, select: (state) => state.id === rootRouteId })

  return (
    <main className="band simple">
      <div className="wrap">
        <h1>Something broke.</h1>
        <p className="sub">{error instanceof Error ? error.message : 'An unexpected error happened.'}</p>
        <div className="tbtns">
          <button type="button" className="pri" onClick={() => router.invalidate()}>
            Try again
          </button>
          {isRoot ? (
            <Link to="/" className="btn">
              Home
            </Link>
          ) : (
            <button type="button" onClick={() => window.history.back()}>
              Back
            </button>
          )}
        </div>
      </div>
    </main>
  )
}
