# Science Sphere website, v2

The website for Science Sphere, the MRU science experience: Mount Royal University's student science magazine.
Built with [Next.js](https://nextjs.org).

## Run it on your computer (VS Code)

First time:

```bash
cd "C:\Users\<you>\Downloads\Science Sphere"
git clone https://github.com/qafa-17/science-sphere-v2
```

Then open the `science-sphere-v2` folder in VS Code (**File → Open Folder...**), open the terminal (**View → Terminal**) and run:

```bash
npm install
npm run dev
```

Wait for `✓ Ready`, then open **http://localhost:3000**. If that doesn't load, try **http://127.0.0.1:3000**.

When there are new changes: stop it with <kbd>Ctrl</kbd> + <kbd>C</kbd>, then `git pull`, `npm install`, `npm run dev`.

## Where things are

- `components/landing/` the landing page; `lib/scenes/` its drawings (night sky and mountains, sphere, ocean, particle cards)
- Issues are added and edited in the dashboard (Issues): PDF or page images in, links and QR codes picked up, boxes drawn for links, page jumps, videos and sound; `lib/issues.ts` holds the built-in Issues 1 to 3 (brought in from the dashboard; also the fallback)
- `/issues` is the archive: files fan out as you scroll, hover pulls one out, click opens it in the reader below (with zoom and full screen)
- `/issues/3` still opens Issue 3 on its own page, e.g. for links like `/issues/3?page=16`
- `lib/themes.ts` the top bar's colours on each page
- Team cards are edited in the dashboard (Team for owners; My card for each editor); `lib/team.ts` is only the fallback if Supabase can't be reached
- `app/admin/team-editor/PhotoTool.tsx` the photo tool: background removed in the browser (MediaPipe), eyes lined up with the other photos, black and white made for the ID card
- `/team` the poster-style team page; `/team/ids` the flipping ID cards
- `lib/pitch.ts` story types, subjects and which editor gets them, formats. For now, Send opens the person's email app with the pitch filled in, addressed to the magazine inbox (`lib/pitchMailto.ts`)
- `lib/cpu.ts` the CPU cursor's traces
- `lib/officeHours.ts` how office hours work (open now, the timetable, the pause); the hours themselves are set in the dashboard
- `/admin` the dashboard (sign in with an emailed code; opens only from Canada, see `proxy.ts` and `ADMIN_COUNTRIES`); `supabase/migrations/` the database setup, run in order in Supabase's SQL Editor
- `app/api/keep-alive` + `vercel.json`: a daily check-in so Supabase never pauses the database for being idle; it also emails the trap report
- Trap pages (`lib/server/traps.ts`, caught in `proxy.ts`): addresses like /wp-admin that only scanners try; visits are recorded (dashboard → Trap visits, kept 30 days)
- Pitches: `app/pitch/actions.ts` sends them (saved in Supabase, emailed through Resend to the magazine inbox only, plus a thank-you). They send from the website once `RESEND_API_KEY` is set in Vercel (and the site redeployed); until then Send opens an email. The robot check uses `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` (Cloudflare Turnstile), skipped while those are empty
- `public/brand/` the logo, `public/graphics/crow/` the mascot frames
