export const categories = {
  DAILY: '일상',
  FOOD: '음식',
  FASHION: '패션',
  LEISURE: '여가/여행',
  CAREER: '학업/진로',
  ETC: '기타',
} as const

export type Category = keyof typeof categories

// The backend rejects these until they are added to its category enum.
export const unsupportedCategories = new Set(['DAILY'])

// The backend may also return values that are not offered here.
export const categoryName = (value?: string) =>
  Object.entries(categories).find(([key]) => key === value)?.[1] ?? '미분류'
