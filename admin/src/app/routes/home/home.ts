import { Component, computed, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MenuService } from '@core/menu';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-home',
  imports: [RouterLink, MatIconModule, TranslatePipe],
  template: `
    <p class="hello">{{ 'home.hello' | translate: { name: user()?.name } }}</p>
    <div class="tiles">
      @for (item of modules(); track item.route) {
        <a class="tile" [routerLink]="item.route">
          <mat-icon [svgIcon]="item.icon" />
          <strong>{{ 'menu.' + item.name | translate }}</strong>
          @if (item.soon) {
            <span>{{ 'home.soon' | translate }}</span>
          }
        </a>
      }
    </div>
  `,
})
export class Home {
  private readonly menu = inject(MenuService);
  protected readonly user = inject(AuthService).user;
  protected readonly modules = computed(() => this.menu.items().filter(x => x.route !== '/home'));
}
