import { Component, computed, inject, resource, signal } from '@angular/core';
import { NonNullableFormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { RouterLink } from '@angular/router';
import { AuthService, OpenedShop } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { SettingsService } from '@core/settings.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { NO_PLACE, Place, PlaceInput } from '@shared/place-input';
import { STORE_TYPES, StoreType, detailsOf, wrongDetails } from '@shared/store-details';
import { NID, PHONE, SHOP_CODE, suggestCode } from './shop-code';

const { required, pattern, maxLength, email, minLength } = Validators;

/** A merchant opens a shop: who they are, the shop, its first store, and a code that proves the phone. */
@Component({
  selector: 'app-sign-up',
  imports: [
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    PlaceInput,
  ],
  templateUrl: './sign-up.html',
  styleUrl: './sign-up.scss',
})
export class SignUp {
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);
  protected readonly settings = inject(SettingsService);

  protected readonly types = STORE_TYPES;
  protected readonly state = resource({ loader: () => this.auth.signUpState() });
  protected readonly problem = problemOfResource(this.state);
  protected readonly busy = signal(false);
  protected readonly error = signal('');
  protected readonly place = signal<Place>(NO_PLACE);
  /** The phone that a code was sent to. */
  protected readonly sentTo = signal('');
  protected readonly opened = signal<(OpenedShop & { shopName: string }) | null>(null);
  protected readonly staffLink = computed(
    () => new URL(`login?shop=${this.opened()?.shopCode}`, document.baseURI).href
  );

  protected readonly form = inject(NonNullableFormBuilder).group({
    ownerName: ['', [required, pattern(/\S/), maxLength(100)]],
    nid: ['', pattern(NID)],
    phone: ['', [required, pattern(PHONE)]],
    email: ['', [email, maxLength(200)]],
    password: ['', [required, minLength(8), maxLength(100)]],
    shopName: ['', [required, pattern(/\S/), maxLength(100)]],
    shopCode: ['', [required, pattern(SHOP_CODE)]],
    storeName: ['', [required, pattern(/\S/), maxLength(100)]],
    storeAddress: ['', [required, pattern(/\S/), maxLength(300)]],
    type: this.types[0] as StoreType,
    opensAt: '',
    closesAt: '',
  });
  protected readonly code = inject(NonNullableFormBuilder).control('', [
    required,
    pattern(/^\s*\d{4,8}\s*$/),
  ]);

  /** Until the owner types a code of their own. */
  protected suggest() {
    const { shopCode, shopName } = this.form.controls;
    if (!shopCode.dirty) shopCode.setValue(suggestCode(shopName.value));
  }

  protected async next() {
    this.form.markAllAsTouched();
    const values = this.form.getRawValue();
    const wrong = wrongDetails({ ...values, place: this.place() });
    this.error.set(wrong ? this.translate.instant(wrong) : '');
    if (this.form.invalid || wrong) return;
    if (!this.state.value()?.needsCode) return this.open();
    await this.work(async () => {
      await this.auth.sendSignUpCode(values.phone);
      this.code.reset();
      this.sentTo.set(values.phone);
    });
  }

  protected async open() {
    const needsCode = this.state.value()?.needsCode;
    this.code.markAsTouched();
    if (needsCode && this.code.invalid) return;
    const { storeName, storeAddress, type, opensAt, closesAt, ...owner } = this.form.getRawValue();
    await this.work(async () => {
      const opened = await this.auth.signUp({
        ...owner,
        email: owner.email.trim() || null,
        code: needsCode ? Number(this.code.value) : null,
        store: {
          name: storeName,
          address: storeAddress,
          ...detailsOf({ type, opensAt, closesAt, place: this.place() }),
        },
      });
      this.opened.set({ ...opened, shopName: owner.shopName });
    });
  }

  /** A fresh start, because the services were made for someone who was not logged in. */
  protected start() {
    location.assign(document.baseURI);
  }

  protected toggleLanguage() {
    this.settings.set({ language: this.settings.language() === 'en' ? 'bn' : 'en' });
  }

  private async work(job: () => Promise<void>) {
    if (this.busy()) return;
    this.busy.set(true);
    this.error.set('');
    try {
      await job();
    } catch (err) {
      console.error('The shop was not opened', err instanceof Error ? err.name : err);
      this.error.set(this.messages.textOf(err));
    } finally {
      this.busy.set(false);
    }
  }
}
