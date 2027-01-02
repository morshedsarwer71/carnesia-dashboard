import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';

/** The till and its bills, side by side. */
@Component({
  selector: 'app-pos',
  imports: [RouterLink, RouterLinkActive, RouterOutlet, TranslatePipe],
  template: `
    <nav class="tabs" [attr.aria-label]="'menu.pos' | translate">
      @for (tab of tabs; track tab.path) {
        <a [routerLink]="tab.path" routerLinkActive="on" ariaCurrentWhenActive="page">
          {{ tab.name | translate }}
        </a>
      }
    </nav>
    <router-outlet />
  `,
})
export class Pos {
  private readonly auth = inject(AuthService);
  protected readonly tabs = [
    { path: 'sell', name: 'pos.title', permission: 'pos.sell' },
    { path: 'bills', name: 'bill.title', permission: 'pos.orders.view' },
    { path: 'dues', name: 'due.title', permission: 'pos.orders.view' },
    { path: 'warranty', name: 'warranty.title', permission: 'pos.view' },
  ].filter(x => this.auth.can(x.permission));
}
