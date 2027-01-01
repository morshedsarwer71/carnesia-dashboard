import { Component, inject, input } from '@angular/core';
import { RedirectFunction, RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';

export interface Tab {
  path: string;
  /** A key of the language files. */
  name: string;
  /** Shown to those who hold one of these. */
  permissions: string[];
  /** Shown to the super admin alone. */
  adminOnly?: true;
}

/** The pages of a module, side by side. The route gives the tabs and their label as its data. */
@Component({
  selector: 'app-tabs',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  template: `
    <nav class="tabs" [attr.aria-label]="label() | translate">
      @for (tab of tabs(); track tab.path) {
        @if (auth.can(...tab.permissions) && (!tab.adminOnly || auth.isAdmin())) {
          <a
            #link
            [routerLink]="tab.path"
            routerLinkActive="on"
            ariaCurrentWhenActive="page"
            (isActiveChange)="$event && link.scrollIntoView({ block: 'nearest', inline: 'center' })"
          >
            {{ tab.name | translate }}
          </a>
        }
      }
    </nav>
    <router-outlet />
  `,
})
export class Tabs {
  protected readonly auth = inject(AuthService);
  readonly tabs = input.required<Tab[]>();
  readonly label = input.required<string>();
}

/** Opens the first tab that the user may see. */
export const toFirstTab =
  (tabs: Tab[]): RedirectFunction =>
  () => {
    const auth = inject(AuthService);
    return tabs.find(x => auth.can(...x.permissions))?.path ?? '/';
  };
