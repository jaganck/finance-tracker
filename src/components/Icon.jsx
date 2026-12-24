// Stroke icons used across the app (FT-37). 24px grid, currentColor.
const P = {
  home: <path d="M3 11l9-7 9 7v9a1 1 0 01-1 1h-5v-6h-6v6H4a1 1 0 01-1-1z" />,
  list: <path d="M4 6h16M4 12h16M4 18h10" />,
  chart: <path d="M5 20V10M12 20V4M19 20v-7" />,
  settings: <><circle cx="12" cy="12" r="3" /><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  left: <path d="M15 18l-6-6 6-6" />,
  right: <path d="M9 18l6-6-6-6" />,
  search: <><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></>,
  back: <><path d="M21 5H9l-6 7 6 7h12z" /><path d="M16 10l-4 4M12 10l4 4" /></>,
  calendar: <><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></>,
  repeat: <><path d="M17 2l4 4-4 4" /><path d="M3 11V9a3 3 0 013-3h15M7 22l-4-4 4-4" /><path d="M21 13v2a3 3 0 01-3 3H3" /></>,
  upload: <><path d="M12 16V4M7 9l5-5 5 5" /><path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></>,
  download: <><path d="M12 4v12M7 11l5 5 5-5" /><path d="M4 16v3a2 2 0 002 2h12a2 2 0 002-2v-3" /></>,
  bank: <><path d="M3 10l9-6 9 6" /><path d="M5 10v8M9 10v8M15 10v8M19 10v8M3 20h18" /></>,
  wallet: <><rect x="3" y="6" width="18" height="14" rx="3" /><path d="M16 13h2M3 10h18" /></>,
  tag: <><path d="M20 12l-8 8-9-9V3h8z" /><circle cx="7.5" cy="7.5" r="1.5" /></>,
  sparkle: <path d="M12 3l1.8 5.2L19 10l-5.2 1.8L12 17l-1.8-5.2L5 10l5.2-1.8z" />,
  out: <path d="M4 12h12M12 6l6 6-6 6M20 4v16" />,
  chev: <path d="M9 6l6 6-6 6" />,
  // categories
  Rent: <><path d="M3 11l9-7 9 7" /><path d="M5 10v10h14V10" /><path d="M10 20v-5h4v5" /></>,
  Groceries: <><path d="M6 6h15l-1.5 9h-12z" /><circle cx="9" cy="20" r="1" /><circle cx="18" cy="20" r="1" /><path d="M6 6L5 3H2" /></>,
  Transport: <><path d="M5 16V10l2-5h10l2 5v6" /><path d="M3 16h18v3H3zM7 19v2M17 19v2" /><circle cx="7.5" cy="13" r="1" /><circle cx="16.5" cy="13" r="1" /></>,
  'Eating out': <><path d="M7 3v8a2 2 0 002 2v8M11 3v8M7 7h4" /><path d="M17 3c-2 2-2 6 0 8v10" /></>,
  Bills: <path d="M13 3L5 14h6l-1 7 8-11h-6z" />,
  Shopping: <><path d="M6 8h12l-1 12H7z" /><path d="M9 8a3 3 0 016 0" /></>,
  Health: <path d="M12 20s-7-4.5-7-10a4 4 0 017-2.6A4 4 0 0119 10c0 5.5-7 10-7 10z" />,
  Gym: <path d="M4 9v6M7 7v10M17 7v10M20 9v6M7 12h10" />,
  Study: <><path d="M3 7l9-4 9 4-9 4z" /><path d="M7 9v5c0 1.5 2.2 3 5 3s5-1.5 5-3V9" /></>,
  Fun: <><path d="M4 7h16v3a2 2 0 000 4v3H4v-3a2 2 0 000-4z" /><path d="M14 7v10" /></>,
  Other: <><circle cx="6" cy="12" r="1.3" /><circle cx="12" cy="12" r="1.3" /><circle cx="18" cy="12" r="1.3" /></>,
  Income: <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6" />,
  Family: <><circle cx="8" cy="7" r="3" /><circle cx="17" cy="9" r="2.5" /><path d="M2 20a6 6 0 0112 0M13 20a4.5 4.5 0 019 0" /></>,
  'Paid back': <><path d="M4 12a8 8 0 1014-5.3" /><path d="M18 3v4h-4" /></>,
  save: <><path d="M5 11a7 7 0 0113-3h2v4h-2a7 7 0 01-3 5v3h-3v-2h-3v2H6v-4a7 7 0 01-1-5z" /><circle cx="15" cy="10" r=".8" /></>,
}

export default function Icon({ name, size = 20, stroke = 2, label }) {
  const body = P[name] || P.Other
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={stroke}
      strokeLinecap="round" strokeLinejoin="round" aria-hidden={label ? undefined : 'true'} role={label ? 'img' : undefined} aria-label={label}>
      {body}
    </svg>
  )
}

export const hasIcon = (name) => Boolean(P[name])
