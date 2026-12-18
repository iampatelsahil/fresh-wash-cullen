'use client'

import { useEffect, useRef, useState } from 'react'
import { CheckCircle2, ImagePlus, Loader2 } from 'lucide-react'
import { days, type Field, type FormKind, forms, jobFields, MAX_JOBS, todayIso, validateStep, type Values } from '@/lib/application'
import { cn } from '@/lib/utils'

const ORIGINAL_MAX = 15 * 1024 * 1024

// Shrinks the photo on the phone (max 1280 px, JPEG) so uploads are fast and small; also drops location data.
async function shrinkPhoto(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file)
  const scale = Math.min(1, 1280 / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d')!.drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return canvas.toDataURL('image/jpeg', 0.85)
}

const inputClass =
  'mt-1.5 block w-full rounded-xl border border-border bg-background px-3.5 py-3 text-base text-foreground shadow-xs outline-none focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/25 aria-invalid:border-destructive'

export function ApplicationForm({ form: kind = 'washateria' }: { form?: FormKind } = {}) {
  const form = forms[kind]
  const { steps, shiftOptions } = form
  const [stepIndex, setStepIndex] = useState(0)
  const [values, setValues] = useState<Values>({ state: 'TX' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [jobCount, setJobCount] = useState(1)
  const [photo, setPhoto] = useState<string | null>(null)
  const [status, setStatus] = useState<'idle' | 'sending' | 'error' | 'done'>('idle')
  const [message, setMessage] = useState('')
  const [reference, setReference] = useState('')
  const startedAt = useRef(Date.now())
  const top = useRef<HTMLDivElement>(null)
  const step = steps[stepIndex]
  const last = stepIndex === steps.length - 1

  // Bring the top of the step (or the confirmation) into view, below the sticky header.
  const firstRender = useRef(true)
  useEffect(() => {
    if (firstRender.current) return void (firstRender.current = false)
    if (status === 'sending') return
    const y = (top.current?.getBoundingClientRect().top ?? 0) + window.scrollY - 96
    window.scrollTo({ top: Math.max(0, y) })
  }, [stepIndex, status])

  const set = (name: string, value: string) => {
    setValues((v) => ({ ...v, [name]: value }))
    if (errors[name]) setErrors(({ [name]: _, ...rest }) => rest)
  }

  async function onPhoto(file: File | undefined) {
    if (!file) return
    if (!['image/jpeg', 'image/png'].includes(file.type)) return setErrors((e) => ({ ...e, photo: 'Please choose a JPG or PNG photo.' }))
    if (file.size > ORIGINAL_MAX) return setErrors((e) => ({ ...e, photo: 'That photo is over 15 MB. Please choose a smaller one.' }))
    try {
      setPhoto(await shrinkPhoto(file))
      setErrors(({ photo: _, ...rest }) => rest)
    } catch {
      setErrors((e) => ({ ...e, photo: "We couldn't read that photo. Please try another one." }))
    }
  }

  function checkStep() {
    const e = validateStep(step, values, jobCount, form)
    if (step.id === 'about' && !photo) e.photo = 'Please upload a photo of yourself.'
    setErrors(e)
    if (Object.keys(e).length) {
      requestAnimationFrame(() => document.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return false
    }
    return true
  }

  async function submit() {
    if (!checkStep()) return
    setStatus('sending')
    setMessage('')
    try {
      const endpoint = location.hostname === 'www.freshwashcullen.com' ? 'https://freshwashcullen.com/api/apply' : '/api/apply'
      const res = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ form: kind, values, jobCount, photo, startedAt: startedAt.current, website: values.website ?? '' }),
      })
      const out = await res.json().catch(() => ({}))
      if (!res.ok || !out.ok) {
        if (out.errors) {
          const firstBad = steps.findIndex((s) => s.fields.some((f) => out.errors[f.name] || (f.type === 'jobs' && Object.keys(out.errors).some((k) => k.startsWith('job')))))
          setErrors(out.errors)
          if (firstBad >= 0) setStepIndex(firstBad)
        }
        throw new Error(out.error || "We couldn't send your application. Please try again.")
      }
      setReference(out.ref)
      setStatus('done')
    } catch (err) {
      // A TypeError means the request never got an answer (Safari says "Load failed", Chrome "Failed to fetch").
      setMessage(
        err instanceof Error && !(err instanceof TypeError)
          ? err.message
          : "We couldn't reach our server. Check your internet connection and tap Submit again. Your answers are still here.",
      )
      setStatus('error')
    }
  }

  if (status === 'done')
    return (
      <div ref={top} className="rounded-3xl border border-border bg-card p-6 text-center shadow-sm sm:p-10" role="status">
        <CheckCircle2 className="mx-auto size-14 text-primary" aria-hidden />
        <h2 className="mt-4 text-2xl font-extrabold">Application received!</h2>
        <p className="mt-2 text-muted-foreground">{form.thanks}</p>
        <p className="mt-4 text-sm">
          Your reference number: <strong className="tabular-nums">{reference}</strong>
        </p>
        {form.homeLink && (
          <a href="/" className="mt-6 inline-flex min-h-11 items-center rounded-full bg-primary px-6 font-bold text-primary-foreground hover:opacity-90">
            Back to FreshWash home
          </a>
        )}
      </div>
    )

  const renderField = (f: Field, name = f.name, required = f.required) => {
    const id = `f-${name}`
    const err = errors[name]
    const describedBy = [f.hint && `${id}-hint`, err && `${id}-err`].filter(Boolean).join(' ') || undefined
    const label = (
      <span className="block text-sm font-bold">
        {f.label}
        {required && <span className="text-destructive"> *</span>}
      </span>
    )
    const common = { id, 'aria-invalid': err ? true : undefined, 'aria-describedby': describedBy, 'aria-required': required || undefined }
    let control: React.ReactNode
    if (f.type === 'yesno')
      control = (
        <fieldset aria-describedby={describedBy}>
          <legend>{label}</legend>
          <div className="mt-2 grid grid-cols-2 gap-2">
            {['Yes', 'No'].map((o) => (
              <label
                key={o}
                className={cn(
                  'flex min-h-12 cursor-pointer items-center justify-center rounded-xl border text-base font-bold has-focus-visible:ring-3 has-focus-visible:ring-primary/25',
                  values[name] === o ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-background',
                  err && 'border-destructive',
                )}
              >
                <input type="radio" name={name} value={o} checked={values[name] === o} onChange={() => set(name, o)} className="sr-only" aria-invalid={err ? true : undefined} />
                {o}
              </label>
            ))}
          </div>
        </fieldset>
      )
    else if (f.type === 'consent')
      control = (
        <label className="flex min-h-12 cursor-pointer items-start gap-3 rounded-xl border border-border bg-background p-3.5">
          <input
            type="checkbox"
            {...common}
            checked={values[name] === 'Yes'}
            onChange={(e) => set(name, e.target.checked ? 'Yes' : '')}
            className="mt-0.5 size-5 shrink-0 accent-[var(--primary)]"
          />
          {label}
        </label>
      )
    else if (f.type === 'photo')
      control = (
        <div>
          {label}
          <label
            htmlFor={id}
            className={cn('mt-1.5 flex cursor-pointer items-center gap-4 rounded-xl border border-dashed bg-background p-3.5 has-focus-visible:ring-3 has-focus-visible:ring-primary/25', err ? 'border-destructive' : 'border-border')}
          >
            {photo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={photo} alt="Your photo preview" className="size-20 rounded-lg object-cover" />
            ) : (
              <span className="grid size-20 place-items-center rounded-lg bg-secondary text-primary">
                <ImagePlus className="size-8" aria-hidden />
              </span>
            )}
            <span className="text-sm font-bold text-primary">{photo ? 'Change photo' : 'Take or choose a photo'}</span>
            <input id={id} type="file" accept="image/jpeg,image/png" className="sr-only" aria-invalid={err ? true : undefined} aria-describedby={describedBy} onChange={(e) => onPhoto(e.target.files?.[0])} />
          </label>
        </div>
      )
    else if (f.type === 'select')
      control = (
        <label className="block">
          {label}
          <select {...common} value={values[name] ?? ''} onChange={(e) => set(name, e.target.value)} className={inputClass}>
            <option value="">Choose…</option>
            {f.options!.map((o) => (
              <option key={o}>{o}</option>
            ))}
          </select>
        </label>
      )
    else if (f.type === 'textarea')
      control = (
        <label className="block">
          {label}
          <textarea {...common} rows={3} maxLength={2000} value={values[name] ?? ''} onChange={(e) => set(name, e.target.value)} className={inputClass} />
        </label>
      )
    else
      control = (
        <label className="block">
          {label}
          <input
            {...common}
            type={f.type === 'number' ? 'text' : f.type}
            inputMode={f.type === 'number' ? 'numeric' : f.type === 'tel' ? 'tel' : undefined}
            autoComplete={f.autoComplete ?? 'off'}
            maxLength={f.maxLength ?? 300}
            max={f.name === 'dob' ? todayIso() : undefined}
            value={values[name] ?? ''}
            onChange={(e) => set(name, e.target.value)}
            className={inputClass}
          />
        </label>
      )
    return (
      <div key={name} className={cn('min-w-0', f.half ? 'col-span-1' : 'col-span-2')}>
        {control}
        {f.hint && (
          <p id={`${id}-hint`} className="mt-1.5 text-sm text-muted-foreground">
            {f.hint}
          </p>
        )}
        {err && (
          <p id={`${id}-err`} className="mt-1.5 text-sm font-bold text-destructive">
            {err}
          </p>
        )}
      </div>
    )
  }

  return (
    <div ref={top} className="scroll-mt-24">
      <div className="mb-5">
        <p className="text-sm font-bold text-primary">
          Step {stepIndex + 1} of {steps.length}
        </p>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-secondary" aria-hidden>
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${((stepIndex + 1) / steps.length) * 100}%` }} />
        </div>
      </div>
      <form
        noValidate
        onSubmit={(e) => {
          e.preventDefault()
          if (last) submit()
          else if (checkStep()) setStepIndex((i) => i + 1)
        }}
        className="rounded-3xl border border-border bg-card p-5 shadow-sm sm:p-8"
      >
        <h2 className="text-2xl font-extrabold">{step.title}</h2>
        {step.intro && <p className="mt-1 font-semibold text-muted-foreground">{step.intro}</p>}
        {step.notices && (
          <div className="mt-4 space-y-3 rounded-2xl bg-secondary/60 p-4 text-sm leading-relaxed">
            {step.notices.map((n) => (
              <p key={n}>{n}</p>
            ))}
          </div>
        )}
        <div className="mt-5 grid grid-cols-2 gap-x-3 gap-y-5">
          {step.fields
            .filter((f) => !f.when || f.when(values))
            .map((f) => {
              if (f.type === 'availability')
                return (
                  <fieldset key={f.name} className="col-span-2" aria-describedby={errors.availability ? 'f-availability-err' : undefined}>
                    <legend className="text-sm font-bold">
                      {f.label} <span className="text-destructive">*</span>
                    </legend>
                    <div className="mt-2 space-y-2">
                      {days.map(([d, day]) => (
                        <label key={d} className="grid grid-cols-[6.5rem_1fr] items-center gap-2 text-sm font-semibold">
                          {day}
                          <select value={values[`avail_${d}`] ?? ''} onChange={(e) => set(`avail_${d}`, e.target.value)} className={cn(inputClass, 'mt-0 py-2.5')}>
                            <option value="">Choose…</option>
                            {shiftOptions.map((o) => (
                              <option key={o}>{o}</option>
                            ))}
                          </select>
                        </label>
                      ))}
                    </div>
                    {errors.availability && (
                      <p id="f-availability-err" className="mt-1.5 text-sm font-bold text-destructive">
                        {errors.availability}
                      </p>
                    )}
                  </fieldset>
                )
              if (f.type === 'jobs')
                return (
                  <div key={f.name} className="col-span-2 space-y-5">
                    <p className="text-sm text-muted-foreground">{f.label}</p>
                    {Array.from({ length: jobCount }, (_, i) => i + 1).map((n) => (
                      <fieldset key={n} className="grid grid-cols-2 gap-x-3 gap-y-4 rounded-2xl border border-border p-4">
                        <legend className="px-1 text-sm font-extrabold">{n === 1 ? 'Most recent job' : `Job ${n}`}</legend>
                        {jobFields.map((jf) => renderField(jf, `job${n}_${jf.name}`, jf.required && n === 1))}
                        {n === jobCount && n > 1 && (
                          <button type="button" onClick={() => setJobCount(n - 1)} className="col-span-2 justify-self-start text-sm font-bold text-destructive underline">
                            Remove this job
                          </button>
                        )}
                      </fieldset>
                    ))}
                    {jobCount < MAX_JOBS && (
                      <button
                        type="button"
                        onClick={() => setJobCount((c) => c + 1)}
                        className="inline-flex min-h-11 items-center rounded-full border border-primary px-5 text-sm font-bold text-primary hover:bg-primary/5"
                      >
                        + Add another job
                      </button>
                    )}
                  </div>
                )
              return renderField(f)
            })}
          {last && (
            <p className="col-span-2 text-sm text-muted-foreground">
              Date: <span className="tabular-nums">{todayIso()}</span>
            </p>
          )}
        </div>

        {/* Spam trap: hidden from people, bots fill it in. */}
        <div aria-hidden className="absolute -left-[9999px] h-0 overflow-hidden">
          <label>
            Website
            <input tabIndex={-1} autoComplete="off" value={values.website ?? ''} onChange={(e) => set('website', e.target.value)} />
          </label>
        </div>

        {Object.keys(errors).length > 0 && (
          <p className="mt-5 rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive" role="alert">
            Please fix the answers marked in red.
          </p>
        )}
        {status === 'error' && (
          <p className="mt-5 rounded-xl bg-destructive/10 p-3 text-sm font-bold text-destructive" role="alert">
            {message}
          </p>
        )}

        <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
          {stepIndex > 0 ? (
            <button type="button" onClick={() => (setErrors({}), setStepIndex((i) => i - 1))} className="inline-flex min-h-12 items-center rounded-full border border-border px-6 font-bold hover:bg-muted">
              Back
            </button>
          ) : (
            <span />
          )}
          <button
            type="submit"
            disabled={status === 'sending'}
            className="inline-flex min-h-12 items-center gap-2 rounded-full bg-primary px-7 font-bold text-primary-foreground hover:opacity-90 disabled:opacity-60"
          >
            {status === 'sending' && <Loader2 className="size-4 animate-spin" aria-hidden />}
            {last ? (status === 'sending' ? 'Sending…' : 'Submit application') : 'Next'}
          </button>
        </div>
      </form>
    </div>
  )
}
