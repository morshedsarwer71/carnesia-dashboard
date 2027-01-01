import { DOCUMENT, Service, computed, effect, inject, signal } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable } from 'rxjs';
import { readJson, writeJson } from './storage';

export const STYLES = ['clean', 'ledger', 'soft'] as const;
export const MODES = ['light', 'dark', 'auto'] as const;
export const LANGUAGES = ['en', 'bn'] as const;

export type Style = (typeof STYLES)[number];
export type Mode = (typeof MODES)[number];
export type Language = (typeof LANGUAGES)[number];

export interface Settings {
  style: Style;
  mode: Mode;
  language: Language;
}

const KEY = 'admin-settings';
const LAST_USER = 'admin-last-user';

/** What each user has chosen for the look of the panel, kept in this browser. */
@Service()
export class SettingsService {
  private readonly root = inject(DOCUMENT).documentElement;
  private readonly translate = inject(TranslateService);

  private username = readJson<string>(LAST_USER) ?? '';
  private readonly options = signal(this.read(this.username, 'en'));

  readonly style = computed(() => this.options().style);
  readonly mode = computed(() => this.options().mode);
  readonly language = computed(() => this.options().language);
  /** The compact style has its menu on top, the others have it at the side. */
  readonly menuOnTop = computed(() => this.style() === 'ledger');

  constructor() {
    effect(() => {
      const { style, mode, language } = this.options();
      this.root.dataset['style'] = style;
      this.root.dataset['mode'] = mode;
      this.root.lang = language;
    });
  }

  /** Loads the texts of the chosen language. */
  loadLanguage(): Observable<unknown> {
    this.translate.setFallbackLang('en');
    return this.translate.use(this.language());
  }

  /** Brings back what this user chose. Someone new starts with the first style. */
  useFor(username: string) {
    this.username = username;
    writeJson(LAST_USER, username);
    this.options.set(this.read(username, this.language()));
    this.translate.use(this.language());
  }

  set(change: Partial<Settings>) {
    this.options.update(now => ({ ...now, ...change }));
    writeJson(this.key(this.username), this.options());
    if (change.language) this.translate.use(change.language);
  }

  private read(username: string, language: Language): Settings {
    const saved = readJson<Partial<Settings>>(this.key(username)) ?? {};
    return {
      style: STYLES.find(x => x === saved.style) ?? 'clean',
      mode: MODES.find(x => x === saved.mode) ?? 'auto',
      language: LANGUAGES.find(x => x === saved.language) ?? language,
    };
  }

  private key(username: string) {
    return `${KEY}:${username.toLowerCase()}`;
  }
}
