/** A number with its noun, such as "1 entity" or "2 entities". */
export const counted = (number: number, one: string, many: string) =>
  `${number} ${number === 1 ? one : many}`
