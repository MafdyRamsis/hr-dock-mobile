// Wording for the penalty screens (English and Arabic).
const AR_ORD = ['', 'الأولى', 'الثانية', 'الثالثة', 'الرابعة', 'الخامسة', 'السادسة', 'السابعة', 'الثامنة', 'التاسعة', 'العاشرة']
const enOrd = n => `${n}${n % 100 >= 11 && n % 100 <= 13 ? 'th' : ({ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th')}`

export const ordinalText = (n, ar) => (ar ? `المرة ${AR_ORD[n] || n}` : `${enOrd(n)} time`)
export const daysText = (d, ar) => {
  const n = Number(d)
  if (!ar) return `${n} day${n === 1 ? '' : 's'}`
  if (n === 1) return 'يوم واحد'
  if (n === 2) return 'يومان'
  return Number.isInteger(n) && n >= 3 && n <= 10 ? `${n} أيام` : `${n} يوم`
}

