'use client'

import { useEffect } from 'react'
import Script from 'next/script'
import { track } from '@vercel/analytics'

// Measures the actions that turn visitors into customers: tapping the phone number and opening directions.
//
// - Google Analytics 4: property "Fresh Wash Washateria - Cullen" (558756424), web stream 16120648660, Measurement ID G-PNRYEYEVJM.
//   The Measurement ID is public (it appears in every page's HTML), so it lives here; NEXT_PUBLIC_GA_MEASUREMENT_ID
//   can override it. GA4 loads on the production site only, so Vercel previews don't add test traffic.
// - Events: `phone_click` and `directions_click`, each with `link_location` (header, hero, footer...) and
//   `page_path`. Mark both as key events in GA4, then import them into Google Ads as conversions.
// - The same events are also sent to Vercel Web Analytics (custom events need a Vercel Pro plan to be recorded).

const isProduction = process.env.NEXT_PUBLIC_VERCEL_ENV
  ? process.env.NEXT_PUBLIC_VERCEL_ENV === 'production'
  : process.env.NODE_ENV === 'production'
const gaId = isProduction ? process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID || 'G-PNRYEYEVJM' : undefined

type Gtag = (...args: unknown[]) => void
declare global {
  interface Window {
    gtag?: Gtag
    dataLayer?: unknown[]
  }
}

export function classifyLink(href: string): 'phone_click' | 'directions_click' | null {
  if (href.startsWith('tel:')) return 'phone_click'
  if (/^https:\/\/(maps\.app\.goo\.gl|(www\.)?google\.[a-z.]+\/maps|maps\.google\.)/i.test(href)) return 'directions_click'
  return null
}

// Nearest landmark section, so reports show which button was used (hero, mobile bar, footer...).
function linkLocation(el: Element): string {
  const section = el.closest('header, footer, nav[aria-label], section[id], [data-track-location]')
  if (!section) return 'page'
  return (
    section.getAttribute('data-track-location') ||
    section.id ||
    section.getAttribute('aria-label') ||
    section.tagName.toLowerCase()
  )
}

export function ConversionTracking() {
  useEffect(() => {
    function onClick(e: MouseEvent) {
      const link = (e.target as Element | null)?.closest?.('a[href]')
      if (!link) return
      const event = classifyLink(link.getAttribute('href') ?? '')
      if (!event) return
      const params = { link_location: linkLocation(link), page_path: window.location.pathname }
      window.gtag?.('event', event, params)
      try {
        track(event, params)
      } catch {
        // Analytics must never block a call or a directions tap.
      }
    }
    // Capture phase so the event is queued before the browser leaves for the dialer or Maps.
    document.addEventListener('click', onClick, { capture: true })
    return () => document.removeEventListener('click', onClick, { capture: true })
  }, [])

  if (!gaId) return null
  return (
    <>
      <Script src={`https://www.googletagmanager.com/gtag/js?id=${gaId}`} strategy="afterInteractive" />
      <Script id="ga4-init" strategy="afterInteractive">
        {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}window.gtag=gtag;gtag('js',new Date());gtag('config',${JSON.stringify(gaId)});`}
      </Script>
    </>
  )
}
