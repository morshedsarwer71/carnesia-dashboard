import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { Router, RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { scanned } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { ScanBox, ScanProblem } from '@shared/scan-box';
import { firstValueFrom } from 'rxjs';
import { OrdersApi } from '../orders.api';
import { OrderStatus } from '../orders.models';

/** Takes pieces of an order back, from the courier or from the customer. */
@Component({
  selector: 'app-return-form',
  imports: [
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    ScanBox,
  ],
  template: `
    <div class="top">
      <a matButton [routerLink]="['/orders', code()]">
        <mat-icon svgIcon="arrow_back" />
        {{ code() }}
      </a>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      @if (pieces().length === 0) {
        <p class="muted">{{ 'back.none' | translate }}</p>
      } @else {
        <section class="card">
          <p>{{ (withCourier() ? 'back.hint_courier' : 'back.hint_customer') | translate }}</p>
          <app-scan-box [work]="scan" />
          <div>
            <mat-checkbox
              [checked]="back().size === pieces().length"
              [indeterminate]="back().size > 0 && back().size < pieces().length"
              (change)="tickAll($event.checked)"
            >
              {{ 'back.all' | translate }}
            </mat-checkbox>
            @for (piece of pieces(); track piece.uid) {
              <div class="piece">
                <mat-checkbox
                  [checked]="back().has(piece.uid)"
                  (change)="tick(piece.uid, $event.checked)"
                >
                  {{ piece.productName }}
                  <span class="muted sku">{{ piece.label }}</span>
                </mat-checkbox>
                @if (back().has(piece.uid)) {
                  <mat-checkbox
                    [checked]="!!back().get(piece.uid)"
                    (change)="tick(piece.uid, true, $event.checked)"
                  >
                    {{ 'back.damaged' | translate }}
                  </mat-checkbox>
                }
              </div>
            }
          </div>
          <mat-form-field appearance="outline" subscriptSizing="dynamic">
            <mat-label>{{ 'order.reason' | translate }}</mat-label>
            <input
              #box
              matInput
              maxlength="500"
              [value]="reason()"
              (input)="reason.set(box.value)"
            />
          </mat-form-field>
          <div class="buttons">
            <button
              matButton="filled"
              type="button"
              [disabled]="busy() || back().size === 0"
              (click)="save()"
            >
              {{ 'back.take' | translate: { count: back().size } }}
            </button>
          </div>
        </section>
      }
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styleUrl: '../../../shared/details.scss',
})
export class ReturnForm {
  private readonly api = inject(OrdersApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  private readonly router = inject(Router);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly code = input.required<string>();

  protected readonly data = resource({
    params: () => this.code(),
    loader: ({ params }) => this.api.order(params),
  });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  private readonly order = computed(() => (this.data.hasValue() ? this.data.value() : undefined));
  protected readonly withCourier = computed(
    () => this.order()?.statusId === OrderStatus.WithCourier
  );
  /** What the customer or the courier still has. */
  protected readonly pieces = computed(() => {
    const order = this.order();
    const { WithCourier, Delivered, PartlyReturned } = OrderStatus;
    const isOut = order && [WithCourier, Delivered, PartlyReturned].includes(order.statusId);
    return isOut ? order.labels.filter(x => !x.isReturned) : [];
  });
  /** The pieces that came back, and whether each is damaged. */
  protected readonly back = linkedSignal<unknown, ReadonlyMap<string, boolean>>({
    source: this.pieces,
    computation: () => new Map(),
  });
  protected readonly reason = signal('');
  protected readonly busy = signal(false);

  protected tick(uid: string, isBack: boolean, isDamaged = false) {
    this.back.update(before => {
      const now = new Map(before);
      if (isBack) now.set(uid, isDamaged);
      else now.delete(uid);
      return now;
    });
  }

  protected tickAll(isBack: boolean) {
    this.back.update(
      before => new Map(isBack ? this.pieces().map(x => [x.uid, before.get(x.uid) ?? false]) : [])
    );
  }

  protected readonly scan = async (code: string, quantity: number) => {
    const open = this.pieces().filter(x => !this.back().has(x.uid));
    const pieces = scanned(open, code, quantity);
    if (!pieces.length) throw new ScanProblem(this.say('back.not_here'));
    for (const { uid } of pieces) this.tick(uid, true);
    return this.say('back.scanned', { product: `${pieces[0].productName} × ${quantity}` });
  };

  protected async save() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const pieces = [...this.back()].map(([uid, isDamaged]) => ({ uid, isDamaged }));
      const params = { code: this.code(), count: pieces.length };
      const question = { text: 'back.ask', params, yes: 'back.yes' };
      if (await firstValueFrom(this.confirm.ask(question))) {
        await this.api.takeBack(this.code(), pieces, this.reason().trim() || null);
        this.messages.done('back.done', params);
        await this.router.navigate(['/orders', this.code()]);
      }
    } catch {
      // The interceptor has shown and logged the error.
      this.data.reload();
    }
    this.busy.set(false);
  }

  private say = (key: string, params?: Record<string, string>) =>
    this.translate.instant(key, params) as string;
}
