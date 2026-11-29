// Starting categories. Phase 3 (FT-17) makes these editable.
export const SPEND_CATEGORIES = ['Rent', 'Groceries', 'Transport', 'Eating out', 'Bills', 'Study', 'Fun', 'Other']
export const INCOME_CATEGORY = 'Income'

const RULES = [
  ['Groceries', /aldi|coles|woolworths|woolies|iga|costco|foodworks|market/i],
  ['Eating out', /cafe|coffee|uber ?eats|menulog|doordash|restaurant|mcdonald|kfc|hungry jack|subway|pizza|lunch|dinner|grill/i],
  ['Transport', /myki|ptv|fuel|petrol|shell|bp|ampol|7-eleven|uber|didi|parking|toll|linkt|citylink/i],
  ['Bills', /telstra|optus|vodafone|amaysim|internet|nbn|electric|energy|agl|origin|gas|water|phone|insurance/i],
  ['Rent', /rent|realestate/i],
  ['Study', /deakin|textbook|course|book|stationery|officeworks/i],
  ['Fun', /netflix|spotify|disney|stan|cinema|movie|hoyts|village|concert|ticketek|game|steam/i],
]

export function guessCategory(note) {
  if (!note) return null
  for (const [cat, re] of RULES) if (re.test(note)) return cat
  return null
}
