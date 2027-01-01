import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { TABS } from './tabs';

/** The pages of the module, side by side. */
@Component({
  selector: 'app-warehouse',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  template: `
    <nav class="tabs" [attr.aria-label]="'menu.warehouse' | translate">
      @for (tab of tabs; track tab.path) {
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
    </nav>
    <router-outlet />
  `,
  styles: `
    .tabs {
      display: flex;
      gap: 4px;
      overflow-x: auto;
      border-bottom: 1px solid var(--line);
    }

    a {
      flex: none;
      padding: 11px 14px;
      font-weight: 600;
      color: var(--mut);
      text-decoration: none;
      border-bottom: 3px solid transparent;
    }

    .on {
      color: var(--ink);
      border-color: var(--pri);
    }
  `,
})
export class Warehouse {
  private readonly auth = inject(AuthService);
  protected readonly tabs = TABS.filter(x => this.auth.can(x.permission));
}
