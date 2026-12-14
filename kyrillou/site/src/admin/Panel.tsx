'use client'
import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Glasses } from 'lucide-react'
import FramePicture from '../b/shop/FramePicture.tsx'
import { euro } from '../b/shop/money.ts'
import { btn } from '../b/ui.ts'
import type { FramePhoto } from '../content/frames.ts'
import { enLang } from '../i18n/index.ts'
import { cn } from '../lib/utils.ts'
import type { Lang, Status, Strings } from './strings.ts'
import { supabase } from './supabase.ts'

/** The first photo of each frame that has one, by "brand|model|colour code": the shop's photos are part of the site. */
export type Photos = Record<string, { slug: string; photo: FramePhoto }>
type Frame = {
  id: string; brand: string; model: string; model_name: string | null; color_code: string; color_description: string | null
  price_eur: number; compare_at_price_eur: number | null; stock: number; active: boolean; held: number; held_until: string | null
}
type Sale = { id: string; created_at: string; status: Status; price_eur: number; brand: string; model: string; color_code: string; staff_name: string | null; oversold?: boolean }
type Ask = { kind: 'sell'; frame: Frame } | { kind: 'add'; frame: Frame } | { kind: 'cancel'; sale: Sale } | { kind: 'refund'; sale: Sale }
type Channel = 'all' | 'online' | 'store'

export const field = 'min-h-12 w-full rounded-xl border border-umber bg-espresso px-4 text-base text-bone placeholder:text-taupe' // 16px: no zoom on iPhone
const choice = (on: boolean) => cn('min-h-11 rounded-full px-4 text-sm font-bold', on ? 'bg-bone text-obsidian' : 'border border-umber text-bone hover:border-taupe')
const act = 'px-3 text-center leading-tight disabled:opacity-60' // long Greek labels wrap inside the button
const title = (x: { brand: string; model: string; color_code: string }) => `${x.brand} ${x.model} ${x.color_code}`

