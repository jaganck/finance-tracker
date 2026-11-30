# Finance Tracker

A free personal finance app for phone and laptop. Track income and spending, see where your money goes, keep on top of bills and savings goals, and import your CommBank statement.

**Live:** https://jaganck.github.io/finance-tracker/

Built with React + Vite, Firebase (free Spark plan) and GitHub Pages. Planned and tracked in Jira (project **FT**).

## Features

- **Transactions:** add spending or income in a few taps, with the category guessed from what you type. Search, filter, edit, and delete with undo.
- **Home:** bank balance, safe to spend (income minus spending, bills still due and money put into goals), monthly totals, upcoming bills and savings goals.
- **Insights:** spending by category (donut or bars), spending pace against last month, and income vs spending for the last 6 months.
- **CommBank import:** upload the NetBank CSV, check a preview with guessed categories, and import. Duplicates are skipped, recurring bills are matched, and the app remembers category fixes per merchant. Also saves your latest bank balance.
- **Recurring bills:** weekly, fortnightly or monthly. Added automatically when due, on any device, without doubling up.
- **Savings goals:** target, optional date, and how much a week you need.
- **Paid back:** money friends send you back comes off your spending instead of counting as income.
- **Plan from lowest pay:** for pay that changes each week.
- **Export:** download everything as CSV.
- **Works offline and installs on your phone:** add to your home screen and it opens full screen. Changes made offline sync later.

## Design

The interface follows Apple's fluid interface principles, using the [`apple-design` skill from emilkowalski/skills](https://github.com/emilkowalski/skills):

- Instant press feedback, and money shown in tabular figures so numbers don't jump
- A bottom sheet on phones that tracks your finger, closes with a flick (momentum projection) and resists softly at the top, using no-bounce springs (Motion)
- Frosted top and bottom bars with content scrolling underneath
- Type tuned to its size: tighter tracking and leading on large figures
- Respects Reduce Motion, Reduce Transparency and Increase Contrast

## Install on your phone

- **iPhone (Safari):** open the live link, tap **Share**, then **Add to Home Screen**
- **Android (Chrome):** open the live link, tap **⋮**, then **Install app** (or **Add to Home screen**)

## Run it on your laptop

1. Install Node.js 20 or newer
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in your Firebase web app settings
4. `npm run dev` and open the link it prints

## Deploy

Pushing to `main` builds and deploys to GitHub Pages automatically (`.github/workflows/deploy.yml`). The Firebase settings come from GitHub repo secrets with the same names as in `.env.example`.

## Data and security

- Everything is stored in your own Firebase project under `users/{your id}`
- `firestore.rules` only lets a signed in user read and write their own data. Paste it into Firebase console, then Firestore, then Rules.
- Bank files are read in the browser. Only the transactions you choose to import are saved.

## Project structure

```
src/
  components/   UI pieces (sheet, charts, bills, goals, import)
  pages/        Home, Transactions, Insights, Settings
  lib/          data and logic (transactions, bills, goals, CommBank parser, insights)
public/         app icons, manifest, offline service worker
```

## Phases (Jira FT)

1. Setup (FT-1)
2. Core transactions (FT-2)
3. Budgets, warnings, safe to spend (FT-3)
4. Charts (FT-4)
5. Recurring bills and goals (FT-5)
6. CommBank CSV import and bank balance (FT-6)
7. Phone install, offline and Apple-style redesign (FT-7)
