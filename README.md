# chakarin.pics

Documentary, railway, and stage photography portfolio of **Chakarin Limudom** — based in Bangkok.

**Live:** [chakarin.pics](https://chakarin.pics)

---

## Highlights

- **71-Plate Balanced Masonry** — Shortest-column editorial grid (`39L / 32P`) across Personal, TU Photo, and PSC.TU series.
- **Darkroom Loupe Lightbox** — Keyboard-navigable inspection view with frame notes and deep-link URLs (`/?photo=<id>`).
- **Dynamic Edge OG Images** — Real-time `1200×630` social preview cards via `/api/og?photo=<id>`.
- **Live `/now` Page** — Minimalist monochrome bento grid with hourly-revalidated Letterboxd RSS integration.
- **Short Links** — `/ig`, `/cv`, and `/bsky` redirects managed at the edge.

---

## Domain & Security Architecture

| Layer | Implementation |
| --- | --- |
| **Transport & Headers** | HSTS Preload (`max-age=63072000; includeSubDomains; preload`), Content-Security-Policy, `X-Frame-Options`, `X-Content-Type-Options`, `Referrer-Policy` |
| **SSL & DNS** | Vercel DNS with `CAA` (`letsencrypt.org`, `pki.goog`, `sectigo.com`) + `iodef` reporting |
| **Email Security** | SPF, DKIM, DMARC (`p=quarantine; rua=`), MTA-STS (`enforce`), TLS-RPT |
| **Identity & Crypto** | Bluesky `@chakarin.pics` (`_atproto` TXT + `atproto-did`), WebFinger, PGP WKD, Keyoxide DNS proof, IndieWeb `h-card` & `rel="me"` |
| **Policy & Crawlers** | RFC 9116 `/.well-known/security.txt` and AI-scraper `Disallow` rules in `robots.txt` |

---

## Stack & Local Development

- **Framework:** Next.js 16 (App Router) · React 19 · TypeScript
- **Styling:** Tailwind CSS
- **Hosting & Edge:** Vercel

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Copyright

- **Code:** All rights reserved (unlicensed; see `package.json`).
- **Photographs:** © 2026 Chakarin Limudom. All rights reserved.
