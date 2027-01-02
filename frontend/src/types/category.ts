export const categories = {
  // The backend has no DAILY value; its default ETC is shown as 일상.
  ETC: '일상',
  FOOD: '음식',
  FASHION: '패션',
  LEISURE: '여가/여행',
  CAREER: '학업/진로',
} as const

export type Category = keyof typeof categories

// The backend may also return values that are not offered here.
export const categoryName = (value?: string) =>
  Object.entries(categories).find(([key]) => key === value)?.[1] ?? '미분류'
