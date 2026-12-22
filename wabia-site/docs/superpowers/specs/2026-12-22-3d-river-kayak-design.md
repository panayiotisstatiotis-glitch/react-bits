# 3D river and kayak (home page)

**Asked for:** "remake the river so it looks 3d and its more realistic. also when there the van make it a kayak where it
flows on the river so the river can also be going sideways then have waterfalls then again sideways", with the gestures,
emil-design-eng, improve-animations, find-animation-opportunities and animate-expo skills, then break-ui.

**Why:** flat neon stripes on black were the main thing that made the home page look generated.

## What it is

- One WebGL 2 canvas under the page (no library). The river is a mesh of sections, bank to bank, in the order the water
  passes them. The view looks down 35°. Shaders make water, foam, rock banks, mist and the kayak.
- It runs sideways along a terrace, goes over a waterfall half the window wide, runs back, all the way down the page.
- Kept from before: behind every letter, all the blues mixed, half the window wide where it is free, narrow behind each
  key element, flowing when nothing scrolls, the opening ring that becomes the logo and then the river.
- Process: the river goes from card to card. A kayak rides it, with the day counter above it. On wide screens it can be
  pulled sideways, with a mouse or a finger; a flick goes on to the next step.
- Under text the water is dark and quiet (`data-calm`).

## How it is built

| File                             | Does                                                         |
| -------------------------------- | ------------------------------------------------------------ |
| `src/river.js`                   | The shapes and the kayak's ride. Pure functions, unit-tested |
| `src/riverGL.js`, `src/kayak.js` | The drawing                                                  |
| `src/components/River.jsx`       | Reads the page, lays the river out, keeps the pace           |
| `src/components/Process.jsx`     | The course, the ride, the drag                               |

- **Cost:** the picture is at most 2.2 million points; phones repaint 30 times a second when only the water moves; it is
  laid out again only while something moves it.
- **Slow devices** (`pacer` in `src/river.js`): a softer river, in steps; none if even the softest is far too slow. After
  a while without falling behind it goes back up, a step at a time. Where softer is no faster, the river is not what is
  slow (a busy laptop, or a browser that saves battery at 30 pictures a second): it stays sharp. Where there is none, it
  is tried again after 1, 4, 16… seconds, as a busy moment may just have ended when it went.
- **No WebGL, or one without a graphics chip** (known by its name; asking the browser is not enough): no river. The page
  and its light panels stand on their own.
- **Reduced motion:** still water, still kayak, the four steps in view.

## Approaches

1. **Raw WebGL (chosen).** Real relief, light and foam, about 10 kB. Costs shader code to look after.
2. A 3D library. Same picture, over 100 kB more for a page whose point is speed.
3. A generated video or image. Cannot follow the text, the phones and the screen size.

## Motion audit (improve-animations)

| #   | Severity | Where           | Found                                                                                     | Done                                                        |
| --- | -------- | --------------- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------- |
| 1   | High     | `PlanScene.jsx` | Price cards faded by scroll: stopping left two ghosts and "€2,84…"                        | The scroll picks the card, the change plays in time         |
| 2   | High     | `Work.jsx`      | Phones swapped by scroll, could rest as two ghosts; `power2.in` on the way out            | Same, in CSS (`data-at`)                                    |
| 3   | High     | `Hero.jsx`      | Everything after the zoom faded by scroll; an empty screen between headline and phone     | The page itself shrinks into the phone; the rest are states |
| 4   | Medium   | `Statement.jsx` | The search card could rest half typed, rows on top of each other                          | Plays once, by itself                                       |
| 5   | Medium   | `Pricing.jsx`   | VAT, support and hosting could rest half faded                                            | Come into focus once                                        |
| 6   | Medium   | `Process.jsx`   | Scene could rest between steps, the van between stops                                     | The kayak follows with weight, and never rests on a fall    |
| 7   | Medium   | `Hero.jsx`      | Notifications covered the phone's headline                                                | They fill its three empty rows                              |
| 8   | Medium   | `River.jsx`     | The river was one frame behind the smooth scroll, and "breathed" when a key element faded | Same frame; it follows where elements rest                  |
| 9   | Low      | `River.jsx`     | The opening ring began to draw slowly                                                     | `power2.out`                                                |

**Missed opportunities (find-animation-opportunities)**

| #   | Where                   | Purpose                       | Built                                                                 |
| --- | ----------------------- | ----------------------------- | --------------------------------------------------------------------- |
| 1   | Process on wide screens | Feedback, spatial consistency | Pull the river, flick to the next step                                |
| 2   | The river               | Feedback                      | Rings where the pointer or a finger touches the water                 |
| 3   | The kayak               | Explanation                   | It paddles, leans, noses down over a fall and splashes where it lands |

