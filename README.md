# EventDraw

**A self-hosted lucky draw for celebrations, communities, and teams.**

EventDraw lets organizers create an event, manage participant tickets, and run a live draw on an audience screen. Change the event name, colors, logo, and background to suit your own festival or occasion.

Built by [SiddharthaSree](https://github.com/SiddharthaSree). Licensed under the [MIT License](LICENSE).

[![Portal checks](https://github.com/SiddharthaSree/EventDraw/actions/workflows/ci.yml/badge.svg?branch=main)](https://github.com/SiddharthaSree/EventDraw/actions/workflows/ci.yml)
[![MIT License](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)

[Use this repository as a template](https://github.com/SiddharthaSree/EventDraw/generate) · [Download the latest release](https://github.com/SiddharthaSree/EventDraw/releases/latest)

## Preview

Screenshots below use fictional sample participants and a locally run demo.

![EventDraw home screen with an example celebration theme, event branding, and prize overview](docs/images/eventdraw-home.png)

![Audience-facing live draw screen showing a revealed sample winner](docs/images/eventdraw-live-draw.png)

## Why I built this

I originally built the application for a team celebration: we needed an engaging live draw, a way to verify participation, and a clear record of winners. After the event, I wanted to turn the idea into a reusable tool instead of leaving it tied to one festival or organization. EventDraw separates the draw experience from the original event, so other organizers can adapt it for their own celebrations.

This repository starts with an empty event. It does not contain the original participants, results, company logo, or event videos.

## What it does

- **Make it yours:** set an event title, IANA display time zone, theme color, and optional logo and background image. Images are stored per event and shown on the public site; PNG, JPEG, and WebP files up to 2 MB are accepted.
- **Manage participation:** register people, approve entries, create optional activities, and allocate base and bonus tickets.
- **Plan the draw:** run manual batches or configure rounds, prizes, and winners per roll. A round plan locks when the event goes live.
- **Present the moment:** use the live audience page and fullscreen presentation, with timed winner reveals, optional browser audio, and reduced-motion support.
- **Keep a record:** see winner history, export a CSV, and review administrator audit entries. Each winner is excluded from subsequent selections within the event.
- **Run separate events:** people, tickets, activities, rounds, branding, and winners are separated by event.

The draw uses cryptographically random selection weighted by eligible tickets. Each eligible participant can win at most one prize per event. More tickets increase a participant's chance of selection; they do not guarantee a prize.

## Important privacy and security limitations

**Participant sign-in only asks for an approved email address; it does not verify ownership.** Anyone who knows that address can open that participant's dashboard and see their name, email, activities, tickets, and winning status. Registration and activity verification require an organizer's approval, but this is not authentication.

Use the current participant workflow only in a trusted, low-risk environment and with participants' informed consent. Do not use it for sensitive information, high-value prizes, or public-facing registration without first adding real participant authentication. Winner names, event information, and uploaded images are public to anyone who can access the portal. The administrator dashboard contains personal data and is protected separately by the configured credentials.

Review applicable privacy and lottery rules, obtain permission for uploaded artwork, use HTTPS for network deployments, and arrange appropriate backup and retention policies. Never commit credentials or personal data. This software is provided without a warranty.

## Try it locally

Requirements: [Node.js 24 LTS](https://nodejs.org/) and npm.

```powershell
git clone https://github.com/SiddharthaSree/EventDraw.git
cd EventDraw
npm ci
npm run demo
```

Open `http://127.0.0.1:3000`. The terminal prints the temporary administrator credentials; select **Admin access** in the footer to sign in.

The demo binds only to localhost and uses embedded PostgreSQL in `.demo-data`. Its event data persists between runs. Sessions and the generated admin password change on restart. The demo is for local evaluation, not a public deployment. It does not read or overwrite `.env`.

## Set up an event

1. Sign in through **Admin access** and open **Settings**.
2. Set the title, color, time zone, bonus-ticket cap, prize count, and registration deadline. The deadline field is entered in **UTC**; displayed event times use the chosen IANA time zone, such as `Asia/Kolkata` or `America/New_York`.
3. Upload a logo and/or background. Both are optional; the background is darkened to keep the overlay readable. Remove or replace images from the same settings page.
4. Add any activities under **Activities**, and approve or add participants under **People & tickets**.
5. Optionally save a round plan in **Settings**, then set the event to **Live**.
6. Open **Live draw**. A signed-in coordinator can run the draw; other viewers can watch. Use **Presentation mode** for a projector and export winners from the administrator draw page.

New events begin with no participants or activities. Each registered person receives a base ticket; only approved participants enter the draw. Activities and manual bonuses are subject to the configured per-person bonus cap. Once ended, an event is read-only.

## Run with PostgreSQL

For a persistent installation, create an empty PostgreSQL database and copy `.env.example` to `.env`. Set:

- `DATABASE_URL`: the connection string for that database.
- `SESSION_SECRET`: a unique random secret of at least 32 characters.
- `ADMIN_EMAIL` and `ADMIN_PASSWORD`: administrator credentials; the password must have at least 12 characters.
- `ACKNOWLEDGE_EMAIL_ONLY_ACCESS=true`: confirms that you understand and accept the participant sign-in limitation described above. The server refuses to start without this acknowledgement.
- `PORT`: the listening port, if different from 3000.
- `NODE_ENV=production` when served behind a properly configured HTTPS reverse proxy. Production session cookies require HTTPS.

Then run:

```powershell
npm ci
npm start
```

The server listens on all interfaces. Restrict network access appropriately. Startup creates the schema and one empty event if the database has no events; use a **new database**, not your existing event database. Back up the database, including uploaded images and session data, before upgrades. Do not expose `.env` or database credentials.

### Docker Compose (local)

With Docker and the Compose plugin installed, create a `.env` file containing the following values. Generate unique secrets; use a long hexadecimal database password so it is safe in the connection URL.

```dotenv
POSTGRES_PASSWORD=replace-with-a-long-random-hex-string
SESSION_SECRET=replace-with-at-least-32-random-characters
ADMIN_EMAIL=admin@example.com
ADMIN_PASSWORD=replace-with-a-unique-password-at-least-12-characters
ACKNOWLEDGE_EMAIL_ONLY_ACCESS=true
```

```powershell
docker compose up --build
```

Open `http://127.0.0.1:3000`. The Compose example binds to localhost and uses development-mode cookies for HTTP; it is **not configured for public deployment**. Data persists in the `eventdraw-data` Docker volume. Stopping containers does not remove that volume. Back it up before changing or removing it.

## Development

The app uses Node.js, Express, plain browser JavaScript, and PostgreSQL. There is no frontend build step.

```powershell
npm run lint
npm test
```

Browser tests use Playwright Chromium; install it if needed with `npx playwright install chromium` (Linux CI also needs its OS dependencies). The test suite uses isolated embedded PostgreSQL, not your configured database.

## Current boundaries

- There is no verified participant login or email delivery.
- Image uploads are limited to logo and background; video uploads and theme-pack import/export are not implemented.
- Dates in the registration deadline editor are UTC; the display time zone does not change how that input is interpreted.
- Tickets use unique random six-digit numbers with a `DRAW-` display prefix. The namespace supports 900,000 lifetime tickets per database.
- The project is a self-hosted application, not an npm library or hosted service.

## License

[MIT](LICENSE). Only upload and distribute artwork you are authorized to use.
