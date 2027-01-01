import { HttpErrorResponse } from '@angular/common/http';
import { Component, inject, input, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router } from '@angular/router';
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
    TranslatePipe,
  ],
  templateUrl: './login.html',
  styleUrl: './login.scss',
})
export class Login {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  protected readonly settings = inject(SettingsService);

  /** From the address: the page to open after the login. */
  readonly returnUrl = input<string>();

  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly showPassword = signal(false);
  protected readonly form = inject(NonNullableFormBuilder).group({
    username: ['', Validators.required],
    password: ['', Validators.required],
  });

  protected async login() {
    this.form.markAllAsTouched();
    if (this.form.invalid || this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    const { username, password } = this.form.getRawValue();
    try {
      await this.auth.login(username.trim(), password);
      const url = this.returnUrl();
      // Only a page of this panel, never an address that someone put into a link.
      await this.router.navigateByUrl(url && /^\/(?![/\\])/.test(url) ? url : '/');
    } catch (err) {
      const refused = err instanceof HttpErrorResponse && err.status === 401;
      this.error.set(refused ? this.translate.instant('login.refused') : this.messages.textOf(err));
    } finally {
      this.busy.set(false);
    }
  }

  protected toggleLanguage() {
    this.settings.set({ language: this.settings.language() === 'en' ? 'bn' : 'en' });
  }
}