**Rejected**

- River through the header or the menu. Seen on every visit, in the way of navigation (frequency).
- A splash on every button press. The press state already answers (purpose).
- Sideways drag on phones. The steps are a column there and a swipe would fight the scroll (function).
- Kayak that steers toward the pointer. Decoration that would move while someone reads (function).
- Water on the quote page. A form is for filling in (function).

**Verdict:** the page had enough motion; its fault was motion that could stop half done. Scroll now decides _what_ is
shown, time decides _how_ it changes.

**animate-expo** is for React Native, so none of it applies directly. Its rules that carry over are kept: the finger is
followed 1:1, a release hands its speed on, no work per frame that can be avoided, and reduced motion from the start.

## Worst case (break-ui)

`npm run dev`, then the switch at the bottom of any page, or `?data=worst`: every text in Greek (about 1.3× as long) and
five-figure prices. It lives in `dev/worst-case/` and is never built. Tried at 14 window sizes from 320×568 to 2560×1440,
sideways phones, 200% zoom, reduced motion, no graphics chip, slow devices, the keyboard, and turning a phone.

**What broke.** All fixed. "Live" was already so before this work.

| #   | Severity | Live | What broke                                                                                       | Fix                                                    |
| --- | -------- | ---- | ------------------------------------------------------------------------------------------------ | ------------------------------------------------------ |
| 1   | Broken   | yes  | A Google Maps link pasted into "details" made the quote form 1,000px too wide; Send out of reach | `.field textarea` in `styles.css`                      |
| 2   | Broken   | yes  | On small and sideways phones Tab and screen readers skipped the whole quote form                 | See-through, not hidden: `focusFrom` in `motion.js`    |
| 3   | Broken   | no   | Without a graphics chip the page froze for half a second a frame                                 | `SOFTWARE` in `riverGL.js`, `pacer` in `river.js`      |
| 4   | Broken   | yes  | Sideways phone and 200% zoom: the hero was cut off, Work's phones could not be used              | `useHeld` in `motion.js`: hold a scene only if it fits |
| 5   | Broken   | yes  | 320×568 and 375×548: the hero's buttons were cut off, the caption lay behind the phone           | Phone hero sizes in `styles.css`                       |
| 6   | Broken   | yes  | Greek: Work's heading and text lay on top of each other, its link was cut off                    | `useHeld`; `fits` in `Work.jsx`                        |
| 7   | Broken   | yes  | Short laptop windows: the longest step card was cut off                                          | `max-height: 720px` in `styles.css`, `useHeld`         |
| 8   | Broken   | yes  | Turning a phone jumped to another section                                                        | `keep` in `App.jsx`                                    |
| 9   | Ugly     | yes  | The search card cut its details short, its badge took half the row                               | `.search__row` in `styles.css`                         |
| 10  | Ugly     | yes  | Greek at 320px: header button, long buttons and plan labels were wider than the screen           | They wrap: `.btn--lg`, `.ticket__top`, `.header__bar`  |
| 11  | Ugly     | no   | Where Work's phones are stacked, the river kept to the first and folded beside the others        | `River.jsx`, "take turns in one place"                 |
| 12  | Ugly     | yes  | 1000×700: the progress bar ran through "Concept 01"                                              | `fits` in `Work.jsx`                                   |
| 13  | Ugly     | yes  | "Before" in a sample site was crossed out by its hatching                                        | `.p-before` in `concepts.css`                          |
| 14  | Ugly     | no   | A button that got the focus at the very bottom edge of the window stayed see-through             | `onFocus` in `App.jsx`                                 |
| 15  | Ugly     | yes  | Greek on phones: the yearly price of a shop was split over two lines                             | `.shop__care strong` in `styles.css`                   |

**Decisions**

- Long buttons and labels wrap onto a second line; nothing is cut short with "…", because every word here sells.
- A scene that does not fit is laid out down the page, as with reduced motion, rather than made smaller.
- Text sizes stay in px, so a browser's own text-size setting does nothing (zoom works). Changing that touches every size
  on the site.

**Held up:** price and shop cards, five-figure prices, headings, 1920 and 2560px, very long and one-word names and emails in
the quote form and its thank-you, the river's own shape at every size.

**Fragile:** without JavaScript there is no page. The sample phones' smallest texts were only partly tried in Greek.
