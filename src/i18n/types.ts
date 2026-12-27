export type Lang = 'ar' | 'en'
export type Dir = 'rtl' | 'ltr'

export type DeepDictionary<T> = {
  [K in keyof T]: T[K] extends (...args: infer A) => string
    ? (...args: A) => string
    : T[K] extends object
      ? DeepDictionary<T[K]>
      : string
}
