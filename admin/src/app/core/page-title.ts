import { Service, effect, inject, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { Title } from '@angular/platform-browser';
import { RouterStateSnapshot, TitleStrategy } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

/** A route's `title` is a key of the language files. It is the heading and the tab's name. */
@Service()
export class PageTitle extends TitleStrategy {
  private readonly title = inject(Title);
  private readonly translate = inject(TranslateService);
  private readonly languageChange = toSignal(this.translate.onLangChange);

  readonly key = signal('');

  constructor() {
    super();
    effect(() => {
      this.languageChange();
      if (this.key()) this.title.setTitle(this.translate.instant(this.key()));
    });
  }

  override updateTitle(snapshot: RouterStateSnapshot) {
    this.key.set(this.buildTitle(snapshot) ?? '');
  }
}
