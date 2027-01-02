// Same values as DecisionCategory in backend/prisma/schema.prisma.
export const categories = {
  FOOD: '음식',
  FASHION: '패션',
  LEISURE: '여가/여행',
  SHOPPING: '쇼핑',
  CAREER: '학업/진로',
  RELATIONSHIP: '인간관계',
  ETC: '기타',
} as const

export type Category = keyof typeof categories

// The backend may also return values that are not offered here.
export const categoryName = (value?: string) =>
  Object.entries(categories).find(([key]) => key === value)?.[1] ?? '미분류'
