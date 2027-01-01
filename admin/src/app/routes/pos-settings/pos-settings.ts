import { HttpClient } from '@angular/common/http';
import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';

interface PosRules {
  itemDiscount: boolean;
  billDiscount: boolean;
  /** In percent, without asking anybody. */
  discountLimit: number;
  /** In percent, with an approval. */
  discountCeiling: number;
  /** User ids. */
  noDiscount: string[];
  approvers: string[];
  blocksExpired: boolean;
  /** Null: goods come back at any time. */
  returnDays: number | null;
  creditSale: boolean;
  /** In taka: what one customer may owe. */
  creditLimit: number;
}

interface Person {
  id: string;
  username: string;
  name: string;
  /** Super admins always approve. */
  allStores: boolean;
}

const URL = '/api/v1/admin/pos-settings';

/** The super admin turns on what the till of this shop needs. */
@Component({
  selector: 'app-pos-settings',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslatePipe,
    LoadProblem,
  ],
  templateUrl: './pos-settings.html',
  styleUrl: './pos-settings.scss',
})
export class PosSettings {
  private readonly http = inject(HttpClient);
  private readonly messages = inject(MessageService);

  protected readonly data = resource({
    loader: async () => {
      const [rules, staff] = await Promise.all([
        firstValueFrom(this.http.get<PosRules>(URL)),
        firstValueFrom(this.http.get<Person[]>('/api/v1/admin/staff-stores')),
      ]);
      return { rules, staff };
    },
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly staff = computed(() => (this.data.hasValue() ? this.data.value().staff : []));
  protected readonly helpers = computed(() => this.staff().filter(x => !x.allStores));

  private readonly saved = linkedSignal(() =>
    this.data.hasValue() ? this.data.value().rules : null
  );
  protected readonly rules = linkedSignal(() => this.saved());
  protected readonly busy = signal(false);
  protected readonly wrong = computed(() => {
    const now = this.rules();
    if (!now) return '';
    const isPercent = (x: number) => x >= 0 && x <= 100;
    if (!isPercent(now.discountLimit) || !isPercent(now.discountCeiling))
      return 'till.wrong_percent';
    if (now.discountLimit > now.discountCeiling) return 'till.wrong_limit';
    if (now.approvers.some(x => now.noDiscount.includes(x))) return 'till.wrong_people';
    return '';
  });
  hasChanges = () => JSON.stringify(this.rules()) !== JSON.stringify(this.saved());

  protected change(part: Partial<PosRules>) {
    this.rules.update(now => now && { ...now, ...part });
  }

  protected numberIn = (box: HTMLInputElement) => box.valueAsNumber || 0;
  protected amountIn = (box: HTMLInputElement) => Math.max(0, box.valueAsNumber || 0);
  protected daysIn = (box: HTMLInputElement) =>
    Math.min(3650, Math.max(0, Math.trunc(box.valueAsNumber) || 0));

  protected async save() {
    const rules = this.rules();
    if (this.busy() || !rules || this.wrong()) return;
    this.busy.set(true);
    try {
      await firstValueFrom(this.http.put(URL, rules));
      this.saved.set(rules);
      this.messages.done('till.saved');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
  }
}
