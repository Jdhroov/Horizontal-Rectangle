# Horizontal Rectangle — website

The website described in `horizontal-rectang65le-brand-product-spec.md`, built.
Section numbers below refer to that document; it is the authority, this is the
implementation.

---

## Run it

```bash
node tools/build.mjs            # build once -> site/
node tools/build.mjs --watch    # rebuild on change
node tools/build.mjs --serve    # build, watch, serve at http://localhost:4321
```

No dependencies, no install step, no framework. Node 18+.
`site/` is the deployable output — drop it on Netlify, Vercel, Cloudflare Pages
or any static host. It also opens correctly from `file://`.

## Structure

```
src/
  layout.html          the page shell: head, fonts, header, footer, scripts
  partials/
    header.html        logo lockup + primary nav
    footer.html        email capture, sitemap, legal, easter egg
    mascot.html        the modular rectangle mark (§11.3), inline SVG
  pages/               one file per page; `<!--meta -->` block sets title etc.
    index.html         homepage — the twelve sections of §13.1, in order
    how-it-works.html  about.html  team.html  daily-world.html
    programmes.html    faq.html    shipping.html  contact.html  404.html
    legal/             terms.html  privacy.html  accessibility.html
  assets/
    css/hr.css         the whole design system, one file, sectioned
    js/hr.js           nav, reveals, mascot, Daily World, forms, easter eggs
    img/               favicon + mark
    media/             hero video, poster frame, Rivera mural
tools/build.mjs        the builder (~140 lines)
site/                  generated output — do not hand-edit
```

Editing rule: change `src/`, run the build. Anything edited in `site/` is
overwritten.

## Page inventory (§13.2)

Home · How It Works · About / Manifesto · The Team · Daily World · Programmes ·
FAQ · Shipping & Delivery · Contact · Terms · Privacy · Accessibility · 404.

Navigation is four items plus one call to action (§13.3 asks for four or five).
Everything else lives in the footer.

---

## Decisions made, and why

**Typefaces (§13.4, open question 15.8).** GT America and Bradford are paid
licences, so the site ships the *structure* — grotesk over serif — rather than
the exact Emergence faces, which also avoids reading as derivative:

| Role | Face | Licence |
|---|---|---|
| Headings, UI, nav | **Archivo** | Open (SIL), Google Fonts |
| Body, reading copy | **Newsreader** | Open (SIL), Google Fonts |
| Labels, small caps, numerals | **Courier Prime** | Open (SIL), Google Fonts — the same family the reference site uses for its mono role |

To switch to the licensed faces later, change the first family in
`--font-grotesk` / `--font-serif` in `hr.css` and add the `@font-face` block.
Nothing else in the codebase names a typeface.

**Colour.** Deep-ish cyan blue `#17708C` as primary (§11.1 — saturated, calm,
not pastel), dusty gold `#B39A63` for the mark and for every hidden-detail
accent (§11.2), warm paper `#FBF9F5`, near-black `#0A0E10` for the dark bands.
The site is light by default like the reference; dark is used as an editorial
device for the hero, the "Why physical" section and the footer.

**Nothing is sold in the hero** (§13.1). One line, one subline, one CTA —
`How it works`. `Start in peace` appears in the header and on the programme
pages, never in the first viewport.

**The no-reveal rule is honoured and stated.** No photography of the postcard or
the flagship piece anywhere on the site. Both the homepage and How It Works
explain the choice openly rather than hoping nobody notices — §13.1 flags that
this removes the most persuasive asset, so the site argues for it instead.

**Full-bleed panels carry the page, not paragraphs** — the dominant unit on the
Emergence reference is an edge-to-edge field with a chip, one line and two lines
of description in a corner. Since the artifacts cannot be photographed, the
fields are the hero video, the Rivera mural, and **pure colour gradients** in
brand cyan and dusty gold with film grain (`.field-grad`), which is how the site
gets big imagery while honouring the no-reveal rule. Homepage body copy is about
half of what a text-led version would carry; the depth lives in the interior
pages, per §13.3.

**Typography and motion carry the identity** (§13.1), since no product imagery
exists: a large hero line, generous rules, a label column, and the mascot.

**The mascot is the motion vehicle** (§11.3, §13.3). One hollow rectangle that
becomes a robot, a car and a window, cycling on its own and on click. It is a
single inline SVG — parts fade in and out around a body that never gets redrawn,
so the mark stays the mark.

**Copy passes the §12.4 voice test.** No countdowns, no scarcity, no "don't get
left behind", no exclamation marks. Plain declaratives, the reader's feeling
named before the product, and the weak spots admitted out loud (the no-reveal
trade-off, being nineteen, delivery risk, the reels contradiction).

