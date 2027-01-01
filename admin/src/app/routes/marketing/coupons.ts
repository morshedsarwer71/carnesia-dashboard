import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MessageService } from '@core/message.service';
import { MyStoresService } from '@core/my-stores';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { ProductLine } from '@shared/product-lines';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
import { worthOf } from './offers';
import { PromotionTable, Row } from './promotion-table';
import {
  PERCENT_OR_TAKA,
  Promotion,
  dhakaNow,
  momentOf,
  periodFields,
  wrongPeriod,
} from './promotions';

const KINDS = ['Online', 'Products', 'Customers', 'Stores'] as const;
const PLATFORMS = ['General', 'Web', 'App'];

interface Coupon extends Promotion {
  /** The older kind Instant is for everyone too, and can only be changed. */
  kind: (typeof KINDS)[number] | 'Instant';
  id: number;
  code: string;
  value: number;
  isPercent: boolean;
  most: number;
  minimumCart: number;
  uses: number;
  used: number;
  usesPerCustomer: number;
  platform: string | null;
  description: string;
}

interface Details {
  coupon: Coupon;
  products: ProductLine[];
  customers: string[];
  storeIds: number[];
}

const choicesOf = (group: string, values: readonly string[]) =>
  values.map(value => ({ value, label: `coupon.${group}_${value}` }));

@Component({
  selector: 'app-coupons',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    PromotionTable,
  ],
  template: `
    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          [attr.aria-label]="'coupon.search' | translate"
          [placeholder]="'coupon.search' | translate"
          (input)="text.set(box.value)"
        />
      </mat-form-field>
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-select
          [value]="kind()"
          [aria-label]="'coupon.kind' | translate"
          (valueChange)="kind.set($event)"
        >
          <mat-option value="">{{ 'coupon.all_kinds' | translate }}</mat-option>
          @for (choice of kinds; track choice.value) {
            <mat-option [value]="choice.value">{{ choice.label | translate }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'coupon.add' | translate }}
      </button>
    </div>
    <app-promotion-table
      none="coupon.none"
      [rows]="rows()"
      [problem]="problem()"
      (again)="coupons.reload()"
      (edited)="edit($event)"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Coupons {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);
  private readonly stores = inject(MyStoresService);
  private readonly translate = inject(TranslateService);

  protected readonly kinds = choicesOf('kind', KINDS);
  protected readonly text = signal('');
  protected readonly kind = signal('');
  protected readonly coupons = resource({ loader: () => this.api.get<Coupon[]>('coupons') });
  protected readonly problem = problemOfResource(this.coupons);
  protected readonly rows = computed(() => {
    if (!this.coupons.hasValue()) return null;
    const word = this.text().trim().toLowerCase();
    return this.coupons
      .value()
      .filter(x => !this.kind() || x.kind === this.kind())
      .filter(x => `${x.code} ${x.description}`.toLowerCase().includes(word))
      .map(x => this.rowOf(x));
  });

  private rowOf(coupon: Coupon): Row {
    return {
      ...coupon,
      // The path under which the API knows it
      id: `${coupon.kind}/${coupon.id}`,
      name: coupon.code,
      notes: [
        this.translate.instant(`coupon.kind_${coupon.kind}`),
        `${this.translate.instant('coupon.used')}: ${this.translate.instant('coupon.used_of', { ...coupon })}`,
      ],
      ...worthOf(coupon, this.translate),
    };
  }

  protected async edit(row: Row | null) {
    const old = row && (await this.detailsOf(row));
    if (row && !old) return;
    const coupon = old?.coupon;
    const saved = await this.records.edit({
      title: row ? 'coupon.edit' : 'coupon.add',
      params: { code: coupon?.code },
      fields: [
        {
          key: 'kind',
          label: 'coupon.kind',
          kind: 'choice',
          choices: this.kinds,
          when: () => !row,
        },
        {
          key: 'code',
          label: 'coupon.code',
          hint: 'coupon.code_hint',
          required: true,
          maxLength: 40,
          when: () => !row,
        },
        { key: 'value', label: 'promo.value', kind: 'number', required: true, min: 0.01 },
        { key: 'isPercent', label: 'promo.unit', kind: 'choice', choices: PERCENT_OR_TAKA },
        {
          key: 'most',
          label: 'promo.most',
          kind: 'number',
          required: true,
          min: 1,
          when: x => x.isPercent,
        },
        { key: 'minimumCart', label: 'promo.minimum', kind: 'number', required: true, min: 0 },
        ...periodFields<{ from: string; to: string }>(),
        { key: 'uses', label: 'coupon.uses', kind: 'number', required: true, min: 1 },
        {
          key: 'usesPerCustomer',
          label: 'coupon.uses_each',
          kind: 'number',
          required: true,
          min: 1,
        },
        {
          key: 'platform',
          label: 'coupon.platform',
          kind: 'choice',
          choices: choicesOf('platform', PLATFORMS),
          when: x => x.kind === 'Online',
        },
        {
          key: 'storeIds',
          label: 'coupon.stores',
          kind: 'choices',
          required: true,
          choices: this.stores.all().map(x => ({ value: x.id, name: x.name })),
          when: x => x.kind === 'Stores',
        },
        {
          key: 'customers',
          label: 'coupon.customers',
          hint: 'coupon.customers_hint',
          kind: 'long',
          required: true,
          maxLength: 80_000,
          when: x => x.kind === 'Customers',
        },
        {
          key: 'products',
          label: 'coupon.products',
          kind: 'products',
          required: true,
          when: x => x.kind === 'Products',
        },
        { key: 'description', label: 'promo.description', kind: 'long', maxLength: 500 },
      ],
      value: {
        kind: coupon?.kind ?? ('Online' as Coupon['kind']),
        code: coupon?.code ?? '',
        value: coupon?.value ?? null,
        isPercent: coupon?.isPercent ?? false,
        most: coupon?.most || null,
        minimumCart: coupon?.minimumCart ?? 0,
        from: coupon ? momentOf(coupon.from) : dhakaNow(),
        to: coupon ? momentOf(coupon.to) : dhakaNow(30),
        uses: coupon?.uses ?? 100,
        usesPerCustomer: coupon?.usesPerCustomer ?? 1,
        platform: coupon?.platform ?? 'General',
        storeIds: old?.storeIds ?? [],
        customers: old?.customers.join('\n') ?? '',
        products: old?.products ?? [],
        description: coupon?.description ?? '',
      },
      check: x =>
        !row && !/^[A-Za-z0-9_-]{3,40}$/.test(x.code)
          ? 'coupon.wrong_code'
          : x.isPercent && Number(x.value) > 100
            ? 'promo.above_100'
            : wrongPeriod(x),
      save: x =>
        this.api.save(row ? `coupons/${row.id}` : 'coupons', !row, {
          ...x,
          most: x.most ?? 0,
          customers: x.customers.split(/[\n,;]+/).filter(phone => phone.trim()),
          products: x.products.map(product => product.sku),
        }),
    });
    if (saved) this.done('promo.saved');
  }

  private async detailsOf(row: Row): Promise<Details | null> {
    try {
      return await this.api.get<Details>(`coupons/${row.id}`);
    } catch (err) {
      this.messages.error(err);
      return null;
    }
  }

  protected async switch(row: Row) {
    if (await this.api.switch(`coupons/${row.id}`, !row.isOn)) this.coupons.reload();
  }

  protected async remove(row: Row) {
    if (await this.api.remove(`coupons/${row.id}`, row.name)) this.coupons.reload();
  }

  private done(text: string) {
    this.messages.done(text);
    this.coupons.reload();
  }
}
