/** make any null or undefined field nullish */
type Nullish<T> = {
  [K in keyof T]: undefined extends T[K]
    ? T[K] | null | undefined
    : null extends T[K]
      ? T[K] | null | undefined
      : T[K];
};
