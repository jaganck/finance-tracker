// Starting categories. Users edit them in Settings (FT-17).
export const DEFAULT_CATEGORIES = ['Rent', 'Groceries', 'Transport', 'Eating out', 'Bills', 'Shopping', 'Health', 'Gym', 'Study', 'Fun', 'Other']
export const ADDED_IN_V2 = ['Shopping', 'Health', 'Gym'] // added to existing users once

// Money coming in. "Paid back" is friends paying you back or refunds:
// it takes money off your total spent instead of counting as income.
export const INCOME_CATEGORY = 'Income'
export const FAMILY_CATEGORY = 'Family'
export const PAID_BACK = 'Paid back'
export const INCOME_CATEGORIES = [INCOME_CATEGORY, FAMILY_CATEGORY, PAID_BACK]
export const FALLBACK_CATEGORY = 'Other' // can't be removed; removed categories move here

// Order matters: first match wins (e.g. Uber Eats before Uber).
const RULES = [
  ['Eating out', /lunch|dinner|breakfast|\bfood\b|rice ?bowl|paneer|shawarma|chiken|chapati|hey tea|choc|uber ?eats|doordash|menulog|youfoodz|mcdonald|hungry jack|kfc|subway|guzman|mad mex|el jannah|domino|pizza|biryani|biriyani|kebab|chickyboi|chicken|baladi|saravana|chai n dosa|dosa|curry|india|angithi|peshawri|everest eats|karomi|lokma|pancake|donut|gelato|koko black|lindt|chocolate|dessert|boost juice|heytea|starbucks|coffee|cafe|bakery|bonbons|croissant|tiramisu|ice cream|yogi|noodle|dumpling|china bar|ramen|sushi|grill|bar\b|restaurant|canteen|eats|rolls|schnitzel|juice|yo-bar|bing chillin|apam|pop101|ripe & cured|kitra|sharfi|create catering|bhojan|red chutney|maaplas|pepper lunch|lune|brunetti|homm|nimbo|joint cafe|little sparrow|lukumama|yomg|kori|europa cake|musdi|abrakebabra|duncan|take don|gopi|giri|sri ganapathi|uday|butterfry|rozzi|maibee|delish|glenny/i],
  ['Groceries', /convenience store|ezymart|aldi|coles|woolworths|woolies|\biga\b|costco|foodworks|quality groceries|colonial fresh|mvj|universal poultry|seafood|supermarket|asian grocery|grocer|fresh|harvest season|foodle|market\b/i],
  ['Transport', /\bcab\b|driving|linkt|citylink|eastlink|myki|ptv|\buber\b|didi|a2b|taxi|commercial passenger|rideshare|superior rental|kahloon|\bbp\b|shell|ampol|caltex|metro petroleum|7-eleven|petrol|fuel|parking|circumtec|wilson|care park|vicroads|car wash|mechanical|airport/i],
  ['Bills', /\bfee\b|excess interest|laundromat|iinet|optus|telstra|vodafone|amaysim|belong|aussie broadband|nbn|internet|wifi|\bnet\b|electric|energy|\bagl\b|origin|gas\b|water|utilit|bills?\b|insurance|google|claude\.ai|apple\.com|icloud/i],
  ['Rent', /\brent\b|realestate|bond/i],
  ['Shopping', /barber|shoe repair|florist|gift|kmart|target|big w|jb hi-fi|officeworks|myer|david jones|mecca|sephora|h&m|factorie|cotton on|supre|shein|amazon|ebay|bunnings|ikea|rebel|sunglass hut|new balance|nike|adidas|reebok|lovisa|tk maxx|bras n things|bath & body|kaisercraft|lo costa|connor|hairhouse|beautylink|saree|cash converters|timeless ties|lgelectroni|ray ban|w cosmetics|westfield|flaus|misty and molly|maita/i],
  ['Health', /chemist|pharmacy|medical|urology|hospital|bupa|dental|doctor|physio|optometrist|guardian/i],
  ['Gym', /max power|fitness|gym|aquatic|badminton|recreation centre/i],
  ['Fun', /hoyts|village cinema|cinema|movie|rod laver|olympic park|spotify|netflix|disney|stan\b|binge|steam|playstation|ps5|sovereign hill|phillip island|nature park|lotter|bowling|concert|ticketek|bottle-o|dan murphy|liquor|alc|daaru|tobacco|cignall/i],
  ['Study', /deakin|textbook|course|stationery|udemy|coursera/i],
]

const MIN_NOTE = 3

// Guess a spending category from a note or merchant name, only from the user's list.
export function guessCategory(text, names) {
  if (!text) return null
  for (const [cat, re] of RULES) if (re.test(text) && (!names || names.includes(cat))) return cat
  return null
}

export const isIncomeCategory = (c) => INCOME_CATEGORIES.includes(c)
export { MIN_NOTE }
