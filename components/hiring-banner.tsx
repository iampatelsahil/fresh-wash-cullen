import { BriefcaseBusiness } from 'lucide-react'
import { job } from '@/lib/business'

export function HiringBanner() {
  return (
    <section aria-labelledby="hiring-title" className="px-safe py-10 md:py-14">
      <div className="mx-auto flex max-w-6xl flex-col items-start gap-5 rounded-3xl bg-primary p-6 text-primary-foreground sm:flex-row sm:items-center sm:justify-between sm:p-8">
        <div className="flex items-start gap-4">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-primary-foreground/15">
            <BriefcaseBusiness className="size-6" aria-hidden />
          </span>
          <div>
            <h2 id="hiring-title" className="text-2xl font-extrabold">
              We&apos;re Hiring at FreshWash Washateria!
            </h2>
            <p className="mt-1 max-w-2xl text-primary-foreground/90">
              We&apos;re looking for dependable and friendly Washateria Attendants to join our team. Interested in working with us? Complete our
              online employment application.
            </p>
            <p className="mt-2 text-lg font-extrabold">Pay: {job.pay}</p>
          </div>
        </div>
        <a
          href="/apply"
          className="inline-flex min-h-12 shrink-0 items-center rounded-full bg-background px-7 font-extrabold text-primary hover:bg-background/90"
        >
          Apply Now
        </a>
      </div>
    </section>
  )
}
