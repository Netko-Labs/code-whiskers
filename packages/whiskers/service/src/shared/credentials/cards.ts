import { HIDDEN } from './constants'

/** How people and forms space it; `+` and `%20` are what a space becomes in an address. */
const GAP = '(?:[ +-]|%20)?'
const LONG = String.raw`(?:4\d|5[1-5]|2[2-7]|35|6[045])\d{2}(?:${GAP}\d{4}){3}`
const AMEX = String.raw`3[47]\d{2}${GAP}\d{6}${GAP}\d{5}`
const CARD = new RegExp(String.raw`(?<![\w.-])(?:${LONG}|${AMEX})(?![\w-])`, 'g')

/** The check digit every card carries. Of other numbers this long, one in ten has it by chance. */
function hasCheckDigit(shown: string): boolean {
  const digits = shown.replaceAll('%20', '').replace(/\D/g, '')
  const sum = [...digits].reverse().reduce((total, digit, place) => {
    const weighed = Number(digit) * (place % 2 === 0 ? 1 : 2)
    return total + (weighed > 9 ? weighed - 9 : weighed)
  }, 0)
  return sum % 10 === 0
}

/** Card numbers by their shape: under a name nobody thought of, or in the middle of a sentence. */
export const withoutCards = (text: string) =>
  text.replace(CARD, (shown) => (hasCheckDigit(shown) ? HIDDEN : shown))
