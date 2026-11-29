// Starting categories. Users edit them on the Budgets tab (FT-17).
export const DEFAULT_CATEGORIES = ['Rent', 'Groceries', 'Transport', 'Eating out', 'Bills', 'Study', 'Fun', 'Other']
export const INCOME_CATEGORY = 'Income'
export const FALLBACK_CATEGORY = 'Other' // can't be removed; removed categories move here

const RULES = [
  ['Groceries', /aldi|coles|woolworths|woolies|iga|costco|foodworks|market/i],
  ['Eating out', /cafe|coffee|uber ?eats|menulog|doordash|restaurant|mcdonald|kfc|hungry jack|subway|pizza|lunch|dinner|grill/i],
  ['Transport', /myki|ptv|fuel|petrol|shell|bp|ampol|7-eleven|uber|didi|parking|toll|linkt|citylink/i],
  ['Bills', /telstra|optus|vodafone|amaysim|internet|nbn|electric|energy|agl|origin|gas|water|phone|insurance/i],
  ['Rent', /rent|realestate/i],
  ['Study', /deakin|textbook|course|book|stationery|officeworks/i],
  ['Fun', /netflix|spotify|disney|stan|cinema|movie|hoyts|village|concert|ticketek|game|steam/i],
]

// Only suggests a category that still exists in the user's list.
export function guessCategory(note, names) {
  if (!note) return null
  for (const [cat, re] of RULES) if (re.test(note) && (!names || names.includes(cat))) return cat
  return null
}
