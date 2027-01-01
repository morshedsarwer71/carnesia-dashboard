const SHORTEST = 8;

/** The same rule as in the API, said before anything is sent. A key of the language files, or null. */
export const tooShort = (password: string) =>
  password.length < SHORTEST ? 'staff.password_hint' : null;
