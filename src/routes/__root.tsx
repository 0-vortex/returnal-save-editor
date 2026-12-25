import { type ReactNode, useEffect } from 'react'
import { HeadContent, Scripts, createRootRoute } from '@tanstack/react-router'
import appCss from '../styles.css?url'

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      { title: 'Returnal save editor' },
      {
        name: 'description',
        content:
          'Inspect, edit and diff Returnal PC saves in the browser, and prove each change in game one at a time: a lossless save format, the game’s own field schema, experiments, snapshots and a reference-save name finder.',
      },
      { name: 'theme-color', content: '#0d383b' },
    ],
    links: [
      { rel: 'stylesheet', href: appCss },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossOrigin: 'anonymous' },
    ],
  }),
  shellComponent: RootDocument,
})

// The web fonts' stylesheet is added once the page runs, not in the prerendered head: there it
// blocks the first paint until Google answers. Until it arrives the system fonts show.
const FONTS = 'https://fonts.googleapis.com/css2?family=Chakra+Petch:wght@500;600;700&family=Inter:wght@400;500;600;700&display=swap'

function RootDocument({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (document.querySelector(`link[href="${FONTS}"]`)) return
    const link = document.createElement('link')
    link.rel = 'stylesheet'
    link.href = FONTS
    document.head.append(link)
  }, [])
  return (
    <html lang="en">
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  )
}
