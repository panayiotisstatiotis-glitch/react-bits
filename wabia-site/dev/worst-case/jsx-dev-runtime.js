// Development only (see vite.config.js): the same pages with worst-case words and prices, to see what breaks. The page is
// written in English; ?data=worst gives every component the text a Greek translation would, and five-figure prices.
import { Fragment, jsxDEV as make } from 'react/jsx-dev-runtime';
import words from './words.json';

const PRICES = { 249: '1,249', 459: '4,590', 889: '12,889', '1,199': '11,990', '1,949': '19,490', '2,959': '29,590' };
const FEES = { 950: '10,741', '1,700': '18,241', '2,500': '25,000', 290: '1,290', 490: '2,490', 790: '3,790' };
const worst = new URLSearchParams(location.search).get('data') === 'worst';

const say = v => {
  if (Array.isArray(v)) return v.map(say);
  if (typeof v !== 'string') return v;
  const key = v.trim();
  return v.replace(key, words[key] ?? PRICES[key] ?? FEES[key] ?? key);
};

export { Fragment };
export const jsxDEV = (type, props, ...rest) => {
  if (!worst || !props) return make(type, props, ...rest);
  const { children, value } = props;
  return make(
    type,
    {
      ...props,
      ...(children !== undefined && { children: say(children) }),
      ...(typeof type === 'function' && PRICES[value] && { value: PRICES[value] })
    },
    ...rest
  );
};

if (worst) document.documentElement.lang = 'el';
const bar = document.createElement('nav');
bar.setAttribute('aria-label', 'Data');
bar.innerHTML = `<style>
  .data-switch { position: fixed; z-index: 999; bottom: 12px; left: 50%; display: flex; gap: 2px; padding: 3px; translate: -50%;
    border-radius: 9px; background: #d5d5da; font: 500 13px/1 system-ui; white-space: nowrap; }
  .data-switch a { padding: 7px 12px; border-radius: 7px; color: #333; text-decoration: none; }
  .data-switch a[aria-current] { background: #fff; color: #000; }
</style><a href="?${location.hash}">Demo data</a><a href="?data=worst${location.hash}">Worst case</a>`;
bar.className = 'data-switch';
bar.querySelectorAll('a')[+worst].setAttribute('aria-current', 'true');
document.body.append(bar);
