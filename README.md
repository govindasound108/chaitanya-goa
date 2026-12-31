# Chaitanya Academy Goa – Events

A small mobile web app that shows the regular meetings and events of Chaitanya Academy in Goa, in English and Russian. People reach it through a QR code.

**Live page:** https://govindasound108.github.io/chaitanya-goa/

## How the events get on the page

Events live in a Google Sheet ("Chaitanya Academy Goa - Events"). The page reads the sheet as CSV every time it loads, so editing the sheet is enough: no rebuild needed.

To connect the sheet (one time):

1. In the Google Sheet: **File → Share → Publish to web**, choose the **Events** tab and **CSV**, then **Publish**.
2. Copy the link and paste it into `SHEET_CSV_URL` in [`src/data.ts`](src/data.ts) (the line marked `CONFIG`).
3. Commit to `main`. GitHub Actions rebuilds and republishes the page.

Sheet columns: Name EN, Name RU, Description EN, Description RU, Type (Daily / Weekly / One-time), Days, Date (DD/MM/YYYY; the day of a One-time event, or the optional first day of a Daily one, shown as "Every day from ..." until then), Start, End, Place, Maps link, Active (Yes/No), Language (English / Russian = shown only in that version of the page, empty = both).

The Schedule screen shows these by day, by week and by month. Meetings held every day have their own colour; a dot marks days with something more than the daily programme. Weekly meetings repeat with no end date: set Active to No when one stops.

"Ask a question" in a meeting opens Gopinath Das's WhatsApp. If the description contains a contact's phone number, it opens the WhatsApp of that number instead. Write the number with its country code (`+39 347 436 3586`); without it, only Indian and Russian mobiles are recognised.

## Other settings

- Contacts and WhatsApp / Telegram links: `src/i18n.ts`
- Texts in English and Russian: `src/i18n.ts`
- Photo and logo: `src/assets/img/`

## Develop

```bash
npm ci
npm run dev      # local preview
npm run build    # production build in dist/
```

Built with React, Vite and the Astryx design system. Every push to `main` is deployed to GitHub Pages by `.github/workflows/deploy.yml`. Asset paths are relative (`base: './'` in `vite.config.ts`), so the build works under `/chaitanya-goa/` or any other path.

No secrets are stored in this repository; the sheet link is a public, read-only CSV.
