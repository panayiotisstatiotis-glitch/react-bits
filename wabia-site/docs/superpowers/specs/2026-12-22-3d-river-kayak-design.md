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

- **Cost:** the picture is at most 2.2 million points, softer if frames come late; phones repaint 30 times a second when
  only the water moves; it is laid out again only while something moves it.
- **No WebGL, or only a software one:** no river; the page and its light panels stand on their own.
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
