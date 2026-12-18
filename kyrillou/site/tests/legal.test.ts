import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEGAL, LEGAL_PAGES, type LegalDoc } from '../src/content/legal/index.ts'
import { locales } from '../src/i18n/index.ts'
import { euro } from '../src/b/shop/money.ts'
import { DELIVERY_FEE_EUR } from '../src/lib/shop.ts'
import { orderOf, statementOf } from '../src/content/legal/withdrawal.ts'

// Each section's blocks, by kind (p, list, steps, form, to), so a missing or extra paragraph in a translation shows up.
const shape = (doc: LegalDoc) => doc.sections.map((s) => s.body.map((b) => (typeof b === 'string' ? 'p' : Object.keys(b)[0])))
const text = (doc: LegalDoc) => JSON.stringify(doc)

test('every language has the three legal pages, section for section, with nothing left blank', () => {
  for (const l of locales) {
    for (const k of LEGAL_PAGES) {
      const doc = LEGAL[l][k]
      assert.deepEqual(shape(doc), shape(LEGAL.en[k]), `${l} ${k}`)
      assert.ok(doc.title.trim() && doc.description.trim(), `${l} ${k}`)
      for (const s of doc.sections) assert.ok(s.h.trim(), `${l} ${k}`)
      assert.doesNotMatch(text(doc), /undefined|null|NaN|\{\w+\}/, `${l} ${k}`)
    }
    for (const [k, v] of Object.entries(LEGAL[l].ui)) assert.ok(v.trim(), `${l} ui.${k}`)
  }
})

test('the email and withdrawal wording exists in every language, with the same placeholders', () => {
  for (const l of locales) {
    for (const group of ['ui', 'email', 'withdraw'] as const) {
      const en: Record<string, string> = LEGAL.en[group]
      assert.deepEqual(Object.keys(LEGAL[l][group]).sort(), Object.keys(en).sort(), `${l} ${group}`)
      for (const [k, v] of Object.entries(LEGAL[l][group] as Record<string, string>)) {
        assert.ok(v.trim(), `${l} ${group}.${k}`)
        assert.deepEqual((v.match(/\{\w+\}/g) ?? []).sort(), (en[k].match(/\{\w+\}/g) ?? []).sort(), `${l} ${group}.${k}: placeholders`)
      }
    }
  }
})

test('the delivery fee, the 14 days, the online withdrawal and the model cancellation form are on the delivery and returns page in every language', () => {
  for (const l of locales) {
    const returns = LEGAL[l].returns
    assert.ok(text(returns).includes(euro(l, DELIVERY_FEE_EUR)), `${l}: fee`)
    assert.ok(text(LEGAL[l].terms).includes(euro(l, DELIVERY_FEE_EUR)), `${l}: fee in the terms`)
    assert.match(text(returns), /14/, l)
    assert.ok(returns.sections.some((s) => s.body.some((b) => typeof b === 'object' && 'action' in b)), `${l}: the online withdrawal`)
    const form = returns.sections.flatMap((s) => s.body).find((b) => typeof b === 'object' && 'form' in b)
    assert.ok(form, `${l}: model form`)
    assert.ok(typeof form === 'object' && 'form' in form && form.form[0].includes('kirilloueyecare@gmail.com'), `${l}: the form is addressed to the shop's email`)
  }
})

test('frames typed one per line are listed with commas in the withdrawal statement, and no frames means the whole order', () => {
  const s = statementOf(LEGAL.en.withdraw, 'Ray-Ban RB2180 710/73\r\nGucci GG1331S 001\n\n  Versace VE2287 1002/87  \n')
  assert.ok(s.includes('goods: Ray-Ban RB2180 710/73, Gucci GG1331S 001, Versace VE2287 1002/87.'), s)
  assert.doesNotMatch(s, /\n/)
  assert.ok(statementOf(LEGAL.en.withdraw, ' \n ').includes(LEGAL.en.withdraw.whole))
})

test('the order box keeps just the order numbers from a pasted link or a note, in capitals, and anything else as typed', () => {
  assert.equal(orderOf('https://kyrilloueyecare.com/b/ru/withdraw/?order=KE-1A2B3C4D'), 'KE-1A2B3C4D')
  assert.equal(orderOf('ke-1a2b3c4d'), 'KE-1A2B3C4D')
  assert.equal(orderOf('Orders KE-1A2B3C4D and ke-5e6f7a8b, also KE-1A2B3C4D'), 'KE-1A2B3C4D, KE-5E6F7A8B')
  assert.equal(orderOf('  Bought on 2 December, a Gucci frame '), 'Bought on 2 December, a Gucci frame')
  assert.equal(orderOf('KE-1A2B3C4D5'), 'KE-1A2B3C4D5', 'not an order number: nine characters')
})

test("when the confirmation couldn't be emailed, the page asks for a screenshot now instead of keeping a page that can't be kept", () => {
  assert.match(LEGAL.en.withdraw.notEmailed, /screenshot of this page now/)
  assert.doesNotMatch(LEGAL.en.withdraw.notEmailed, /keep this page/)
  assert.doesNotMatch(LEGAL.el.withdraw.notEmailed, /κρατήστε αυτή τη σελίδα/)
  assert.doesNotMatch(LEGAL.ru.withdraw.notEmailed, /сохраните эту страницу/)
})
