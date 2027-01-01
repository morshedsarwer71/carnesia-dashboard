import { Component, computed, inject, resource, signal } from '@angular/core';
import { toSignal } from '@angular/core/rxjs-interop';
import { NonNullableFormBuilder, ReactiveFormsModule } from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PrintSettings, PrintSettingsApi, ShopHead } from '@shared/print-settings';
import { shrinkPicture } from '@shared/shrink-picture';

/** As long as the API takes. */
const FIELDS = [
  { key: 'shopName', max: 100 },
  { key: 'phone', max: 100 },
  { key: 'address', max: 300 },
  { key: 'extraLine', max: 150 },
  { key: 'footer', max: 500 },
] as const;

const orNull = (text: string) => text.trim() || null;

/** What this merchant prints on its invoices, with a small view of how it will look. */
@Component({
  selector: 'app-print-settings-page',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    ShopHead,
  ],
  templateUrl: './print-settings.html',
  styleUrl: './print-settings.scss',
})
export class PrintSettingsPage {
  private readonly api = inject(PrintSettingsApi);
  private readonly messages = inject(MessageService);
  protected readonly fields = FIELDS;

  protected readonly form = inject(NonNullableFormBuilder).group({
    shopName: '',
    phone: '',
    address: '',
    extraLine: '',
    footer: '',
  });
  private readonly typed = toSignal(this.form.valueChanges);
  /** The logo that is kept, or the address of a new one. */
  protected readonly logo = signal<string | null>(null);
  private newLogo: string | null = null;
  protected readonly busy = signal(false);

  protected readonly data = resource({
    loader: async () => {
      const settings = await this.api.read();
      this.show(settings);
      return settings;
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly preview = computed<PrintSettings>(() => {
    this.typed();
    return { ...this.texts(), logo: this.logo() };
  });
  /** Something has to say whose invoice it is. */
  protected readonly nameless = computed(() => !this.preview().shopName && !this.logo());

  hasChanges = () => this.form.dirty && !this.busy();

  protected async chooseLogo(box: HTMLInputElement) {
    const file = box.files?.[0];
    box.value = '';
    if (!file) return;
    try {
      this.newLogo = await shrinkPicture(file, 'own-shape');
      this.logo.set(`data:image/webp;base64,${this.newLogo}`);
      this.form.markAsDirty();
    } catch (err) {
      console.error('The logo could not be read', err);
      this.messages.done('product.picture_unreadable', { name: file.name });
    }
  }

  protected dropLogo() {
    this.newLogo = null;
    this.logo.set(null);
    this.form.markAsDirty();
  }

  protected async save() {
    if (this.busy() || this.nameless()) return;
    this.busy.set(true);
    try {
      const saved = await this.api.save({
        ...this.texts(),
        newLogo: this.newLogo,
        removeLogo: !this.logo(),
      });
      this.show(saved);
      this.messages.done('printing.saved');
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
    }
    this.busy.set(false);
  }

  private show(settings: PrintSettings) {
    this.newLogo = null;
    this.logo.set(settings.logo);
    this.form.reset({
      shopName: settings.shopName ?? '',
      phone: settings.phone ?? '',
      address: settings.address ?? '',
      extraLine: settings.extraLine ?? '',
      footer: settings.footer ?? '',
    });
  }

  private texts() {
    const { shopName, phone, address, extraLine, footer } = this.form.getRawValue();
    return {
      shopName: orNull(shopName),
      phone: orNull(phone),
      address: orNull(address),
      extraLine: orNull(extraLine),
      footer: orNull(footer),
    };
  }
}
