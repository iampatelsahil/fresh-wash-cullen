// Online employment application, converted from the paper "Employment Application" (2 pages).
// One definition drives the form (components/application-form.tsx), the server check (app/api/apply/route.ts)
// and the Google Sheet columns, so a question is changed in one place only.

export type Values = Record<string, string>

export type Field = {
  name: string
  label: string
  type: 'text' | 'tel' | 'email' | 'date' | 'number' | 'textarea' | 'yesno' | 'select' | 'photo' | 'availability' | 'jobs' | 'consent'
  required?: boolean
  when?: (v: Values) => boolean
  options?: string[]
  hint?: string
  autoComplete?: string
  half?: boolean
  maxLength?: number
  column?: string // Google Sheet column name when the label alone is ambiguous
}

export type Step = { id: string; title: string; intro?: string; notices?: string[]; fields: Field[] }

export const POSITION = 'Washateria Attendant'
export const MAX_JOBS = 3
export const PHOTO_MAX_BYTES = 3 * 1024 * 1024 // after the phone shrinks it; originals up to 15 MB are accepted

export const days = [
  ['mon', 'Monday'],
  ['tue', 'Tuesday'],
  ['wed', 'Wednesday'],
  ['thu', 'Thursday'],
  ['fri', 'Friday'],
  ['sat', 'Saturday'],
  ['sun', 'Sunday'],
] as const
export const shiftOptions = ['Not available', 'Morning (7 AM – 3 PM)', 'Evening (3 PM – 11 PM)', 'Any time']

export const jobFields: Field[] = [
  { name: 'employer', label: "Employer's name", type: 'text', required: true },
  { name: 'city', label: 'City', type: 'text', half: true },
  { name: 'state', label: 'State', type: 'text', half: true, maxLength: 20 },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'from', label: 'Employed from', type: 'date', half: true },
  { name: 'to', label: 'Employed to', type: 'date', half: true, hint: 'Leave empty if you still work there.' },
  { name: 'duties', label: 'Position / duties', type: 'text', required: true },
  { name: 'fullPart', label: 'Full time or part time', type: 'select', options: ['Full time', 'Part time'] },
  { name: 'supervisor', label: 'Name of immediate supervisor', type: 'text' },
  { name: 'reason', label: 'Reason for leaving', type: 'text' },
  { name: 'payStart', label: 'Starting hourly pay (optional)', type: 'text', half: true },
  { name: 'payFinal', label: 'Present / final hourly pay (optional)', type: 'text', half: true },
]

const yes = (name: string) => (v: Values) => v[name] === 'Yes'

