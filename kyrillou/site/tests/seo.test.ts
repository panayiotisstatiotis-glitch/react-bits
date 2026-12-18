import { test } from 'node:test';
import assert from 'node:assert/strict';
import { opticianJsonLd } from '../src/lib/seo.ts';

const ld = opticianJsonLd('en') as any;
const spec: Array<{ dayOfWeek: string; opens: string; closes: string }> = ld.openingHoursSpecification;
const on = (d: string) => spec.filter((s) => s.dayOfWeek === d);

test('one spec entry per opening span', () => {
  assert.equal(spec.length, 10);
  assert.equal(on('Monday').length, 2);
  assert.equal(on('Sunday').length, 0);
});

test('Wednesday is a single morning span', () => {
  assert.deepEqual(on('Wednesday').map(({ opens, closes }) => ({ opens, closes })), [{ opens: '09:00', closes: '13:00' }]);
});

test('contact and geo facts', () => {
  assert.equal(ld['@type'], 'Optician');
  assert.equal(ld.telephone, '+357 26 935333');
  assert.equal(ld.geo.latitude, 34.774459);
  assert.equal(ld.sameAs.length, 3);
});

test("the sitemap lists site B's home page in each language, with the others as alternates", async () => {
  const { default: sitemap } = await import('../app/sitemap.ts');
  const { SITE_URL } = await import('../src/lib/seo.ts');
  const e = sitemap() as any[];
  const b = (l: string) => `${SITE_URL}/b/${l}/`;
  assert.deepEqual(e.map((x) => x.url), [b('en'), b('el'), b('ru')]);
  for (const x of e) assert.deepEqual(x.alternates.languages, { en: b('en'), el: b('el'), ru: b('ru') });
});

test('SITE_URL has no trailing slash', async () => {
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync(process.execPath, ['-e', "import('./src/lib/seo.ts').then(m=>console.log(m.SITE_URL))"], { env: { ...process.env, SITE_URL: 'https://x.test//' }, encoding: 'utf8' });
  assert.equal(out.trim(), 'https://x.test');
});

test("without SITE_URL, the site's links use the shop's own domain", async () => {
  const { execFileSync } = await import('node:child_process');
  const { SITE_URL: _, ...env } = process.env;
  const out = execFileSync(process.execPath, ['-e', "import('./src/lib/seo.ts').then(m=>console.log(m.SITE_URL))"], { env, encoding: 'utf8' });
  assert.equal(out.trim(), 'https://kyrilloueyecare.com');
});

test("Google is told site B's home page is the main one, from both versions of the site", async () => {
  const { generateMetadata } = await import('../src/lib/meta.ts');
  const m = await generateMetadata({ params: Promise.resolve({ locale: 'el' }) });
  assert.equal(m.alternates?.canonical, '/b/el/');
  assert.deepEqual(m.alternates?.languages, { en: '/b/en/', el: '/b/el/', ru: '/b/ru/', 'x-default': '/b/en/' });
  assert.equal((m.openGraph as { url?: string })?.url, '/b/el/');
});

test("the shop's details for Google link to site B's home page", async () => {
  const { SITE_URL } = await import('../src/lib/seo.ts');
  assert.equal((opticianJsonLd('ru') as any).url, `${SITE_URL}/b/ru/`);
});
