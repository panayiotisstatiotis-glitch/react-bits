# Wabia site

Site for Wabia (a scrolling home page plus a quote page), built with React, Vite, [Lenis](https://lenis.dev) smooth scrolling and GSAP
(ScrollTrigger, SplitText), driven from one frame clock. `src/bits/` holds React Bits components from this repo
(TargetCursor, Magnet, ClickSpark, TextPressure, SpotlightCard). With "reduce motion" switched on, Lenis and every
scroll effect are off and the page is a plain document.

```bash
npm install
npm run dev      # local preview at the address it prints
npm run build    # production build in dist/
npm test         # form validation and /api/quote tests
```

## Sample websites

"Try a sample website" opens `sample.html`: Drosia Air-Con, a local business. The strip on top
([src/sample-banner.css](src/sample-banner.css)) switches to `sample-landing.html`: Loopwright, a landing page with its
own plain JavaScript and CSS in `src/loopwright/`. Both companies are made up, and search engines are told to skip both
pages.

## Quote form

The form lives on its own page, `quote.html` (every "Request a quote" button links there; a price ticket's
button adds `?plan=starter|business|pro` to pre-select the plan). It asks five things: name, an email or
phone number, trade, town and what they need. Business name, best way to reach them, current website, plan,
must-haves and timeline sit in an optional "Add more detail" group. A hidden field catches bots. It posts to `/api/quote`
([api/quote.js](api/quote.js)), a Vercel Function that checks the request again, **saves it for good** in a Postgres
database (Neon, table `quote_requests`, see [api/_db.js](api/_db.js)) and then **emails it to you** through
[Resend](https://resend.com). Keys and the database address only ever live in the server environment.

The page shows "Request sent" once at least one copy exists: if the email fails the request is still in the database,
and if the database is down it still reaches your inbox. If neither works, the visitor sees an error and keeps what
they typed.

Before it can receive real requests:

1. Deploy to Vercel with the project's **Root Directory** set to `wabia-site`.
2. **Database:** in the Vercel project, Storage → Create Database → Neon (free plan) → connect it to the project.
   That adds `DATABASE_URL`. The table is created by the first request.
3. **Email:** create a [Resend](https://resend.com) account and an API key. To start, the sender can be
   `Wabia <onboarding@resend.dev>` and Resend will deliver to the email address you signed up with; to send to any
   inbox, verify your own domain in Resend and use an address on it.
4. In Vercel → Settings → Environment Variables, set `RESEND_API_KEY`, `QUOTE_TO_EMAIL` (your inbox) and
   `QUOTE_FROM_EMAIL` (see [.env.example](.env.example)), then redeploy.
5. Send yourself a test request from the live quote page.

**Reading saved requests:** Vercel → Storage → your Neon database → Open in Neon → Tables → `quote_requests`
(newest last; `emailed_at` is empty for any request whose email didn't go out). Or run
`SELECT * FROM quote_requests ORDER BY received_at DESC;` in Neon's SQL editor.

`npm run dev` has no `/api`, so sending from a local preview shows an error rather than a fake success.
To test real sending locally, run `vercel dev` with the same variables in `.env.local`.
