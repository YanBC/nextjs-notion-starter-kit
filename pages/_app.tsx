// global styles shared across the entire site
import * as React from 'react'
import type { AppProps } from 'next/app'
import { useRouter } from 'next/router'

import * as Fathom from 'fathom-client'
// used for rendering equations (optional)
import 'katex/dist/katex.min.css'
import type { PostHog } from 'posthog-js'
// used for code syntax highlighting (optional)
import 'prismjs/themes/prism-coy.css'
// core styles shared by all of react-notion-x (required)
import 'react-notion-x/src/styles.css'
import 'styles/global.css'
// this might be better for dark mode
// import 'prismjs/themes/prism-okaidia.css'
// global style overrides for notion
import 'styles/notion.css'
// global style overrides for prism theme (optional)
import 'styles/prism-theme.css'

import { bootstrap } from '@/lib/bootstrap-client'
import {
  fathomConfig,
  fathomId,
  isServer,
  posthogConfig,
  posthogId,
  posthogOptOutParam
} from '@/lib/config'

if (!isServer) {
  bootstrap()
}

export default function App({ Component, pageProps }: AppProps) {
  const router = useRouter()

  React.useEffect(() => {
    let posthog: PostHog | null = null
    let cancelled = false

    function onRouteChangeComplete(
      _url: string,
      { shallow }: { shallow: boolean }
    ) {
      // shallow route changes only rewrite the query string of the current
      // page (e.g. dropping ?notrack below), so they aren't new pageviews
      if (shallow) {
        return
      }

      if (fathomId) {
        Fathom.trackPageview()
      }

      posthog?.capture('$pageview')
    }

    if (fathomId) {
      Fathom.load(fathomId, fathomConfig)
    }

    if (posthogId) {
      // read before the parameter is stripped from the URL below
      const optOut = new URLSearchParams(window.location.search).get(
        posthogOptOutParam
      )

      // posthog-js is large, so load it in its own chunk after hydration
      // rather than in the bundle that every page waits for
      import('posthog-js').then(({ default: client }) => {
        if (cancelled) {
          return
        }

        client.init(posthogId, posthogConfig)

        if (optOut === '1') {
          client.opt_out_capturing()
        } else if (optOut === '0') {
          client.opt_in_capturing()
        }

        posthog = client
      })
    }

    router.events.on('routeChangeComplete', onRouteChangeComplete)

    return () => {
      cancelled = true
      router.events.off('routeChangeComplete', onRouteChangeComplete)
    }
  }, [router.events])

  React.useEffect(() => {
    // drop ?notrack from the address bar once it has been read, so a copied
    // link doesn't opt out whoever opens it
    if (!router.isReady || !(posthogOptOutParam in router.query)) {
      return
    }

    const query = { ...router.query }
    delete query[posthogOptOutParam]
    router.replace({ pathname: router.pathname, query }, undefined, {
      shallow: true
    })
  }, [router])

  return <Component {...pageProps} />
}