/** The counter's two views: every frame with its stock and the actions on it, and the sales log. Every change goes through a database function. */
export default function Panel({ t, lang, photos }: { t: Strings; lang: Lang; photos: Photos }) {
  const latin = enLang(lang)
  const [tab, setTab] = useState<'frames' | 'sales'>('frames')
  const [channel, setChannel] = useState<Channel>('all')
  const [query, setQuery] = useState('')
  const [frames, setFrames] = useState<Frame[]>()
  const [sales, setSales] = useState<Sale[]>()
  const [failed, setFailed] = useState(false)
  const [now, setNow] = useState(() => Date.now())
  const [ask, setAsk] = useState<Ask>()
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<{ text: string; at: number }>()
  const dialog = useRef<HTMLDialogElement>(null)
  const latest = useRef(0)

  const load = useCallback(async () => {
    const n = ++latest.current
    const db = supabase()
    const [f, s] = await Promise.all([db.rpc('admin_frames'), db.rpc('admin_sales', channel === 'all' ? {} : { p_channel: channel })])
    if (n !== latest.current) return // a newer load (another filter, another action) has the last word
    setFailed(Boolean(f.error || s.error))
    if (f.error || s.error) return
    setFrames(f.data)
    setSales(s.data)
    setNow(Date.now())
  }, [channel])
  useEffect(() => { load() }, [load])
  useEffect(() => {
    // A phone woken from sleep shows the stock as it is now, and the held-online minutes count down.
    const back = () => { if (document.visibilityState === 'visible') load() }
    document.addEventListener('visibilitychange', back)
    const tick = setInterval(() => setNow(Date.now()), 30_000)
    return () => {
      document.removeEventListener('visibilitychange', back)
      clearInterval(tick)
    }
  }, [load])
  useEffect(() => {
    const d = dialog.current
    if (ask && d && !d.open) {
      d.showModal()
      d.querySelector<HTMLButtonElement>('[data-back]')?.focus() // not the quantity box: no keyboard over the dialog
    }
    if (!ask && d?.open) d.close()
  }, [ask])
  useEffect(() => {
    if (!notice) return
    const id = setTimeout(() => setNotice(undefined), 6000)
    return () => clearTimeout(id)
  }, [notice])

  async function confirm(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    if (!ask || busy) return
    setBusy(true)
    const db = supabase()
    let text: string
    if (ask.kind === 'sell') {
      const { data, error } = await db.rpc('sell_in_store', { p_frame: ask.frame.id })
      text = error ? t.failed : data ? t.sold(title(ask.frame)) : t.soldOutNow(title(ask.frame)) // no sale id: none left, nothing changed
    } else if (ask.kind === 'add') {
      const n = Number(new FormData(form).get('quantity'))
      const { data, error } = await db.rpc('add_stock', { p_frame: ask.frame.id, p_quantity: n })
      text = error || data === null ? t.failed : t.added(n, title(ask.frame), data)
    } else if (ask.kind === 'refund') {
      const { data, error } = await db.rpc('mark_refunded', { p_sale: ask.sale.id })
      text = error ? t.failed : data ? t.refunded(title(ask.sale)) : t.alreadyRefunded
    } else {
      const { data, error } = await db.rpc('cancel_sale', { p_sale: ask.sale.id })
      text = error ? t.failed : data ? t.cancelled(title(ask.sale)) : t.alreadyCancelled
    }
    await load()
    setBusy(false)
    setAsk(undefined)
    setNotice({ text, at: Date.now() })
  }

  const words = query.toLowerCase().split(/\s+/).filter(Boolean)
  const shown = frames?.filter((f) => {
    const hay = [f.brand, f.model, f.model_name, f.color_code, f.color_description].join(' ').toLowerCase()
    return words.every((w) => hay.includes(w))
  })
  const day = { timeZone: 'Asia/Nicosia', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' } as const
  const year = (d: Date) => d.toLocaleString('en', { timeZone: 'Asia/Nicosia', year: 'numeric' })
  // Day and month for this year's sales; older ones add the year, so last December doesn't read like this one.
  const when = (iso: string) => { const d = new Date(iso); return d.toLocaleString(lang === 'el' ? 'el-GR' : 'en-GB', year(d) === year(new Date()) ? day : { ...day, year: 'numeric' }) }
  const loading = <p className="mt-6 text-taupe">{t.loading}</p>

  return (
    <main className="mx-auto max-w-3xl px-4 pb-28">
      <nav aria-label={t.sections} className="sticky top-0 z-10 -mx-4 flex gap-2 bg-obsidian px-4 py-3">
        {(['frames', 'sales'] as const).map((k) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} className={choice(tab === k)}>
            {k === 'frames' ? t.frames : t.salesLog}
          </button>
        ))}
      </nav>

      {failed ? (
        <Retry t={t} text={t.loadFailed} onRetry={load} />
      ) : tab === 'frames' ? (
        <section>
          <input type="search" aria-label={t.search} placeholder={t.searchHint} value={query} onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) e.currentTarget.blur() }} // the list filters as you type; Search just puts the keyboard away
            enterKeyHint="search" autoCapitalize="none" autoCorrect="off" spellCheck={false} className={cn(field, 'mt-1')} />
          {!shown ? loading : shown.length === 0 ? <p className="mt-6 text-taupe">{frames?.length ? t.noMatch : t.noFrames}</p> : (
            <>
              <p className="mt-4 text-sm text-taupe">{t.count(shown.length)}</p>
              <ul aria-label={t.frames} className="mt-3 grid gap-3 md:grid-cols-2">
                {shown.map((f) => {
                  const p = photos[`${f.brand}|${f.model}|${f.color_code}`]
                  const min = f.held_until ? Math.ceil((Date.parse(f.held_until) - now) / 60_000) : 0
                  return (
                    <li key={f.id} className="grid content-between gap-3 rounded-2xl bg-espresso p-3">
                      <div className="flex gap-3">
                        {p ? (
                          <div className="size-16 shrink-0 overflow-hidden rounded-xl" style={{ backgroundColor: p.photo.bg }}>
                            <FramePicture slug={p.slug} photo={p.photo} alt="" sizes="64px" className="size-full object-contain" />
                          </div>
                        ) : (
                          <div aria-hidden="true" className="grid size-16 shrink-0 place-items-center rounded-xl bg-umber">
                            <Glasses className="size-6 text-taupe" strokeWidth={1.75} />
                          </div>
                        )}
                        <div className="min-w-0">
                          <p lang={latin} className="text-xs font-bold text-accent">{f.brand}</p>
                          <h2 lang={latin} className="font-extrabold leading-snug break-words">
                            {f.model}
                            {f.model_name && <span className="font-semibold text-taupe"> {f.model_name}</span>}
                          </h2>
                          <p lang={latin} className="text-sm text-taupe break-words">{[f.color_code, f.color_description].filter(Boolean).join(', ')}</p>
                          <p className="mt-1 flex flex-wrap gap-x-3 text-sm">
                            <span className="font-extrabold">
                              {euro(lang, f.price_eur)}
                              {f.compare_at_price_eur !== null && (
                                <> <span className="sr-only">{t.was}</span> <del className="font-medium text-taupe">{euro(lang, f.compare_at_price_eur)}</del></>
                              )}
                            </span>
                            <span>{t.inStock(f.stock)}</span>
                          </p>
                          {f.held > 0 && <p className="text-sm font-semibold text-accent">{t.held(f.held, min)}</p>}
                          {!f.active && <p className="text-sm text-taupe">{t.hidden}</p>}
                        </div>
                      </div>
                      <div className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2">
                        {f.stock > 0 ? (
                          <button onClick={() => setAsk({ kind: 'sell', frame: f })} className={cn(btn.primary, act)}>
                            {t.sell}<span className="sr-only">: {title(f)}</span>
                          </button>
                        ) : (
                          <p className="grid min-h-12 place-items-center rounded-full border border-umber px-3 text-center font-bold text-taupe">{t.soldOut}</p>
                        )}
                        <button onClick={() => setAsk({ kind: 'add', frame: f })} className={cn(btn.secondary, act)}>
                          {t.addStock}<span className="sr-only">: {title(f)}</span>
                        </button>
                      </div>
                    </li>
                  )
                })}
              </ul>
            </>
          )}
        </section>
      ) : (
        <section>
          <div role="group" aria-label={t.show} className="mt-1 flex flex-wrap gap-2">
            {(['all', 'online', 'store'] as const).map((c) => (
              <button key={c} aria-pressed={channel === c} onClick={() => setChannel(c)} className={choice(channel === c)}>{t.channels[c]}</button>
            ))}
          </div>
          {!sales ? loading : sales.length === 0 ? <p className="mt-6 text-taupe">{t.noSales}</p> : (
            <ul aria-label={t.salesList} className="mt-4 grid gap-3">
              {sales.map((s) => (
                <li key={s.id} className="grid content-start gap-1 rounded-2xl bg-espresso p-3">
                  <div className="flex items-baseline justify-between gap-3">
                    <p lang={latin} className="min-w-0 font-extrabold break-words">{title(s)}</p>
                    <p className={cn('font-extrabold', (s.status === 'cancelled' || s.status === 'refunded') && 'text-taupe line-through')}>{euro(lang, s.price_eur)}</p>
                  </div>
                  <p className="text-sm">
                    <span className={cn('font-bold', s.status === 'store' || s.status === 'paid' ? 'text-accent' : 'text-taupe')}>{t.status[s.status]}</span>
                    <span className="text-taupe">, <time dateTime={s.created_at}>{when(s.created_at)}</time></span>
                  </p>
                  {s.staff_name && <p className="text-sm text-taupe">{t.loggedBy(s.staff_name)}</p>}
                  {s.status === 'paid' && s.oversold && <p className="mt-1 rounded-xl border border-accent/40 px-3 py-2 text-sm font-bold text-accent">{t.oversold}</p>}
                  {s.status === 'store' && (
                    <button onClick={() => setAsk({ kind: 'cancel', sale: s })} className={cn(btn.secondary, act, 'mt-2')}>
                      {t.cancelSale}<span className="sr-only">: {title(s)}</span>
                    </button>
                  )}
                  {s.status === 'paid' && (
                    <button onClick={() => setAsk({ kind: 'refund', sale: s })} className={cn(btn.secondary, act, 'mt-2')}>
                      {t.markRefunded}<span className="sr-only">: {title(s)}</span>
                    </button>
                  )}
                </li>
              ))}
            </ul>
          )}
          {sales?.length === 500 && <p className="mt-4 text-sm text-taupe">{t.newest500}</p>}
        </section>
      )}

      <dialog ref={dialog} aria-labelledby="ask-title" onClose={() => setAsk(undefined)} onCancel={(e) => { if (busy) e.preventDefault() }}
        className="m-auto w-[min(26rem,calc(100%-2rem))] rounded-3xl bg-espresso p-5 text-bone backdrop:bg-obsidian/80 transition-[opacity,scale] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:open:scale-[0.96] starting:open:opacity-0 motion-reduce:starting:open:scale-100">
        {ask && (
          <form onSubmit={confirm} className="grid gap-4">
            <h2 id="ask-title" className="text-xl font-extrabold">{ask.kind === 'sell' ? t.sellTitle : ask.kind === 'add' ? t.addStock : ask.kind === 'refund' ? t.refundTitle : t.cancelTitle}</h2>
            <p className="font-bold">
              <span lang={latin}>{title('sale' in ask ? ask.sale : ask.frame)}</span>
              {ask.kind !== 'add' && <><br /><span className="font-extrabold">{euro(lang, 'sale' in ask ? ask.sale.price_eur : ask.frame.price_eur)}</span></>}
            </p>
            {ask.kind === 'sell' && <p className="rounded-xl bg-umber p-3 text-sm font-semibold">{t.payReminder}</p>}
            {ask.kind === 'cancel' && <p>{t.cancelNote}</p>}
            {ask.kind === 'refund' && <p>{t.refundNote}</p>}
            {ask.kind === 'add' && (
              <div className="grid gap-1.5">
                <label htmlFor="quantity" className="text-sm font-bold">{t.howMany}</label>
                <input id="quantity" name="quantity" type="number" inputMode="numeric" min={1} max={100} step={1} defaultValue={1} required aria-describedby="quantity-hint" className={field} />
                <p id="quantity-hint" className="text-sm text-taupe">{t.oneTo100}</p>
              </div>
            )}
            <div className="grid grid-cols-[repeat(auto-fit,minmax(8rem,1fr))] gap-2">
              <button type="button" data-back onClick={() => setAsk(undefined)} className={cn(btn.secondary, act)}>{t.back}</button>
              <button disabled={busy} className={cn(btn.primary, act)}>{ask.kind === 'sell' ? t.sell : ask.kind === 'add' ? t.addStock : ask.kind === 'refund' ? t.markRefunded : t.cancelSale}</button>
            </div>
          </form>
        )}
      </dialog>

      <div role="status" className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex justify-center px-4 pb-[calc(1rem+env(safe-area-inset-bottom,0px))]">
        {notice && (
          <p key={notice.at} className="max-w-md rounded-2xl bg-bone px-4 py-3 font-semibold text-obsidian shadow-lg transition-[opacity,translate] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-2 starting:opacity-0 motion-reduce:starting:translate-y-0">
            {notice.text}
          </p>
        )}
      </div>
    </main>
  )
}

export function Retry({ t, text, onRetry }: { t: Strings; text: string; onRetry: () => void }) {
  return (
    <div className="mt-8 grid justify-items-start gap-3">
      <p role="alert">{text}</p>
      <button onClick={onRetry} className={btn.secondary}>{t.retry}</button>
    </div>
  )
}