**Media.** The hero video is the founders' `hero banner video.mp4` — the pixel
world map resolving into fresco, which is §3.4 ("tech as art") almost literally.
The Rivera mural is used for §13.1 #7, "one surprising thing".

---

## What still needs you

### Placeholder copy
Every unresolved item is marked in the page with a dotted gold underline
(`class="tbc"`, hover for the note). Grep for it:

```bash
grep -rn 'class="[^"]*tbc' src/pages
```

Currently outstanding: founder names and biographies · advisor names and written
permission to list institutions · prices, currency and billing model · refund
and cancellation policy · serviceable pincodes · dispatch dates · email
addresses · legal copy (all three legal pages are unreviewed drafts) ·
reproduction rights for the Rivera image.

### Not connected
- **Forms** post nowhere. Set `window.HR_FORM_ENDPOINT` to a real handler and
  every form on the site starts submitting. Until then they say so in plain text
  instead of faking a success message.
- **Checkout** does not exist; programme buttons go to Contact.
- **Daily World** on the site is a sketch of the mechanic, not the product.

### Video, and how it keeps moving when autoplay is refused
The hero and the "Why physical" band use `hero banner video.mp4` (H.264 High,
yuv420p, `moov` before `mdat` — a clean file).

**macOS and iOS Low Power Mode suspend video autoplay in Safari**, and no web
API can override it or even report it: the `play()` promise can resolve while
the frames never advance. Check the setting with
`pmset -g | grep lowpowermode`. Chrome's battery saver and strict autoplay
settings behave the same way, so a real share of visitors would otherwise see a
frozen hero.

The film therefore ships twice:

1. **`hero.mp4`** — plays normally for everyone whose browser allows it.
2. **`hero-frames/001–023.jpg`** — the same clip as 23 images at 8fps, 640px
   (668 KB). Images are subject to no autoplay policy whatsoever, so this always
   animates.

`hr.js` judges playback by whether `currentTime` actually advanced after 1.2s.
If it did not, it preloads the frame sequence and cycles it in place of the
video. **It is fetched only in that case**, so nobody who can play the video
pays for it — and there is no play button anywhere, because the visitor should
never have to ask for it.

If even the frames fail to load, the poster still drifts slowly rather than
sitting frozen. Under `prefers-reduced-motion` all three are off by design.

One more server note: the dev server answers HTTP byte-range requests, without
which **Safari refuses to play video at all**. Real static hosts do this by
default — it only ever bites on a hand-rolled server.

### Assets worth upgrading
- The hero video is 702×396 and gets upscaled to full width. A 1920px master
  would sharpen it noticeably; a WebM alongside the MP4 would cut the weight.
- `reference video.mov` (152 MB, a screen recording of emergencemagazine.org) is
  kept out of `site/` deliberately — it is research, not an asset.

---

## Open questions from §13.5 and §15, and how the build treats them

| # | Question | Status in this build |
|---|---|---|
| 13.5.1 | Does Daily World get a homepage section? | Yes — section 08, with its own page. Easy to remove: delete the section from `src/pages/index.html`. |
| 13.5.2 | Is the free entry point physical or digital? | Digital — "one postcard's worth of writing, by email". A physical sample would break the no-reveal rule. |
| 13.5.3 | Programmes before or after the FAQ? | Before. Objections are answered last, closest to the footer capture. |
| 13.5.4 | Which typefaces? | Grotesk-over-serif structure with open faces. See above. |
| 13.5.5 | What does the hero CTA say? | `How it works`. `See what's inside` is unusable, and selling in the hero is ruled out. |
| 15.7 | Hero subline | Written, **not approved**. It is in `src/pages/index.html` with a comment above it. |
| 15.3 | Is Daily World retention or a product? | Left open, and the Daily World page says so on the page rather than assuming. |
| 15.2 | Are collected works numbered? | The copy assumes numbered and serialised. Say the word and it comes out. |

---

## Easter eggs on the site (§6.6, §13.3)

Brand-level, three of them, all quiet:

1. Type `rectangle` anywhere on any page.
2. Click the small hollow rectangle at the bottom right of the footer.
3. Open the browser console. There is a note there, and an HTML comment in the
   head that points at it.

Content-level eggs (§6.6.2) belong in the mailings, not here.

---

## Accessibility & performance notes

- Works with JavaScript disabled — every page reads and every link resolves.
- `prefers-reduced-motion` stops all animation, including the hero video.
- Skip link, visible focus rings, labelled form fields, `aria-current` on the
  active nav item, decorative media hidden from screen readers.
- No analytics, no trackers, no cookie banner — there is nothing to consent to,
  which is the correct answer for this brand.
- Total page weight is the video plus one image plus ~20 KB of CSS/JS. Fonts are
  the only third-party request; self-host them before launch if you want that
  request gone too.
- A full WCAG 2.2 AA audit has **not** been run. The accessibility page says so.
