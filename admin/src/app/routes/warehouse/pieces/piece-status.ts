/** The steps in the life of a piece that have a name here. The API can add others. */
const NAMED = [6, 11, 16, 17, 18, 19, 22, 23, 25, 27, 28, 31, 33];

/** What a list can be narrowed to. 0: the label is made, but it never lay on a shelf. */
export const STATUSES = [0, 18, 27, 28, 23, 25, 16, 11, 6, 19, 22, 31, 33];

/** The key of its name in the language files. */
export const nameOfStatus = (status: number | null) =>
  status ? `piece.status_${NAMED.includes(status) ? status : 'other'}` : 'piece.status_none';
