'use client'
import { useEffect, useRef, useState } from 'react'
import type { LegalWithdraw } from '../content/legal/index.ts'
import { cyprusTime, orderOf, statementOf } from '../content/legal/withdrawal.ts'
import type { Locale } from '../i18n/index.ts'
import { btn } from './ui.ts'

type Fields = { name: string; email: string; order: string; frames: string }
type Step = 'form' | 'check' | 'done'
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
// 16px text, so a phone doesn't zoom in on tap; the gold edge marks the field to fix.
const input = 'mt-2 block w-full rounded-2xl border border-taupe/50 bg-espresso px-4 py-3 text-base text-bone outline-none transition-colors duration-150 focus-visible:border-accent aria-invalid:border-accent'

/** The law's online withdrawal in two steps: the form, then the statement to confirm, then when it was received. */
export default function Withdraw({ locale, x, to, order }: { locale: Locale; x: LegalWithdraw; to: string; order: string }) {
  const [f, setF] = useState<Fields>({ name: '', email: '', order, frames: '' })
  const [errors, setErrors] = useState<Partial<Record<keyof Fields, string>>>({})
  const [step, setStep] = useState<Step>('form')
  const [sending, setSending] = useState(false)
  const [problem, setProblem] = useState('')
  const [received, setReceived] = useState<{ at: string; emailed: boolean }>()
  const form = useRef<HTMLFormElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const actions = useRef<HTMLDivElement>(null)
  const moved = useRef(false)

  // Each new step is announced: focus goes to its heading, or back to the first field on Change.
  useEffect(() => {
    if (!moved.current) return void (moved.current = true)
    if (step === 'form') (form.current?.elements.namedItem('name') as HTMLInputElement | null)?.focus()
    else heading.current?.focus()
  }, [step])

  // Why it didn't go through shows where the thumb is: the page scrolls just enough to show it with the buttons.
  useEffect(() => {
    if (problem) actions.current?.scrollIntoView({ block: 'nearest' })
  }, [problem])

  function next(e: React.FormEvent) {
    e.preventDefault()
    const email = f.email.trim()
    const found = {
      ...(f.name.trim() ? {} : { name: x.required }),
      ...(email ? (EMAIL.test(email) ? {} : { email: x.badEmail }) : { email: x.required }),
      ...(f.order.trim() ? {} : { order: x.required }),
    }
    setErrors(found)
    const first = (['name', 'email', 'order'] as const).find((k) => k in found)
    if (first) (form.current?.elements.namedItem(first) as HTMLInputElement | null)?.focus()
    else (setF({ ...f, order: orderOf(f.order) }), setStep('check'))
  }

  async function confirm() {
    setSending(true)
    setProblem('')
    try {
      const r = await fetch('/api/withdraw/', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ locale, ...f }) })
      const body = await r.json().catch(() => null)
      if (r.ok && body?.at) {
        setReceived(body)
        setStep('done')
      } else setProblem(r.status === 429 ? x.tooMany : x.failed)
    } catch {
      setProblem(x.failed)
    }
    setSending(false)
  }

  const field = (k: keyof Fields, label: string, hint?: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}) => {
    const describedBy = [hint && `w-${k}-hint`, errors[k] && `w-${k}-error`].filter(Boolean).join(' ') || undefined
    const common = { id: `w-${k}`, name: k, value: f[k], 'aria-invalid': errors[k] ? true : undefined, 'aria-describedby': describedBy, className: input }
    return (
      <div>
        <label htmlFor={`w-${k}`} className="font-bold">{label}</label>
        {hint && <p id={`w-${k}-hint`} className="mt-1 text-sm leading-relaxed text-taupe">{hint}</p>}
        {k === 'frames'
          ? <textarea {...common} className={`${input} [field-sizing:content] min-h-[calc(3lh_+_1.5rem_+_2px)]`} rows={3} maxLength={1000} onChange={(e) => setF({ ...f, frames: e.target.value })} />
          : <input {...common} {...props} onChange={(e) => setF({ ...f, [k]: e.target.value })} />}
        {errors[k] && <p id={`w-${k}-error`} className="mt-1.5 text-sm font-bold text-accent">{errors[k]}</p>}
      </div>
    )
  }

  // The statement exactly as it is sent; the shop's details, order, name and email stack on phones.
  const statement = (
    <div data-statement className="mt-5 rounded-2xl border border-taupe/40 p-5 leading-relaxed [overflow-wrap:anywhere]">
      <p><span className="text-taupe">{x.to}:</span> {to}</p>
      <p className="mt-3 font-semibold">{statementOf(x, f.frames)}</p>
      <dl className="mt-4 grid gap-y-3 sm:grid-cols-[auto_minmax(0,1fr)] sm:items-baseline sm:gap-x-5 sm:gap-y-2">
        {([[x.orderLabel, f.order], [x.nameLabel, f.name], [x.emailLabel, f.email]] as const).map(([label, value]) => (
          <div key={label} className="sm:contents">
            <dt className="text-sm text-taupe sm:text-base">{label}</dt>
            <dd className="font-semibold">{value.trim()}</dd>
          </div>
        ))}
      </dl>
    </div>
  )

  if (step === 'done' && received) {
    const { date, time } = cyprusTime(locale, received.at)
    return (
      <>
        <h1 id="b-withdraw" ref={heading} tabIndex={-1} className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight text-balance outline-none">{x.done}</h1>
        <p className="mt-6 text-lg leading-relaxed">{x.at.replace('{date}', date).replace('{time}', time)}</p>
        <p className="mt-3 leading-relaxed [overflow-wrap:anywhere]">{received.emailed ? x.emailed.replace('{email}', f.email.trim()) : x.notEmailed}</p>
        {statement}
        <p className="mt-6 leading-relaxed">{x.then}</p>
      </>
    )
  }
  return (
    <>
      <h1 id="b-withdraw" className="text-[clamp(2.25rem,5vw,3.75rem)] font-extrabold leading-none tracking-tight text-balance">{x.title}</h1>
      {step === 'form' ? (
        <>
          <p className="mt-5 text-lg leading-relaxed text-taupe">{x.intro}</p>
          {/* post: sent before the page's script has loaded, it reloads the page instead of putting what was typed in the address */}
          <form ref={form} method="post" noValidate onSubmit={next} className="mt-8 space-y-6">
            {field('name', x.name, undefined, { autoComplete: 'name', maxLength: 200 })}
            {field('email', x.email, x.emailHint, { type: 'email', autoComplete: 'email', inputMode: 'email', autoCapitalize: 'none', spellCheck: false, maxLength: 254 })}
            {field('order', x.order, x.orderHint, { autoCorrect: 'off', spellCheck: false, maxLength: 300 })}
            {field('frames', x.frames, x.framesHint)}
            <button type="submit" className={btn.primary}>{x.next}</button>
          </form>
        </>
      ) : (
        <>
          <h2 ref={heading} tabIndex={-1} className="mt-10 text-xl font-extrabold tracking-tight outline-none">{x.check}</h2>
          {statement}
          <div ref={actions} className="mt-6">
            <p role="alert" className="mb-4 font-bold leading-relaxed text-accent empty:hidden">{problem}</p>
            <div className="flex flex-wrap gap-3">
              <button type="button" onClick={confirm} disabled={sending} className={btn.primary}>{sending ? x.sending : x.confirm}</button>
              <button type="button" onClick={() => (setProblem(''), setStep('form'))} disabled={sending} className={btn.secondary}>{x.edit}</button>
            </div>
          </div>
        </>
      )}
    </>
  )
}
