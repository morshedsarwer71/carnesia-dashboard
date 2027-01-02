import { Component, computed, input, output } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { TranslatePipe } from '@ngx-translate/core';
import { DetailType, ProductField, Values, wrongFields } from './kind.models';

/** Asks for the fields of a kind of product. */
@Component({
  selector: 'app-kind-fields',
  imports: [MatFormFieldModule, MatInputModule, MatSelectModule, TranslatePipe],
  template: `
    @for (field of fields(); track field.key) {
      @let value = values()[field.key!] ?? '';
      @let bad = tried() && wrong().has(field.key!);
      <mat-form-field
        appearance="outline"
        subscriptSizing="dynamic"
        [class.whole]="field.type === types.LongText"
        [class.bad]="bad"
      >
        <mat-label>{{ field.name }}{{ field.required ? ' *' : '' }}</mat-label>
        @switch (field.type) {
          @case (types.LongText) {
            <textarea
              #long
              matInput
              rows="2"
              maxlength="5000"
              [value]="value"
              (input)="set(field, long.value)"
            ></textarea>
          }
          @case (types.Number) {
            <input
              #number
              matInput
              inputmode="decimal"
              [value]="value"
              (input)="set(field, number.value)"
            />
            @if (field.unit) {
              <span matTextSuffix>{{ field.unit }}</span>
            }
          }
          @case (types.Day) {
            <input #day matInput type="date" [value]="value" (input)="set(field, day.value)" />
          }
          @case (types.Choice) {
            <mat-select [value]="value" (selectionChange)="set(field, $event.value)">
              <mat-option value="">–</mat-option>
              @for (choice of field.choices; track choice) {
                <mat-option [value]="choice">{{ choice }}</mat-option>
              }
            </mat-select>
          }
          @case (types.YesNo) {
            <mat-select [value]="value" (selectionChange)="set(field, $event.value)">
              <mat-option value="">–</mat-option>
              <mat-option value="true">{{ 'yes' | translate }}</mat-option>
              <mat-option value="false">{{ 'no' | translate }}</mat-option>
            </mat-select>
          }
          @default {
            <input
              #text
              matInput
              maxlength="300"
              [value]="value"
              (input)="set(field, text.value)"
            />
          }
        }
        @if (bad) {
          <mat-hint class="wrong">
            {{ (value ? 'kind.number_only' : 'form.required') | translate }}
          </mat-hint>
        }
      </mat-form-field>
    }
  `,
  styles: `
    :host {
      display: contents;
    }

    mat-form-field {
      margin-bottom: 16px;
    }

    .whole {
      grid-column: 1 / -1;
    }

    .wrong {
      color: var(--c3);
    }

    .bad {
      --mat-form-field-outlined-outline-color: var(--c3);
    }
  `,
})
export class KindFields {
  readonly fields = input.required<ProductField[]>();
  readonly values = input.required<Values>();
  readonly tried = input(false);
  readonly changed = output<Values>();

  protected readonly types = DetailType;
  protected readonly wrong = computed(() => new Set(wrongFields(this.fields(), this.values())));

  protected set(field: ProductField, value: string) {
    this.changed.emit({ ...this.values(), [field.key!]: value });
  }
}
