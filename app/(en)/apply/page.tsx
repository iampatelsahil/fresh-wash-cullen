import { CalendarClock, ClipboardList, Clock, DollarSign, Smartphone } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { SkipLink } from '@/components/skip-link'
import { ApplicationForm } from '@/components/application-form'
import { breadcrumbSchema, jobPostingSchema, JsonLd } from '@/components/local-business-schema'
import { job } from '@/lib/business'
import { pageMetadata } from '@/lib/metadata'

export const metadata = pageMetadata({
  path: '/apply',
  title: 'Careers: Washateria Attendant Jobs in Houston 77048 | FreshWash Washateria',
  description:
    `We're hiring Washateria Attendants at ${job.pay} at FreshWash Washateria on Old Chocolate Bayou Rd, Houston. Apply online from your phone in about 10 minutes.`,
  shareDescription: "We're hiring Washateria Attendants. Apply online from your phone.",
})

const tips = [
  { icon: Clock, text: 'Takes about 10 minutes' },
  { icon: Smartphone, text: 'Works on any phone' },
  { icon: ClipboardList, text: 'Have your work history and a photo of yourself ready' },
]

export default function Apply() {
  return (
    <>
      <JsonLd
        graph={[
          breadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Careers', path: '/apply' },
          ]),
          jobPostingSchema(),
        ]}
      />
      <SkipLink />
      <SiteHeader />
      <main id="main" tabIndex={-1} className="bg-secondary/40 outline-none">
        <div className="mx-auto max-w-2xl px-safe py-8 sm:py-12">
          <nav aria-label="Breadcrumb" className="text-sm font-semibold text-muted-foreground">
            <a href="/" className="hover:text-primary hover:underline">
              Home
            </a>
            <span aria-hidden> / </span>
            <span aria-current="page">Careers</span>
          </nav>
          <h1 className="mt-3 text-3xl font-extrabold tracking-tight sm:text-4xl">We&apos;re Hiring at FreshWash Washateria!</h1>
          <p className="mt-3 text-lg text-muted-foreground">
            We&apos;re looking for dependable and friendly Washateria Attendants to join our team. Interested in working with us? Complete our
            online employment application below.
          </p>
          <dl className="mt-5 grid gap-2 sm:grid-cols-2">
            <div className="flex items-center gap-3 rounded-xl bg-background p-3">
              <DollarSign className="size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Pay</dt>
                <dd className="text-lg font-extrabold">{job.pay}</dd>
              </div>
            </div>
            <div className="flex items-center gap-3 rounded-xl bg-background p-3">
              <CalendarClock className="size-5 shrink-0 text-primary" aria-hidden />
              <div>
                <dt className="text-xs font-bold uppercase tracking-wide text-muted-foreground">Shifts</dt>
                <dd className="font-bold">
                  <span className="whitespace-nowrap">Mornings 7 AM – 3 PM</span> · <span className="whitespace-nowrap">Evenings 3 PM – 11 PM</span>
                </dd>
              </div>
            </div>
          </dl>
          <ul className="mt-5 grid gap-2 sm:grid-cols-3">
            {tips.map(({ icon: Icon, text }) => (
              <li key={text} className="flex items-center gap-2 rounded-xl bg-background p-3 text-sm font-semibold">
                <Icon className="size-5 shrink-0 text-primary" aria-hidden />
                {text}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">
            Fields marked <span className="text-destructive">*</span> are required. Your application goes privately to the store owner and is
            never shown on this website.
          </p>
          <div className="mt-6">
            <ApplicationForm />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
