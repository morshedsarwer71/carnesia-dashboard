/** "০১৭১২-৩৪৫৬৭৮" and "+880 1712 345678" become 01712345678. Anything else is no mobile number: null. */
export function mobile(text: string): string | null {
  const digits = latin(text).replace(/\D/g, '').replace(/^880/, '0');
  return /^01[3-9]\d{8}$/.test(digits) ? digits : null;
}

export const latin = (text: string) =>
  text.replace(/[০-৯]/g, x => String(x.charCodeAt(0) - '০'.charCodeAt(0)));

/** An amount as people write it: "১,৫০০" is 1500. Null when it is no whole number of 0 or more. */
export function taka(text: string): number | null {
  const plain = latin(text).replace(/[,\s৳]/g, '');
  return /^\d{1,6}$/.test(plain) ? Number(plain) : null;
}
