import { test } from 'node:test'
import assert from 'node:assert/strict'
import { LEGAL, LEGAL_PAGES, type LegalDoc } from '../src/content/legal/index.ts'
import { locales } from '../src/i18n/index.ts'
import { euro } from '../src/b/shop/money.ts'
import { DELIVERY_FEE_EUR } from '../src/lib/shop.ts'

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
