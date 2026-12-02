// The dashboard guide: one copy of the words, used by the Help page
// (app/admin/(owner)/help). The Google Docs version (docs/Science Sphere
// website guide.docx) was made from the same words: when you change something
// here, change it there too. Keep it plain: no em dashes, short steps.
//
// Blocks:
//   p      a paragraph
//   steps  numbered steps
//   list   bullet points
//   tip    a note in a box
//   shot   where a screenshot goes (shown in the Docs version only)

export type Block =
  | { t: "p"; text: string }
  | { t: "steps"; items: string[] }
  | { t: "list"; items: string[] }
  | { t: "tip"; text: string }
  | { t: "shot"; text: string };

export type Section = { id: string; title: string; blocks: Block[] };

export const GUIDE_TITLE = "Science Sphere website: how everything works";
export const GUIDE_INTRO =
  "This guide is for whoever looks after sciencesphere.ca. You don't need to know any code. Everything day to day happens in the dashboard at sciencesphere.ca/admin. The last few sections cover the accounts behind the site, for the rare times something needs fixing there.";

export const GUIDE: Section[] = [
  {
    id: "sign-in",
    title: "1. Signing in",
    blocks: [
      { t: "p", text: "There are no passwords. You sign in with a code sent to your email." },
      {
        t: "steps",
        items: [
          "Go to sciencesphere.ca/admin.",
          "Type your email and press Email me a code.",
          "Open the email from no-reply@sciencesphere.ca (check junk the first time) and type the 8-digit code.",
          "Press Sign in. You stay signed in on that device until you press Sign out.",
        ],
      },
      { t: "shot", text: "The sign-in page with an email typed in." },
      { t: "shot", text: "The page asking for the 8-digit code." },
      {
        t: "list",
        items: [
          "Only emails on the People page (owners) or on a Team card (editors) can get a code.",
          "Owners see the whole dashboard. Editors only see My card, where they edit their own Team card.",
          "After 5 wrong codes, that email has to wait 15 minutes.",
          "The dashboard only opens from Canada. Anywhere else, it shows the normal \"page not found\". See \"Travelling\" in Fixing things.",
        ],
      },
    ],
  },
  {
    id: "home",
    title: "2. Home and the Change log",
    blocks: [
      { t: "p", text: "Home shows the latest changes and shortcuts to each part of the dashboard. The menu on the left (at the top on a phone) goes everywhere else." },
      { t: "shot", text: "The dashboard Home page, with the menu." },
      {
        t: "p",
        text: "The Change log lists every change anyone has made: who, when, and what. If a change was a mistake, press Undo next to it and the site goes back to how it was. Changes made together (like saving several office hours at once) are undone together.",
      },
      { t: "shot", text: "The Change log, with an Undo button visible." },
      { t: "tip", text: "Pitches and Trap visits aren't in the Change log, and removing a pitch can't be undone." },
    ],
  },
  {
    id: "landing-card",
    title: "3. The landing card",
    blocks: [
      {
        t: "p",
        text: "The landing card is the first board that appears on the home page. When nothing is scheduled, it shows the default Pitch a story card. You can schedule your own cards for the pitch meeting, an event, or an announcement.",
      },
      { t: "shot", text: "The Landing card page: \"on the site right now\" at the top and the list of cards." },
      {
        t: "steps",
        items: [
          "Open Landing card in the menu.",
          "Pick the kind of card: This month's pitch meeting, Event, or Announcement.",
          "Fill in the title, the date and times, the location and a short line. Leave the small top line empty and it fills itself in.",
          "Tick Show a countdown to the start if you want one.",
          "Buttons: type the words and where it goes (a full web address, or a page on the site like /pitch). Leave a button empty to hide it.",
          "When it shows: leave the start empty to show it straight away. Leave the end empty and it steps aside at 7am the morning after the event, when the Pitch a story card comes back on its own.",
          "Check the preview, then press Save and publish (or Save as draft to finish later).",
        ],
      },
      { t: "shot", text: "The card form filled in, with the preview beside it." },
      { t: "shot", text: "The landing page on a phone showing the scheduled card with its countdown." },
      { t: "tip", text: "To change a card, press Edit next to it in the list. To take it down early, press Remove." },
    ],
  },
  {
    id: "office-hours",
    title: "4. Office hours",
    blocks: [
      { t: "p", text: "The heart and \"office open\" in the top bar, and the timetable on the Contact page, come from here. All times are Calgary time." },
      {
        t: "steps",
        items: [
          "Open Office hours in the menu.",
          "Set the room.",
          "Add a row for each time the office is open: the day, from and to. Add as many times on one day as you need.",
          "For exams or holidays, tick Pause office hours and choose the day they start again. Until then the site says they're paused.",
          "Press Save all changes.",
        ],
      },
      { t: "shot", text: "The Office hours page with a few times and the weekly timetable." },
      { t: "shot", text: "The Contact page showing the timetable." },
    ],
  },
  {
    id: "team",
    title: "5. The Team page and editors' cards",
    blocks: [
      { t: "p", text: "Each person on the Team page has a card: name, position, degree, expertise, a short line about them, and a photo. The photo is used in colour on the Team page and in black and white on the ID cards, made automatically." },
      {
        t: "list",
        items: [
          "Owners: open Team to edit anyone's card (Edit card), add someone, change the order (the arrows), Hide or Show a card, or Remove one. Undo in the Change log brings a removed card back.",
          "Add the person's email to their card and they can sign in and edit their own card (My card). They can't change their email, position, or whether the card is shown.",
          "New cards stay hidden until you tick Show on the Team page.",
        ],
      },
      { t: "shot", text: "The Team list in the dashboard." },
      { t: "shot", text: "Editing a card, with the photo tool open." },
      {
        t: "p",
        text: "Photos: choose a photo, fit the face in the oval with the eyes on the line, and press Use this photo. The background is removed and the black and white version is made for you. For the cleanest result:",
      },
      {
        t: "list",
        items: ["A plain, light wall behind you.", "Even light on your face, no strong shadows.", "Face the camera, head and shoulders in the frame.", "No sunglasses. A phone camera is fine."],
      },
      { t: "shot", text: "The photo tool showing both versions (colour and black and white)." },
    ],
  },
  {
    id: "issues",
    title: "6. Issues",
    blocks: [
      { t: "p", text: "Every issue on the site lives here, including Issues 1 to 3. An issue has four steps, and stays a draft (not on the site) until you publish it." },
      {
        t: "steps",
        items: [
          "Open Issues and press + New issue. It takes the next number by itself (that number is what the folders show, like issue_4, and the address, like sciencesphere.ca/issues/4).",
          "Step 1, the basics: the season (like Winter 2027), the cover colour, a summary, and up to three featured articles. Press Save the basics.",
          "Step 2, the pages: choose From a PDF and pick the PDF, or Page images and upload one image per page. Page 1 becomes the cover unless you choose a different cover image.",
          "Step 3, links, videos and sound: check the boxes found in the PDF, and draw boxes for anything else (see below).",
          "Step 4: press Preview to read it like a visitor, then Publish.",
        ],
      },
      { t: "shot", text: "The Issues list." },
      { t: "shot", text: "An issue's page showing steps 1 to 4." },
      {
        t: "p",
        text: "From Canva: before downloading, select each web address and each contents line, click Link, and paste the address or choose the page. Then Share, Download, PDF Standard. Links made this way, links to other pages, and QR codes are all found automatically when you upload the PDF.",
      },
      { t: "shot", text: "Canva's Link button with a web address pasted in." },
      {
        t: "p",
        text: "Boxes you draw by hand: videos and sound (a PDF can't hold them), and any link that wasn't made with Canva's Link button. On the Links, videos and sound page, pick the page, choose the kind of box, drag it into place, and fill in where it goes or upload the file. Save when you're done.",
      },
      { t: "shot", text: "The Links, videos and sound page with a box being drawn." },
      { t: "tip", text: "Uploading new pages replaces all of an issue's pages and boxes. Undo in the Change log can bring the old ones back." },
    ],
  },
  {
    id: "pitches",
    title: "7. Pitches",
    blocks: [
      {
        t: "p",
        text: "When someone sends the Pitch a Story form, three things happen: it's saved on the Pitches page, it's emailed to sciencesphere@mtroyal.ca, and the person gets a thank-you email. Pressing Reply on the email answers them directly.",
      },
      { t: "shot", text: "A pitch email in the sciencesphere inbox." },
      {
        t: "list",
        items: [
          "Files sent with a pitch are only on the Pitches page (owners only). Click a file name to download it.",
          "Use Search to find a pitch by name, subject or words in it, and Sort to change the order.",
          "Reply opens an email to the person. Remove deletes the pitch and its files for good.",
          "If a pitch says it didn't reach the inbox by email, it's only on this page. Answer it from here.",
        ],
      },
      { t: "shot", text: "The Pitches page with search and sort." },
    ],
  },
  {
    id: "people",
    title: "8. People (owners)",
    blocks: [
      { t: "p", text: "Owners can use the whole dashboard. The magazine account (sciencesphere@mtroyal.ca) is always an owner and can't be removed, so the magazine can never be locked out." },
      {
        t: "steps",
        items: ["Open People.", "Under add someone, type their name and the email they'll sign in with, and press Add as owner.", "They can now sign in at sciencesphere.ca/admin with a code."],
      },
      { t: "shot", text: "The People page." },
      { t: "tip", text: "Remove people when they leave the magazine. It's the most important yearly job (see the Handover checklist)." },
    ],
  },
  {
    id: "traps",
    title: "9. Trap visits",
    blocks: [
      {
        t: "p",
        text: "Scanners try addresses like /wp-admin on every website, looking for a way in. Our site doesn't have those pages, so anyone visiting one is a scanner. They only see \"page not found\", and each visit is recorded here with the country and internet address. Dashboard visits from outside Canada are recorded too.",
      },
      {
        t: "list",
        items: [
          "Each morning around 7am, sciencesphere@mtroyal.ca gets a Trap report if anything new was caught. Quiet days send nothing.",
          "Visits most days are normal. They don't mean anyone got in.",
          "Send report now sends the report straight away. Visits are kept for 30 days.",
        ],
      },
      { t: "shot", text: "The Trap visits page." },
      { t: "shot", text: "A Trap report email." },
    ],
  },
  {
    id: "accounts",
    title: "10. Behind the scenes: the accounts",
    blocks: [
      { t: "p", text: "These all belong to the magazine account (sciencesphere@mtroyal.ca). Only owners should have access, ideally with two-step sign-in turned on." },
      {
        t: "list",
        items: [
          "GitHub (science-sphere-mru/science-sphere-website): the site's code. Any change there goes live through Vercel.",
          "Vercel: runs the site. Settings, Environment Variables holds the site's keys. Deployments shows every version. Analytics shows visitors. Logs shows errors.",
          "Supabase: the database behind the dashboard (cards, office hours, team, issues, pitches, trap visits) and its files. Also sends the sign-in codes, through Resend.",
          "Resend: sends every email from no-reply@sciencesphere.ca.",
          "Cloudflare: the sciencesphere.ca address settings (DNS), and Turnstile, the check on the Pitch form that tells people from robots.",
        ],
      },
      { t: "shot", text: "Vercel: the project's Environment Variables page (with the values hidden)." },
      {
        t: "p",
        text: "The site's keys in Vercel. Never paste these anywhere else, and never share a secret key:",
      },
      {
        t: "list",
        items: [
          "NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: where the database is (fine to be public).",
          "SUPABASE_SECRET_KEY: secret. Supabase, Project Settings, API Keys.",
          "RESEND_API_KEY: secret. Resend, API Keys (Sending access, sciencesphere.ca only). Pitches send from the website only while this is set.",
          "NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY: Cloudflare, Turnstile.",
          "Optional: CRON_SECRET (protects the daily job), ADMIN_COUNTRIES (see Travelling).",
        ],
      },
      { t: "tip", text: "After adding or changing any key in Vercel, open Deployments, press the three dots on the newest one, and choose Redeploy. Keys only take effect after a redeploy." },
      {
        t: "p",
        text: "Every day at about 7am a job (set in the code) checks in with Supabase so the free database never pauses for being idle, and sends the Trap report.",
      },
    ],
  },
  {
    id: "fixing",
    title: "11. Fixing things",
    blocks: [
      {
        t: "list",
        items: [
          "No sign-in code arrives: check junk. Make sure the email is on People or on a Team card. Wait 15 minutes after 5 wrong codes. In Vercel Logs, search for \"sign-in:\" to see why.",
          "The dashboard says \"page not found\": you're outside Canada, or on a VPN set to another country.",
          "Travelling: in Vercel, add ADMIN_COUNTRIES with the countries allowed, like CA,US, then Redeploy. Delete it when you're back and Redeploy again.",
          "A pitch email didn't arrive: it's still on the Pitches page. In Vercel Logs, search for \"pitch:\" to see why.",
          "The Pitch form opens an email app instead of sending: RESEND_API_KEY is missing in Vercel, or the site wasn't redeployed after adding it.",
          "Something looks wrong after a change: Undo it in the Change log.",
          "The whole site is down: in Vercel, Deployments, find the last version that worked, press the three dots and choose Promote (or Instant Rollback).",
        ],
      },
    ],
  },
  {
    id: "handover",
    title: "12. Handover checklist (each new year or new team)",
    blocks: [
      {
        t: "steps",
        items: [
          "People: add the new owners, remove the ones who left.",
          "Team: add new editors' cards with their emails, hide or remove old ones.",
          "Make sure the new owners can sign in to the magazine account's Vercel, Supabase, Resend, Cloudflare and GitHub, with two-step sign-in on.",
          "Remove old members from those accounts too.",
          "Check where the sciencesphere.ca domain renews, and that the payment details are current.",
          "Send yourself a test pitch, and check the inbox, the thank-you and the Pitches page.",
        ],
      },
    ],
  },
  {
    id: "new-project",
    title: "13. Only if starting a new database",
    blocks: [
      {
        t: "p",
        text: "The database setup is already done. Only if the magazine ever moves to a new Supabase project: in Supabase, SQL Editor, New query, run each file in supabase/migrations on GitHub in order (001 to 009). Then add the magazine account to the admins list, put the new keys in Vercel, and Redeploy. Then press Bring in Issues 1, 2, 3 on the Issues page.",
      },
    ],
  },
];

/** Every screenshot the Docs version needs, in order, numbered. */
export function screenshotList() {
  let n = 0;
  return GUIDE.flatMap((s) => s.blocks.filter((b) => b.t === "shot").map((b) => ({ n: ++n, section: s.title, text: (b as { text: string }).text })));
}
