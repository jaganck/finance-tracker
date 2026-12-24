# Finance Tracker

A free personal finance app for phone and laptop. Track income and spending, see where your money goes, keep on top of bills and savings goals, and import statements from any major Australian bank.

**Live:** https://jaganck.github.io/finance-tracker/

Built with React + Vite, Firebase (free Spark plan) and GitHub Pages. Planned and tracked in Jira (project **FT**).

## Features

- **Transactions:** add spending or income on a number keypad, with the category guessed from what you type. Set it to repeat and it becomes a recurring bill. Search, filter, edit, and delete with undo.
- **Home:** bank balance with its trend through the month, safe to spend (income minus spending, bills still due and money put into goals), monthly totals, upcoming bills and savings goals.
- **Insights:** spending by category (donut or bars), spending pace against last month, and income vs spending for the last 6 months.
- **Bank import:** CommBank, ANZ, Westpac, NAB, ING, Macquarie, St.George (and BankSA, Bank of Melbourne), Bankwest, Suncorp, BOQ, Bendigo and Up. CSV, QIF or OFX/QFX. Check a preview with guessed categories, then import. Duplicates are skipped, recurring bills are matched, and the app remembers category fixes per merchant. Saves your latest bank balance when the file has one. If a file's columns can't be worked out, you pick them once and that layout is remembered.
- **Recurring bills:** weekly, fortnightly or monthly. Added automatically when due, on any device, without doubling up.
- **Savings goals:** target, optional date, and how much a week you need.
- **Paid back:** money friends send you back comes off your spending instead of counting as income.
- **Plan from lowest pay:** for pay that changes each week.
- **Export:** download everything as CSV.
- **Works offline and installs on your phone:** add to your home screen and it opens full screen. Changes made offline sync later.

## Design

Look "C" from the FT-37 design canvas: warm paper background with white cards and a dark Safe to spend tile in light mode, and a near-black background with a lime tile when the phone is in dark mode. Inter for text, Space Grotesk for money (both bundled, no Google Fonts calls). Floating tab bar with a round add button in the middle.

The interface follows Apple's fluid interface principles, using the [`apple-design` skill from emilkowalski/skills](https://github.com/emilkowalski/skills):

- Instant press feedback, and money shown in tabular figures so numbers don't jump
- A bottom sheet on phones that tracks your finger, closes with a flick (momentum projection) and resists softly at the top, using no-bounce springs (Motion)
- A frosted floating tab bar with content scrolling underneath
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

## Tests

- `npm test`: unit tests (Vitest) for the bank parsers, categories, bills, goals, budget and charts. The bank samples in `tests/fixtures` are made up, in each bank's export layout.
- `npm run test:e2e`: screen tests (Playwright) at phone and laptop sizes, against the Firebase emulator, so your real data is never touched. Needs Java. The first run downloads the emulator.

Both run on every pull request (`.github/workflows/test.yml`). The unit tests also run before every deploy.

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
  pages/        Home, Activity, Insights, Settings
  lib/          data and logic (transactions, bills, goals, bank parsers, insights)
tests/
  unit/         Vitest
  e2e/          Playwright
  fixtures/     made up statements for each bank
public/         app icons, manifest, offline service worker
```

## Phases (Jira FT)

1. Setup (FT-1)
2. Core transactions (FT-2)
3. Budgets, warnings, safe to spend (FT-3)
4. Charts (FT-4)
5. Recurring bills and goals (FT-5)
6. Bank import (CommBank first, then all major banks in FT-38) and bank balance (FT-6)
7. Phone install, offline, redesign (FT-37) and automated tests (FT-34)
