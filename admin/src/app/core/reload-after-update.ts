import { NavigationError } from '@angular/router';

const KEY = 'admin-reloaded';

/**
 * A new release removes the files of the one before, so a page that was open during the release
 * cannot load further modules. Loading the address anew fetches the new release, once.
 */
export function reloadAfterUpdate({ error, url }: NavigationError) {
  console.error(`The page ${url} did not open`, error);
  const missingFile = /dynamically imported module|module script|ChunkLoadError/i;
  if (!(error instanceof Error) || !missingFile.test(`${error.name} ${error.message}`)) return;
  const last = Number(sessionStorage.getItem(KEY));
  if (Date.now() - last < 60_000) return;
  sessionStorage.setItem(KEY, String(Date.now()));
  location.assign(url);
}
