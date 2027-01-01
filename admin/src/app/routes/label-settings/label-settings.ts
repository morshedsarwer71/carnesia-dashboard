import { Component, computed, inject, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatRadioModule } from '@angular/material/radio';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { SCAN_BY, StockLabelsApi } from '@shared/labels';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';

/** What the labels of this merchant carry. New products start with it; each can have its own. */
@Component({
  selector: 'app-label-settings',
  imports: [MatButtonModule, MatCheckboxModule, MatRadioModule, TranslatePipe, LoadProblem],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="data.reload()" />
    } @else if (data.hasValue()) {
      <section class="card">
        <p class="muted">{{ 'labels.about' | translate }}</p>
        <mat-radio-group
          [attr.aria-label]="'labels.title' | translate"
          [value]="chosen()"
          (change)="chosen.set($event.value)"
        >
          @for (kind of kinds; track kind) {
            <mat-radio-button [value]="kind">
              <strong>{{ 'labels.kind_' + kind | translate }}</strong>
              <span class="muted">{{ 'labels.about_' + kind | translate }}</span>
            </mat-radio-button>
          }
        </mat-radio-group>
        <mat-checkbox [checked]="all()" (change)="all.set($event.checked)">
          {{ 'labels.all' | translate }}
        </mat-checkbox>
        <p class="muted">{{ 'labels.each' | translate }}</p>
        <div>
          <button matButton="filled" type="button" [disabled]="busy()" (click)="save()">
            {{ (busy() ? 'form.saving' : 'form.save') | translate }}
          </button>
        </div>
      </section>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styles: `
    section {
      max-width: 640px;
    }

    p {
      margin: 0;
    }

    mat-radio-group {
      display: grid;
      gap: 12px;
    }

    strong,
    span {
      display: block;
    }
  `,
})
export class LabelSettings {
  private readonly api = inject(StockLabelsApi);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);
  protected readonly kinds = SCAN_BY;

  protected readonly data = resource({ loader: () => this.api.ofNewProducts() });
  protected readonly problem = computed(() => {
    const error = this.data.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly chosen = linkedSignal(() => (this.data.hasValue() ? this.data.value() : 0));
  /** Products that are there get it too. */
  protected readonly all = signal(false);
  protected readonly busy = signal(false);

  protected async save() {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      const sure =
        !this.all() ||
        (await firstValueFrom(
          this.confirm.ask({ text: 'labels.ask_all', params: {}, yes: 'form.save' })
        ));
      if (sure) {
        const count = this.all() ? await this.api.changeAll(this.chosen()) : 0;
        await this.api.setNewProducts(this.chosen());
        this.messages.done(count ? 'labels.saved_all' : 'labels.saved', { count });
        this.all.set(false);
      }
    } catch {
      // The interceptor has shown and logged the error, such as a SKU that fits no barcode.
    }
    this.busy.set(false);
  }
}
