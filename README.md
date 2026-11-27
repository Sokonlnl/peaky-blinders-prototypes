# Peaky Blinders: Claim your pass

Six prototypes of the membership-pass landing page, built with Vite and plain JavaScript.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

## Versions

| Page | What it does |
| --- | --- |
| `index.html` | Catalogue linking to all six |
| `tv.html` | CRT screen with film grain. Scroll: title, then pass, then three How it works cards (one at a time on mobile); then the screen scrolls away into the six levels, official partners and the footer |
| `cursor.html` | The pointer uncovers a photo and the lettering through smoke |
| `loading.html` | Title and progress line while assets load, then the page eases in |
| `scroll.html` | Title dims and the pass rises in as you scroll |
| `hero.html` | Core version: 3D gold pass, poster headline, scrolling How it works |
| `ticket.html` | Same as hero, with a die-cut gold ticket |
| `sign-in.html` | Sign-in for the TV version, on the same screen: the four sign-in options, then the email form (`#email`). Nothing is sent; actions show a prototype note |
| `emphasis.html` | Hero with a switch for how much weight the pass gets: Focal (original), Balanced (headline leads, smaller pass beside it) or Payoff (no pass until "Claim your pass" hands it over). `?card=focal\|balanced\|payoff` opens a mode directly |

## Layout

```
*.html              one file per version, mostly includes
partials/           shared markup: header, stage, pass, How it works, levels, partners,
                    footer, star toggle
src/pages/          one entry per version: which styles to load, which options to pass
src/app.js          mountPage(): wires the features together from those options
src/features/       backdrop (smoke reveal), pass (tilt), wordmark, how-it-works,
                    intros (loading and scroll), tv, film-grain (animated grain on the
                    TV screen), ground-mist, chrome (header, stars)
src/lib/            math, noise and DOM helpers
src/styles/         base, stage, pass, ticket, how, intro, loading, sections, tv, auth, catalogue
src/styles/pages/   one stylesheet per version that @imports the others in cascade order;
                    each page imports only this file so the built CSS keeps that order
src/assets/         logo, title lettering, photos, brand display fonts
```

Partials are pulled in at build time by a small plugin in `vite.config.js`:
`<!-- @include partials/stage.html pass=ticket -->`, and inside a partial
`<!-- @if pass=ticket --> … <!-- @endif -->` (or `@if pass!=ticket`).

To add the landing sections to another version, include `partials/levels.html`,
`partials/partners.html` and `partials/footer.html`, add `links=site` to its header and
stage includes so Levels, Venues, Sign in and Claim your pass stay on the site, and import `sections.css` in its page stylesheet.

Desktop sizes are written in artboard pixels from the 1641px Figma frame:
`calc(220 * var(--px))` is 220px on the artboard, scaled to the container.
Inside the pass, `cqw` is 1% of the card's width.

## Notes

- DaVinci, Alycidon Condensed and Roman Wood Type are the brand's display faces, copied from the earlier prototype. Check the licences before shipping publicly. Geist and Manrope come from @fontsource.
- Header and button links still point at frames in the Game Square Figma file (on the TV version they stay on the site: Levels and Venues scroll to their sections, Sign in and Claim your pass open `sign-in.html`).
- Placeholder content to confirm with the client: the XP needed for each level and what each level unlocks (levels 2 to 6 borrow the rewards from How it works), the four partner logos, the rights holder's name in the footer and the Terms, Privacy, Cookies and Contact links.
- Everything respects `prefers-reduced-motion`: the smoke stops drifting and the scroll sequences snap between states.
