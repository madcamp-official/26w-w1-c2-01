export const categories = {
  FOOD: '음식',
  FASHION: '패션',
  LEISURE: '여가·여행',
  SHOPPING: '쇼핑',
  CAREER: '학업·진로',
  RELATIONSHIP: '인간관계',
  ETC: '기타',
} as const

export type Category = keyof typeof categories
