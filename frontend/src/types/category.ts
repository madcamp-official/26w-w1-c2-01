export const categories = {
  DAILY: '일상',
  FOOD: '음식',
  FASHION: '패션',
  LEISURE: '여가/여행',
  CAREER: '학업/진로',
} as const

export type Category = keyof typeof categories
