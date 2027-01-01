import { DatePipe } from '@angular/common';
import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatButtonToggleModule } from '@angular/material/button-toggle';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { TakaPipe } from '@shared/taka.pipe';
import { PosApi } from '../pos.api';
import { CASH } from '../pos.models';

/** What one customer owes. Their payments are taken here. */
@Component({
  selector: 'app-due',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatButtonToggleModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  templateUrl: './due.html',
  styleUrls: ['../../../shared/details.scss', './due.scss'],
})
export class DuePage {
  private readonly api = inject(PosApi);
  private readonly auth = inject(AuthService);
  private readonly messages = inject(MessageService);

  /** From the address. */
  readonly id = input.required<string>();

  protected readonly data = resource({
    params: () => this.id(),
    loader: ({ params }) => this.api.debtor(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly debtor = computed(() =>
    this.data.hasValue() ? this.data.value() : undefined
  );
  protected readonly maySell = this.auth.can('pos.sell');
  protected readonly isAdmin = this.auth.isAdmin;

  private readonly place = resource({
    params: () => (this.maySell ? {} : undefined),
    loader: () => this.api.place(),
  });
  protected readonly types = computed(() =>
    this.place.hasValue() ? this.place.value().paymentTypes : []
  );
  protected readonly cash = CASH;
  protected readonly type = signal(CASH);
  /** All of it is proposed. */
  protected readonly amount = linkedSignal(() => this.debtor()?.owes ?? 0);
  protected readonly reference = signal('');
  protected readonly limit = linkedSignal(() => this.debtor()?.ownLimit ?? null);
  protected readonly busy = signal(false);

  protected amountIn = (box: HTMLInputElement) => Math.max(0, box.valueAsNumber || 0);
  protected limitIn = (box: HTMLInputElement) =>
    Number.isNaN(box.valueAsNumber) ? null : Math.max(0, box.valueAsNumber);

  protected receive() {
    const [amount, type] = [this.amount(), this.type()];
    const reference = (type !== CASH && this.reference().trim()) || null;
    return this.save('due.received', () =>
      this.api.receiveDue(this.id(), { amount, type, reference })
    );
  }

  protected saveLimit() {
    return this.save('due.limit_saved', () => this.api.setDueLimit(this.id(), this.limit()));
  }

  private async save(done: string, work: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await work();
      this.messages.done(done);
      this.reference.set('');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.data.reload();
  }
}
