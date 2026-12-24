/** Yesterday stands apart: just after midnight, last night is still what someone came to read. */
export const DAY_BANDS = [
  { label: 'Today', daysAgo: 0 },
  { label: 'Yesterday', daysAgo: 1 },
  { label: 'This week', daysAgo: 6 },
]
/** As many as one request brings. */
export const ACTIVITY_LIMIT = 100
export const RULE_ACTIVITY_LIMIT = 50
/** Anything else in the URL would only be refused by the API. */
export const RULE_ID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i