export const steps: Step[] = [
  {
    id: 'about',
    title: 'About you',
    fields: [
      { name: 'firstName', label: 'First name', type: 'text', required: true, autoComplete: 'given-name', half: true },
      { name: 'middleName', label: 'Middle name', type: 'text', autoComplete: 'additional-name', half: true },
      { name: 'lastName', label: 'Last name', type: 'text', required: true, autoComplete: 'family-name' },
      {
        name: 'dob',
        label: 'Date of birth',
        type: 'date',
        required: true,
        autoComplete: 'bday',
        hint: 'Used to confirm you meet the age requirement for this job. Only the owner can see it.',
      },
      { name: 'phone', label: 'Phone number', type: 'tel', required: true, autoComplete: 'tel' },
      { name: 'email', label: 'Email (optional)', type: 'email', autoComplete: 'email' },
      { name: 'spanish', column: 'Speaks Spanish', label: 'Can you speak Spanish?', type: 'yesno', required: true },
      { name: 'street', label: 'Street address', type: 'text', required: true, autoComplete: 'street-address' },
      { name: 'city', label: 'City', type: 'text', required: true, autoComplete: 'address-level2', half: true },
      { name: 'state', label: 'State', type: 'text', required: true, autoComplete: 'address-level1', half: true, maxLength: 20 },
      { name: 'zip', label: 'ZIP code', type: 'text', required: true, autoComplete: 'postal-code', maxLength: 10 },
      {
        name: 'photo',
        label: 'Upload your photo',
        type: 'photo',
        required: true,
        hint: 'A recent photo of yourself is requested as part of the application. JPG or PNG. Please do not upload an ID card.',
      },
    ],
  },
  {
    id: 'eligibility',
    title: 'Eligibility & emergency contact',
    fields: [
      {
        name: 'workEligible',
        label: 'If hired, can you provide proof of eligibility to work in the United States prior to your start date?',
        type: 'yesno',
        required: true,
      },
      { name: 'vehicle', label: 'Do you have a reliable vehicle for transportation to and from work?', type: 'yesno', required: true },
      { name: 'emergencyName', column: "Emergency contact name", label: 'Person to contact in case of emergency', type: 'text', required: true },
      { name: 'emergencyPhone', column: "Emergency contact phone", label: 'Their phone', type: 'tel', required: true },
      { name: 'emergencyAddress', column: "Emergency contact address", label: 'Their address (optional)', type: 'text' },
    ],
  },
  {
    id: 'availability',
    title: 'Availability',
    intro: `Position: ${POSITION}`,
    fields: [
      { name: 'referral', label: 'What led you to contact us for employment?', type: 'text', required: true },
      { name: 'dateAvailable', label: 'Date available for employment', type: 'date', required: true },
      {
        name: 'hoursPerWeek',
        label: 'Total hours available per week',
        type: 'number',
        required: true,
        hint: 'Total hours scheduled are at the discretion of management.',
      },
      { name: 'availability', label: 'Hours available each day', type: 'availability', required: true },
      { name: 'seasonal', label: 'Are you seeking seasonal employment?', type: 'yesno', required: true },
      { name: 'seasonalFrom', column: "Seasonal from", label: 'Seasonal: from', type: 'date', required: true, half: true, when: yes('seasonal') },
      { name: 'seasonalTo', column: "Seasonal to", label: 'Seasonal: to', type: 'date', required: true, half: true, when: yes('seasonal') },
      {
        name: 'preventOnTime',
        label: 'If hired, is there anything that may prevent you from reporting to work each scheduled day on time?',
        type: 'yesno',
        required: true,
      },
      { name: 'preventExplain', column: "Explain: may not report on time", label: 'Please explain', type: 'textarea', required: true, when: yes('preventOnTime') },
    ],
  },
  {
    id: 'education',
    title: 'Education',
    fields: [
      { name: 'hsName', label: 'High school name and location', type: 'text' },
      { name: 'hsYears', column: "High school: years attended", label: 'Years attended', type: 'number', half: true },
      { name: 'hsGraduated', column: "High school: graduated?", label: 'Graduated?', type: 'select', options: ['Yes', 'No', 'GED'], half: true },
      { name: 'hasCollege', label: 'Did you attend college?', type: 'yesno' },
      { name: 'collegeName', label: 'College name and location', type: 'text', when: yes('hasCollege') },
      { name: 'collegeYears', column: "College: years attended", label: 'Years attended', type: 'number', half: true, when: yes('hasCollege') },
      { name: 'collegeGraduated', column: "College: graduated?", label: 'Graduated?', type: 'select', options: ['Yes', 'No'], half: true, when: yes('hasCollege') },
      { name: 'hasTechnical', label: 'Did you attend a technical school?', type: 'yesno' },
      { name: 'techName', label: 'Technical school name and location', type: 'text', when: yes('hasTechnical') },
      { name: 'techYears', column: "Technical school: years attended", label: 'Years attended', type: 'number', half: true, when: yes('hasTechnical') },
      { name: 'techGraduated', column: "Technical school: graduated?", label: 'Graduated?', type: 'select', options: ['Yes', 'No'], half: true, when: yes('hasTechnical') },
      { name: 'enrolled', label: 'Are you currently enrolled in school?', type: 'yesno', required: true },
      { name: 'enrolledWhere', label: 'School name and location', type: 'text', required: true, when: yes('enrolled') },
    ],
  },
  {
    id: 'work',
    title: 'Work history',
    fields: [
      { name: 'everWorked', label: 'Have you ever worked before?', type: 'yesno', required: true },
      {
        name: 'jobs',
        label: 'Begin with your most recent employer and account for your last three jobs or the last seven years.',
        type: 'jobs',
        when: yes('everWorked'),
      },
      { name: 'otherName', label: 'If you worked under a different name, please enter it (optional)', type: 'text', when: yes('everWorked') },
    ],
  },
  {
    id: 'other',
    title: 'Other questions',
    fields: [
      { name: 'workedHere', label: 'Have you previously worked for us?', type: 'yesno', required: true },
      { name: 'workedHereDates', column: "Previously worked here: dates", label: 'If yes, dates', type: 'text', when: yes('workedHere') },
      { name: 'workedHereReason', column: "Previously worked here: reason for leaving", label: 'Reason for leaving', type: 'text', when: yes('workedHere') },
      { name: 'workedHereLocation', column: "Previously worked here: location", label: 'Location', type: 'text', half: true, when: yes('workedHere') },
      { name: 'workedHereSupervisor', column: "Previously worked here: supervisor", label: 'Name of immediate supervisor', type: 'text', half: true, when: yes('workedHere') },
      { name: 'relatives', label: 'Do you have family/relatives that work for us?', type: 'yesno', required: true },
      {
        name: 'relativesDetails',
        label: 'Please state their name, relationship to you and where they work',
        type: 'textarea',
        required: true,
        when: yes('relatives'),
      },
      {
        name: 'essentialFunctions',
        label: 'Are you able to perform all the essential functions of the job for which you are applying, with or without accommodation?',
        type: 'yesno',
        required: true,
      },
      { name: 'safetyRules', label: 'If hired, do you agree to abide by the safety rules of the company?', type: 'yesno', required: true },
      {
        name: 'license',
        label: "Have you ever been denied a driver's license, or had your license revoked or suspended?",
        type: 'yesno',
        required: true,
      },
      { name: 'licenseExplain', column: "Explain: driver's license", label: 'Please explain', type: 'textarea', required: true, when: yes('license') },
      { name: 'felony', label: 'Have you been convicted of a felony within the last 10 years?', type: 'yesno', required: true },
      {
        name: 'released',
        label:
          'Have you been released from prison/jail within the last 10 years as a result of a crime for which you were convicted (felony or misdemeanor)?',
        type: 'yesno',
        required: true,
      },
      {
        name: 'criminalDetails',
        label: 'Please indicate the charge, place and action taken',
        type: 'textarea',
        required: true,
        when: (v) => v.felony === 'Yes' || v.released === 'Yes',
      },
    ],
  },
  {
    id: 'sign',
    title: 'Review & sign',
    notices: [
      'FreshWash Washateria promotes a drug-free work environment.',
      'We hire only people who are authorized to work in the United States.',
      'The law prohibits discrimination because of race, color, religion, sex, age, national origin, or a disability which may be reasonably accommodated.',
      'I certify that to the best of my knowledge and belief, the statements made by me in this application are correct and complete without omission of any kind. I understand that any false information I give when applying for employment, whether in this application or otherwise, will cause termination of my employment, regardless of when discovered. You are hereby authorized to investigate all statements made in this application, except for any information about disability and medical conditions or treatment, which is prohibited by the Americans with Disabilities Act.',
      'I further agree that I do not have an employment contract and that my employment can be terminated or modified with or without notice or cause at any time by the company or me.',
    ],
    fields: [
      { name: 'certify', label: 'I have read and agree to the statements above.', type: 'consent', required: true },
      { name: 'signature', label: 'Type your full name as your signature', type: 'text', required: true, autoComplete: 'name' },
    ],
  },
]

