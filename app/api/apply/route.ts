import { NextResponse } from 'next/server'
import { forms, MAX_JOBS, PHOTO_MAX_BYTES, toRow, validateAll, type Values } from '@/lib/application'

// Receives an application from /apply, checks it, and hands it to the owner's Google Apps Script,
// which saves the row in a private Google Sheet, the photo in a private Drive folder, and emails the owner.
// Secrets live in Vercel environment variables only: APPLY_SCRIPT_URL and APPLY_SCRIPT_SECRET.

export const runtime = 'nodejs'
export const dynamic = 'force-dynamic'

const MIN_FILL_MS = 20_000 // a person needs far longer than this; bots post instantly
// A form opened on www.freshwashcullen.com posts to www, which redirects to freshwashcullen.com; the browser then
// treats it as cross-site and asks permission first (OPTIONS). This is a public form with no cookies or credentials,
// so any origin may post; the Apps Script secret stays on the server.
const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
  'Access-Control-Max-Age': '86400',
}
const json = (status: number, body: object) => NextResponse.json(body, { status, headers: { 'Cache-Control': 'no-store', ...CORS } })

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: CORS })
}

function photoType(bytes: Buffer): 'image/jpeg' | 'image/png' | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'image/png'
  return null
}

function reference(prefix = 'FW') {
  const d = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' }).replaceAll('-', '')
  const r = Math.random().toString(36).slice(2, 6).toUpperCase()
  return `${prefix}-${d}-${r}`
}

export async function POST(req: Request) {
  const scriptUrl = process.env.APPLY_SCRIPT_URL
  const secret = process.env.APPLY_SCRIPT_SECRET
  if (!scriptUrl || !secret) return json(503, { ok: false, error: 'Online applications are not available right now. Please ask our attendant.' })

  if (Number(req.headers.get('content-length') ?? 0) > 4_200_000) return json(413, { ok: false, error: 'The photo is too large. Please choose a smaller photo.' })

  let body: { form?: string; values?: Values; jobCount?: number; photo?: string; startedAt?: number; website?: string }
  try {
    body = await req.json()
  } catch {
    return json(400, { ok: false, error: 'Something went wrong. Please try again.' })
  }

  const form = body.form === 'gas' ? forms.gas : forms.washateria

  // Spam checks: hidden "website" field must stay empty, and the form must have been open a realistic time.
  if (body.website || !body.startedAt || Date.now() - body.startedAt < MIN_FILL_MS) return json(200, { ok: true, ref: reference(form.refPrefix) })

  const values: Values = {}
  for (const [k, v] of Object.entries(body.values ?? {})) if (typeof v === 'string' && k.length < 40) values[k] = v.slice(0, 2000)
  const jobCount = Math.min(Math.max(Number(body.jobCount) || 1, 1), MAX_JOBS)

  const errors = validateAll(values, jobCount, form)
  if (Object.keys(errors).length) return json(422, { ok: false, error: 'Some answers are missing. Please review the form.', errors })

  const photo = Buffer.from((body.photo ?? '').replace(/^data:image\/\w+;base64,/, ''), 'base64')
  const mime = photoType(photo)
  if (!mime || photo.length > PHOTO_MAX_BYTES) return json(422, { ok: false, error: 'Please upload a JPG or PNG photo of yourself.', errors: { photo: 'Required' } })

  const ref = reference(form.refPrefix)
  const name = `${values.firstName} ${values.lastName}`.trim()
  try {
    const res = await fetch(scriptUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        secret,
        ref,
        name,
        row: toRow(values, form),
        photo: { mime, base64: photo.toString('base64') },
        sheet: form.sheet,
        pdfSubtitle: form.pdfSubtitle,
        notices: form.steps.find((s) => s.id === 'sign')?.notices ?? [],
      }),
      redirect: 'follow',
      signal: AbortSignal.timeout(30_000),
    })
    const out = (await res.json().catch(() => null)) as { ok?: boolean } | null
    if (!res.ok || !out?.ok) throw new Error(`script ${res.status}`)
  } catch (err) {
    console.error('apply: storage failed', ref, err instanceof Error ? err.message : err)
    return json(502, { ok: false, error: "We couldn't send your application. Please try again in a minute. Your answers are still here." })
  }
  return json(200, { ok: true, ref })
}
