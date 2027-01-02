import { DatePipe } from '@angular/common';
import { HttpClient, HttpContext, httpResource } from '@angular/common/http';
import { Component, inject } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { SHOWS_OWN_ERROR } from '@core/api.interceptors';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { MerchantBills, Plan, PlanTable } from '@shared/merchant-plan';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';

interface Info {
  shopCode: string;
  shopName: string;
  ownerName: string;
  /** The last four digits. The rest never leaves the server. */
  nidEnding: string | null;
  phone: string;
  email: string | null;
  createdAt: string;
}

const URL = '/api/v1/admin/merchant';

/** What the merchant said when the shop was opened. */
@Component({
  selector: 'app-shop-info',
  imports: [DatePipe, MatButtonModule, TranslatePipe, LoadProblem, PlanTable, MerchantBills],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="info.reload()" />
    } @else if (info.value(); as now) {
      <section class="card">
        <div class="top">
          <h2>{{ now.shopName }}</h2>
          <button matButton="outlined" type="button" (click)="edit(now)">
            {{ 'shop_info.edit' | translate }}
          </button>
        </div>
        <dl>
          <div>
            <dt>{{ 'login.shop' | translate }}</dt>
            <dd>{{ now.shopCode }}</dd>
          </div>
          <div>
            <dt>{{ 'sign_up.owner_name' | translate }}</dt>
            <dd>{{ now.ownerName || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'shop_info.nid' | translate }}</dt>
            <dd>{{ now.nidEnding ? '•••• ' + now.nidEnding : '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'sign_up.phone' | translate }}</dt>
            <dd>{{ now.phone || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'shop_info.email' | translate }}</dt>
            <dd>{{ now.email || '–' }}</dd>
          </div>
          <div>
            <dt>{{ 'shop_info.since' | translate }}</dt>
            <dd>{{ now.createdAt | date: 'dd/MM/yyyy' }}</dd>
          </div>
        </dl>
        <p class="muted">
          {{ 'sign_up.staff_link' | translate }}:
          <a [href]="link(now)">{{ link(now) }}</a>
        </p>
      </section>
      @if (plan.hasValue()) {
        @let own = plan.value();
        <h2>{{ 'plan.title' | translate }}</h2>
        @if (own.freeUntil) {
          <p class="muted">
            {{ 'plan.free_until' | translate }}: {{ own.freeUntil | date: 'dd/MM/yyyy' }}
          </p>
        }
        <app-plan-table [modules]="own.modules" [fees]="own.fees" [usage]="[own.usage]" />
        @if (own.bills.length) {
          <h2>{{ 'master.bills' | translate }}</h2>
          <app-merchant-bills [bills]="own.bills" />
        }
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../shared/details.scss',
  styles: `
    section {
      max-width: 720px;
    }

    a {
      color: inherit;
      overflow-wrap: anywhere;
    }
  `,
})
export class ShopInfo {
  private readonly http = inject(HttpClient);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  protected readonly info = httpResource<Info>(() => ({
    url: URL,
    context: new HttpContext().set(SHOWS_OWN_ERROR, true),
  }));
  protected readonly plan = httpResource<Plan>(() => `${URL}/plan`);
  protected readonly problem = problemOfResource(this.info);

  protected link = (info: Info) =>
    new window.URL(`login?shop=${info.shopCode}`, document.baseURI).href;

  protected async edit(now: Info) {
    const saved = await this.records.edit({
      title: 'shop_info.edit',
      fields: [
        { key: 'shopName', label: 'sign_up.shop_name', required: true, maxLength: 100 },
        { key: 'ownerName', label: 'sign_up.owner_name', required: true, maxLength: 100 },
        { key: 'phone', label: 'sign_up.phone', required: true, maxLength: 20 },
        { key: 'email', label: 'sign_up.email', maxLength: 200 },
        { key: 'nid', label: 'shop_info.nid_new', hint: 'shop_info.nid_keep', maxLength: 30 },
      ],
      value: {
        shopName: now.shopName,
        ownerName: now.ownerName,
        phone: now.phone,
        email: now.email ?? '',
        nid: '',
      },
      save: x =>
        firstValueFrom(this.http.put(URL, { ...x, nid: x.nid || null }, { responseType: 'text' })),
    });
    if (!saved) return;
    this.messages.done('courier.saved');
    this.info.reload();
  }
}
