import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';

@Component({
  selector: 'app-branding',
  imports: [RouterLink],
  template: `
    <a routerLink="/" class="brand">
      <span class="brand-mark" aria-hidden="true">{{ initial() }}</span>
      <span class="brand-name">{{ name() }}</span>
    </a>
  `,
})
export class Branding {
  private readonly auth = inject(AuthService);
  protected readonly name = computed(() => this.auth.user()?.storeName || 'Admin');
  protected readonly initial = computed(() => [...this.name()][0].toUpperCase());
}
