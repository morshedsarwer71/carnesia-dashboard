import { Component, computed, inject, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MyStoresService } from '@core/my-stores';
import { PageTitle } from '@core/page-title';
import { STYLES, SettingsService } from '@core/settings.service';
import { TranslatePipe } from '@ngx-translate/core';

@Component({
  selector: 'app-header',
  imports: [RouterLink, MatButtonModule, MatIconModule, MatMenuModule, TranslatePipe],
  templateUrl: './header.html',
})
export class Header {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  protected readonly settings = inject(SettingsService);
  protected readonly title = inject(PageTitle).key;
  protected readonly user = this.auth.user;
  protected readonly isAdmin = this.auth.isAdmin;
  protected readonly isMaster = this.auth.isMaster;
  protected readonly stores = inject(MyStoresService);
  protected readonly styles = STYLES;
  protected readonly dark = computed(() => {
    const mode = this.settings.mode();
    return (
      mode === 'dark' || (mode === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches)
    );
  });

  readonly openMenu = output();

  protected async changeStore(id: number) {
    if (id === this.stores.current()?.id) return;
    try {
      await this.stores.switchTo(id);
    } catch {
      // The interceptor has shown and logged the error.
    }
  }

  protected toggleDark() {
    this.settings.set({ mode: this.dark() ? 'light' : 'dark' });
  }

  protected toggleLanguage() {
    this.settings.set({ language: this.settings.language() === 'en' ? 'bn' : 'en' });
  }

  protected async logout() {
    const done = this.auth.logout();
    await this.router.navigateByUrl('/login');
    await done;
  }
}
