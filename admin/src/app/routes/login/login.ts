import { HttpErrorResponse } from '@angular/common/http';
import { Component, effect, inject, input, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { SettingsService } from '@core/settings.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';

@Component({
  selector: 'app-login',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    RouterLink,
    TranslatePipe,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  protected readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  protected readonly settings = inject(SettingsService);

  /** From the address: the page to open after the login. */
  readonly returnUrl = input<string>();
  /** From the address that the shop gives its staff. */
  readonly shop = input<string>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly showPassword = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    shop: [this.auth.lastShop],
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  /** Without an answer the link to open a shop stays away. */
  protected readonly signUp = resource({
    loader: async () =>
      this.auth.servesOneShop ? null : this.auth.signUpState().catch(() => null),
  });

  constructor() {
    effect(() => {
      const shop = this.shop();
      if (shop) this.form.controls.shop.setValue(shop);
    });
  }

  protected async login() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const { shop, username, password } = this.form.getRawValue();
    try {
      await this.auth.login(username.trim(), password, shop.trim().toLowerCase());
      const url = this.returnUrl();
      // Only a page of this panel, never an address that someone put into a link.
      const target = url && /^\/(?![/\\])/.test(url) ? url : '/';
      if (this.auth.isSomeoneElse) location.assign(new URL(target.slice(1), document.baseURI));
      else await this.router.navigateByUrl(target);
    } catch (err) {
      const status = err instanceof HttpErrorResponse ? err.status : 0;
      const known = { 401: 'login.refused', 400: 'login.unknown_shop' }[status];
      this.error.set(known ? this.translate.instant(known) : this.messages.textOf(err));
    } finally {
      this.busy.set(false);
    }
  }

  protected toggleLanguage() {
    this.settings.set({ language: this.settings.language() === 'en' ? 'bn' : 'en' });
  }
}
