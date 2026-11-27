# Peaky Blinders: Claim your pass

The TV version of the membership-pass landing page, built with Vite and plain JavaScript.

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # static site in dist/
```

## Pages

| Page | What it does |
| --- | --- |
| `index.html`, `tv.html` | Fixed CRT screen with film grain. How it works scrolls out after the intro, a pinned route takes you through the levels, and then partners scroll in. The menu, CTA and footer stay in place. |
| `sign-in.html` | Sign-in for the TV version, on the same screen: the four sign-in options, then the email form (`#email`). Nothing is sent; actions show a prototype note |

The earlier designs are in the [archive branch](https://github.com/Sokonlnl/peaky-blinders-prototypes/tree/archive/other-prototypes).

## Layout

```
*.html              TV landing page and sign-in prototype
partials/           shared markup: header, stage, pass, How it works, levels, partners,
                    footer, star toggle
src/pages/          entries for the two pages
src/app.js          mountPage(): wires the features together from those options
src/features/       backdrop (smoke reveal), pass (tilt), wordmark, how-it-works,
                    intros (loading and scroll), tv, film-grain (animated grain on the
                    TV screen), ground-mist, chrome (header, stars)
src/lib/            math, noise and DOM helpers
src/styles/         base, stage, pass, how, intro, sections, tv and auth
src/styles/pages/   one stylesheet per page that @imports the others in cascade order;
                    each page imports only this file so the built CSS keeps that order
src/assets/         logo, title lettering, photos, brand display fonts
```

Partials are pulled in at build time by a small plugin in `vite.config.js`:
`<!-- @include partials/stage.html pass=ticket -->`, and inside a partial
`<!-- @if pass=ticket --> … <!-- @endif -->` (or `@if pass!=ticket`).

Desktop sizes are written in artboard pixels from the 1641px Figma frame:
`calc(220 * var(--px))` is 220px on the artboard, scaled to the container.
Inside the pass, `cqw` is 1% of the card's width.

## Notes

- DaVinci, Alycidon Condensed and Roman Wood Type are the brand's display faces, copied from the earlier prototype. Check the licences before shipping publicly. Geist and Manrope come from @fontsource.
- Levels and Venues scroll to their sections. Sign in and Claim your pass open `sign-in.html`.
- Placeholder content to confirm with the client: the XP needed for each level and what each level unlocks (levels 2 to 6 borrow the rewards from How it works), the partner venues, the rights holder's name in the footer and the Terms, Privacy, Cookies and Contact links.
- Example cinema logos from Wikimedia Commons: [Curzon](https://commons.wikimedia.org/wiki/File:Curzon_logo.svg), [Alamo Drafthouse](https://commons.wikimedia.org/wiki/File:Alamo_Drafthouse_Cinema_logo.svg), [Cineworld Group](https://commons.wikimedia.org/wiki/File:CineworldGroupLogo.svg), [Cinemark](https://commons.wikimedia.org/wiki/File:Cinemark_Logo.svg), [AMC Theatres](https://commons.wikimedia.org/wiki/File:AMC_Theatres_logo.svg) and [Cineplex](https://commons.wikimedia.org/wiki/File:Cineplex-Logo.svg).
- Everything respects `prefers-reduced-motion`: the smoke stops drifting and the scroll sequences snap between states.