const visible = (f: Field, v: Values) => !f.when || f.when(v)

function checkValue(f: Field, value: string, today: string): string | null {
  if (!value) return f.required ? 'Required' : null
  if (value.length > (f.type === 'textarea' ? 2000 : 300)) return 'Too long'
  if (f.type === 'yesno' && value !== 'Yes' && value !== 'No') return 'Choose Yes or No'
  if (f.type === 'select' && f.options && !f.options.includes(value)) return 'Choose an option'
  if (f.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) return 'Enter a valid email'
  if (f.type === 'tel' && value.replace(/\D/g, '').length < 10) return 'Enter a 10-digit phone number'
  if (f.type === 'number' && !/^\d{1,3}$/.test(value)) return 'Enter a number'
  if (f.type === 'date') {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(value) || Number.isNaN(Date.parse(value))) return 'Enter a valid date'
    if (f.name === 'dob' && (value >= today || value < '1920-01-01')) return 'Enter a valid date of birth'
  }
  if (f.name === 'zip' && !/^\d{5}(-\d{4})?$/.test(value)) return 'Enter a 5-digit ZIP code'
  if (f.type === 'consent' && value !== 'Yes') return 'Please check this box to continue'
  return null
}

export function todayIso() {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'America/Chicago' })
}

// Errors for one step (client) or every step (server). `photo` is checked separately where the file lives.
export function validateStep(step: Step, v: Values, jobCount: number, form: FormDef = forms.washateria, today = todayIso()): Record<string, string> {
  const errors: Record<string, string> = {}
  for (const f of step.fields) {
    if (!visible(f, v) || f.type === 'photo') continue
    if (f.type === 'availability') {
      if (!days.some(([d]) => v[`avail_${d}`] && v[`avail_${d}`] !== 'Not available')) errors.availability = 'Choose at least one day'
      for (const [d] of days) if (v[`avail_${d}`] && !form.shiftOptions.includes(v[`avail_${d}`])) errors.availability = 'Choose an option'
      continue
    }
    if (f.type === 'jobs') {
      for (let i = 1; i <= jobCount; i++)
        for (const jf of jobFields) {
          const e = checkValue({ ...jf, required: jf.required && i === 1 }, (v[`job${i}_${jf.name}`] ?? '').trim(), today)
          if (e) errors[`job${i}_${jf.name}`] = e
        }
      continue
    }
    const e = checkValue(f, (v[f.name] ?? '').trim(), today)
    if (e) errors[f.name] = e
  }
  return errors
}

