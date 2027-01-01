import { Component, input, output } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink, RouterLinkActive } from '@angular/router';
import { MenuItem } from '@core/menu';
import { TranslatePipe } from '@ngx-translate/core';

/** The same links at the side, on top or at the bottom of a phone. Only the style differs. */
@Component({
  selector: 'app-menu',
  imports: [RouterLink, RouterLinkActive, MatIconModule, TranslatePipe],
  template: `
    <nav [attr.aria-label]="'menu.label' | translate" [class]="'menu menu-' + place()">
      @for (item of items(); track item.route) {
        <a
          [routerLink]="item.route"
          routerLinkActive="active"
          ariaCurrentWhenActive="page"
          (click)="chosen.emit()"
        >
          <mat-icon [svgIcon]="item.icon" />
          <span>{{ 'menu.' + item.name | translate }}</span>
        </a>
      }
    </nav>
  `,
})
export class Menu {
  readonly items = input.required<MenuItem[]>();
  readonly place = input.required<'side' | 'top' | 'bottom'>();
  readonly chosen = output();
}
