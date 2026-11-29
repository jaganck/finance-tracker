# Finance Tracker

Personal budget and spending tracker for phone and laptop. Built with React + Vite, Firebase (free Spark plan) and GitHub Pages. Tracked in Jira project **FT**.

## Run it on your laptop

1. Install Node.js 20 or newer
2. `npm install`
3. Copy `.env.example` to `.env.local` and fill in your Firebase web app settings
4. `npm run dev` and open the link it prints

## Deploy

Pushing to `main` builds and deploys to GitHub Pages automatically (`.github/workflows/deploy.yml`). The Firebase settings come from GitHub repo secrets with the same names as in `.env.example`.

## Security

`firestore.rules` only lets a signed in user read and write data under `users/{their uid}`. Paste it into Firebase console > Firestore > Rules.

## Phases

1. Setup (FT-1)
2. Core transactions (FT-2)
3. Budgets and warnings (FT-3)
4. Charts (FT-4)
5. Recurring bills and goals (FT-5)
6. CommBank CSV import (FT-6)
7. Phone install and testing (FT-7)
