import type { ReactNode } from 'react'
import { CatchBoundary } from '@tanstack/react-router'

// Keeps a failure in one section (an odd save, a browser quirk) from taking the
// whole page down: the section shows the error and a retry, the rest keeps working.
export function Guard({ name, children }: { name: string; children: ReactNode }) {
  return (
    <CatchBoundary
      getResetKey={() => name}
      errorComponent={({ error, reset }) => (
        <section className="band">
          <div className="wrap">
            <p className="note err" role="alert">
              {name} failed: {error instanceof Error ? error.message : String(error)}
            </p>
            <div className="tbtns">
              <button type="button" onClick={reset}>
                Try again
              </button>
            </div>
          </div>
        </section>
      )}
    >
      {children}
    </CatchBoundary>
  )
}