export function validateAll(v: Values, jobCount: number, form: FormDef = forms.washateria) {
  return form.steps.reduce<Record<string, string>>((acc, s) => ({ ...acc, ...validateStep(s, v, jobCount, form) }), {})
}

// Ordered [column, value] pairs for the Google Sheet. Every column is always present so the sheet stays aligned.
export function toRow(v: Values, form: FormDef = forms.washateria): [string, string][] {
  const row: [string, string][] = [
    ['Position', form.position],
    ['Application date', todayIso()],
  ]
  for (const step of form.steps)
    for (const f of step.fields) {
      if (f.type === 'photo') continue
      if (f.type === 'availability') {
        for (const [d, day] of days) row.push([`Available ${day}`, v[`avail_${d}`] || 'Not available'])
        continue
      }
      if (f.type === 'jobs') {
        for (let i = 1; i <= MAX_JOBS; i++)
          for (const jf of jobFields) row.push([`Job ${i}: ${jf.label.replace(' (optional)', '')}`, visible(f, v) ? v[`job${i}_${jf.name}`] ?? '' : ''])
        continue
      }
      row.push([f.column ?? f.label.replace(' (optional)', ''), visible(f, v) ? (v[f.name] ?? '').trim() : ''])
    }
  return row
}

// ---------- Gas station (invite-only) application ----------
// Same questions as the washateria form, except: no work-authorization question, gas station shifts,
// and two extra questions at the top of the work history. No store name or address is shown.

export const GAS_POSITION = 'Cashier (Night Shift)'
export const gasShiftOptions = ['Not available', 'Night shift', 'Any shift']

const gasSteps: Step[] = steps.map((step) => {
  if (step.id === 'eligibility')
    return { ...step, title: 'Transportation & emergency contact', fields: step.fields.filter((f) => f.name !== 'workEligible') }
  if (step.id === 'availability') return { ...step, intro: `Position: ${GAS_POSITION}` }
  if (step.id === 'work')
    return {
      ...step,
      fields: [
        { name: 'swiftMrExpress', label: 'Have you worked for Swift or Mr. Express?', type: 'yesno', required: true },
        {
          name: 'gasExperience',
          column: 'Gas station experience (years)',
          label: 'Gas station experience (years)',
          type: 'number',
          required: true,
          hint: 'Enter 0 if you have none.',
        },
        ...step.fields,
      ],
    }
  if (step.id === 'sign')
    return { ...step, notices: step.notices?.map((n) => (n.startsWith('FreshWash Washateria promotes') ? 'We promote a drug-free work environment.' : n)) }
  return step
})

export type FormKind = 'washateria' | 'gas'
export type FormDef = {
  kind: FormKind
  position: string
  steps: Step[]
  shiftOptions: string[]
  sheet: string // tab in the applications Google Sheet
  pdfSubtitle: string // second line of the application PDF
  refPrefix: string
  thanks: string
  homeLink: boolean
}

export const forms: Record<FormKind, FormDef> = {
  washateria: {
    kind: 'washateria',
    position: POSITION,
    steps,
    shiftOptions,
    sheet: 'Applications',
    pdfSubtitle: 'FreshWash Washateria · 14450 Old Chocolate Bayou Rd Suite A, Houston, TX 77048',
    refPrefix: 'FW',
    thanks: "Thank you for applying to FreshWash Washateria. We'll contact you if your experience and availability fit our needs.",
    homeLink: true,
  },
  gas: {
    kind: 'gas',
    position: GAS_POSITION,
    steps: gasSteps,
    shiftOptions: gasShiftOptions,
    sheet: 'Gas Station Applications',
    pdfSubtitle: `Gas station · ${GAS_POSITION}`,
    refPrefix: 'GS',
    thanks: "Thank you for applying. We'll contact you if your experience and availability fit our needs.",
    homeLink: false,
  },
}
