import { HttpClient } from '@angular/common/http';
import { Component, Service, inject, input } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PictureUrlPipe } from './picture-url.pipe';

/** What the merchant prints on its invoices and receipts. What is null is not printed. */
export interface PrintSettings {
  shopName: string | null;
  logo: string | null;
  address: string | null;
  phone: string | null;
  extraLine: string | null;
  footer: string | null;
}

export interface PrintForm extends Omit<PrintSettings, 'logo'> {
  /** Base64. Null keeps the logo that is there. */
  newLogo: string | null;
  removeLogo: boolean;
}

const URL = '/api/v1/admin/print-settings';

@Service()
export class PrintSettingsApi {
  private readonly http = inject(HttpClient);

  read = () => firstValueFrom(this.http.get<PrintSettings>(URL));
  save = (form: PrintForm) => firstValueFrom(this.http.put<PrintSettings>(URL, form));
}

/** The top of everything that is printed for a customer. */
@Component({
  selector: 'app-shop-head',
  imports: [PictureUrlPipe],
  template: `
    @let shown = shop();
    @if (shown.logo; as logo) {
      <img [src]="logo.startsWith('data:') ? logo : (logo | pictureUrl)" alt="" />
    }
    <div>
      @if (shown.shopName) {
        <h1>{{ shown.shopName }}</h1>
      }
      @for (line of [shown.address, shown.phone, shown.extraLine]; track $index) {
        @if (line) {
          <p>{{ line }}</p>
        }
      }
    </div>
  `,
  styles: `
    :host {
      display: flex;
      flex-wrap: wrap;
      gap: 8px 14px;
      align-items: start;
      min-width: 0;
    }

    img {
      flex: none;
      max-width: 120px;
      max-height: 72px;
      object-fit: contain;
    }

    div {
      flex: 1 1 160px;
    }

    h1,
    p {
      margin: 0;
      overflow-wrap: anywhere;
      white-space: pre-line;
    }

    h1 {
      font-size: 22px;
    }
  `,
})
export class ShopHead {
  readonly shop = input.required<PrintSettings>();
}
