/** The same rules as in the API, said before anything is sent. */
export const SHOP_CODE = /^[a-z0-9](?:-?[a-z0-9]){2,29}$/;
/** With or without +88, spaces and hyphens. */
export const PHONE = /^[\s()-]*(?:\+?\s*8\s*8[\s-]*)?0[\s-]*1(?:[\s()-]*\d){9}[\s()-]*$/;
export const NID = /^[\s-]*(?:\d[\s-]*){10}(?:(?:\d[\s-]*){3}|(?:\d[\s-]*){7})?$/;

/** "Rahim's Store" becomes "rahims-store". A Bengali name gives nothing, so the owner types a code. */
export const suggestCode = (shopName: string) =>
  shopName
    .normalize('NFD')
    .toLowerCase()
    .replace(/['’]|\p{M}/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 30)
    .replace(/^-+|-+$/g, '');
