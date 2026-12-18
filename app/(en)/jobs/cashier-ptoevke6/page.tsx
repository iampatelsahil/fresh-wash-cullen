import type { Metadata } from 'next'
import { Clock, ClipboardList, Moon, Smartphone } from 'lucide-react'
import { ApplicationForm } from '@/components/application-form'
import { GAS_POSITION } from '@/lib/application'

// Invite-only job application for the gas station (Cashier, night shift).
// Private: reachable only by its link / QR code. Not linked from the site, not in the sitemap,
// and marked noindex so search engines leave it out. No store name or address on purpose.
export const metadata: Metadata = {
  title: { absolute: `Job Application – ${GAS_POSITION}` },
  description: 'Invite-only job application.',
  robots: { index: false, follow: false, nocache: true, googleBot: { index: false, follow: false } },
  alternates: { canonical: null },
  openGraph: null,
  twitter: null,
}

const tips = [
  { icon: Clock, text: 'Takes about 10 minutes' },
  { icon: Smartphone, text: 'Works on any phone' },
  { icon: ClipboardList, text: 'Have your work history and a photo of yourself ready' },
]

export default function GasStationApplication() {
  return (
    <main id="main" tabIndex={-1} className="min-h-dvh bg-secondary/40 outline-none">
      <div className="mx-auto max-w-2xl px-safe py-8 sm:py-12">
        <p className="text-sm font-bold uppercase tracking-wide text-primary">Invite-only application</p>
        <h1 className="mt-2 text-3xl font-extrabold tracking-tight sm:text-4xl">Gas Station Cashier – Night Shift</h1>
        <p className="mt-3 text-lg text-muted-foreground">
          You&apos;ve been invited to apply for a cashier position on our night shift. Please complete the application below.
        </p>
        <div className="mt-5 flex items-center gap-3 rounded-xl bg-background p-3">
          <Moon className="size-5 shrink-0 text-primary" aria-hidden />
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Position</p>
            <p className="text-lg font-extrabold">{GAS_POSITION}</p>
          </div>
        </div>
        <ul className="mt-5 grid gap-2 sm:grid-cols-3">
          {tips.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-2 rounded-xl bg-background p-3 text-sm font-semibold">
              <Icon className="size-5 shrink-0 text-primary" aria-hidden />
              {text}
            </li>
          ))}
        </ul>
        <p className="mt-4 text-sm text-muted-foreground">
          Fields marked <span className="text-destructive">*</span> are required. Your application goes privately to the owner and is never
          shown on this website. Please don&apos;t share this link.
        </p>
        <div className="mt-6">
          <ApplicationForm form="gas" />
        </div>
      </div>
    </main>
  )
}
