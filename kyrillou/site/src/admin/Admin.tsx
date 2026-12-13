'use client'
import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import type { Session } from '@supabase/supabase-js'
import { btn } from '../b/ui.ts'
import { cn } from '../lib/utils.ts'
import Panel, { field, Retry, type Photos } from './Panel.tsx'
import { STRINGS, type Lang, type Strings } from './strings.ts'
import { configured, supabase } from './supabase.ts'

const LANG_KEY = 'kyrillou-admin-lang'

/** The staff panel: sign in, then the counter's frames and the sales log, for accounts on the staff list only. */
export default function Admin({ photos }: { photos: Photos }) {
  const [lang, setLang] = useState<Lang>('en')
  const t = STRINGS[lang]
  const [session, setSession] = useState<Session | null>() // undefined until known
  const [staff, setStaff] = useState<string | null>() // the name on the staff list; null: not on it
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    let saved: string | null = null
    try { saved = localStorage.getItem(LANG_KEY) } catch {}
    setLang(saved === 'en' || saved === 'el' ? saved : navigator.language.toLowerCase().startsWith('el') ? 'el' : 'en')
  }, [])
  useEffect(() => {
    document.documentElement.lang = lang
    document.title = t.title
  }, [lang, t.title])
  const choose = (l: Lang) => {
    setLang(l)
    try { localStorage.setItem(LANG_KEY, l) } catch {}
  }

  useEffect(() => {
    if (!configured) return
    const { data } = supabase().auth.onAuthStateChange((_event, s) => setSession(s)) // the saved session first, then each change
    return () => data.subscription.unsubscribe()
  }, [])
  const userId = session?.user.id
  useEffect(() => {
    setStaff(undefined)
    setFailed(false)
    if (!userId) return
    let live = true
    supabase().rpc('staff_name').then(({ data, error }) => {
      if (!live) return
      if (error) setFailed(true)
      else setStaff((data as string | null) ?? null)
    })
    return () => { live = false }
  }, [userId, attempt])

  let body: ReactNode
  if (!configured) body = <p className="mt-8 text-taupe">{t.notConnected}</p>
  else if (session === null) body = <SignIn t={t} />
  else if (failed) body = <Retry t={t} text={t.loadFailed} onRetry={() => setAttempt((n) => n + 1)} />
  else if (session === undefined || staff === undefined) body = <p className="mt-8 text-taupe">{t.loading}</p>
  else if (staff === null) body = (
    <div className="mt-8 grid gap-2">
      <h1 className="text-xl font-extrabold">{t.notStaff}</h1>
      <p className="text-taupe">{t.notStaffHelp}</p>
    </div>
  )

  return (
    <>
      {/* Phones: name and language, then who is signed in and Sign out. Wider screens: one row. */}
      <header className="mx-auto grid max-w-3xl grid-cols-[1fr_auto] items-center gap-x-3 px-4 pt-[var(--top-gap)] md:flex">
        <p className="font-extrabold md:mr-auto"><span lang="en" className="text-accent">Kyrillou</span> {t.admin}</p>
        <div role="group" aria-label={t.language} className="flex justify-self-end md:order-2">
          {(['en', 'el'] as const).map((l) => (
            <button key={l} lang={l} aria-pressed={lang === l} onClick={() => choose(l)}
              className={cn('min-h-11 min-w-11 rounded-full px-3 text-sm font-bold', lang === l ? 'bg-umber text-bone' : 'text-taupe hover:text-accent')}>
              {l === 'en' ? 'EN' : 'ΕΛ'}
            </button>
          ))}
        </div>
        {session && <p className="min-w-0 truncate text-sm text-taupe md:order-1">{staff}</p>}
        {session && (
          <button onClick={() => supabase().auth.signOut({ scope: 'local' })} className="min-h-11 justify-self-end rounded-full px-3 text-sm font-bold text-accent hover:bg-espresso md:order-3">
            {t.signOut}
          </button>
        )}
      </header>
      {body ? <main className="mx-auto max-w-3xl px-4 pb-16">{body}</main> : <Panel t={t} lang={lang} photos={photos} />}
    </>
  )
}

function SignIn({ t }: { t: Strings }) {
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = new FormData(e.currentTarget)
    setBusy(true)
    setError('')
    const { error } = await supabase().auth.signInWithPassword({ email: String(form.get('email')), password: String(form.get('password')) })
    setBusy(false)
    if (error) setError(error.code === 'invalid_credentials' ? t.wrongLogin : t.loginFailed)
  }
  return (
    <form onSubmit={submit} className="mx-auto mt-8 grid max-w-sm gap-4">
      <h1 className="text-2xl font-extrabold">{t.signIn}</h1>
      <label className="grid gap-1.5 text-sm font-bold">
        {t.email}
        <input name="email" type="email" required autoComplete="username" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={field} />
      </label>
      <label className="grid gap-1.5 text-sm font-bold">
        {t.password}
        <input name="password" type="password" required autoComplete="current-password" className={field} />
      </label>
      {error && <p role="alert" className="font-semibold text-accent">{error}</p>}
      <button disabled={busy} className={cn(btn.primary, 'mt-2 disabled:opacity-60')}>{t.signIn}</button>
    </form>
  )
}
