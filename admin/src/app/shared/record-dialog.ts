import { Component, Service, inject, signal } from '@angular/core';
import {
  AbstractControl,
  FormControl,
  FormGroup,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import {
  MAT_DIALOG_DATA,
  MatDialog,
  MatDialogModule,
  MatDialogRef,
} from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { firstValueFrom } from 'rxjs';
import { PictureInput } from './picture-input';
import { Place, PlaceInput, placeFits } from './place-input';
import { PictureShape } from './shrink-picture';
import { Column, ProductLine, ProductLines, linesFit } from './product-lines';

export interface Field<T> {
  key: keyof T & string;
  /** Keys of the language files. */
  label: string;
  hint?: string;
  /** `text` when left out. A picture is sent in base64, or as null when it stays as it is. */
  kind?:
    | 'text'
    | 'long'
    | 'password'
    | 'number'
    | 'switch'
    | 'choice'
    | 'choices'
    | 'day'
    | 'time'
    | 'moment'
    | 'picture'
    | 'place'
    | 'products';
  required?: boolean;
  min?: number;
  max?: number;
  maxLength?: number;
  choices?: { value: unknown; name?: string; label?: string }[];
  /** For a password: the one of now. */
  isOld?: true;
  /** For products: what is asked for each. The value is a list of `ProductLine`. */
  columns?: Column[];
  /** For a picture: where the one of now is. */
  path?: string | null;
  /** For a picture: how large it may be, and whether it may move. */
  shape?: PictureShape;
  /** Hidden unless this is true for what the form holds. */
  when?: (values: T) => boolean;
}

export interface RecordForm<T> {
  title: string;
  params?: Record<string, unknown>;
  fields: Field<T>[];
  value: T;
  /** Says what is wrong with the whole, as a key of the language files. */
  check?: (values: T) => string | null;
  /** The dialog stays open when this fails. The interceptor shows the error. */
  save: (values: T) => Promise<unknown>;
}

/** A form for a few fields, such as a brand or a bank. */
@Component({
  selector: 'app-record-dialog',
  imports: [
    ReactiveFormsModule,
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslatePipe,
    PictureInput,
    PlaceInput,
    ProductLines,
  ],
  template: `
    <h2 mat-dialog-title>{{ record.title | translate: record.params }}</h2>
    <form [formGroup]="form" (ngSubmit)="save()">
      <mat-dialog-content class="fields">
        @for (field of record.fields; track field.key) {
          @if (!field.when || field.when(form.getRawValue())) {
            @switch (field.kind) {
              @case ('switch') {
                <mat-slide-toggle class="wide" [formControlName]="field.key">
                  {{ field.label | translate }}
                </mat-slide-toggle>
              }
              @case ('picture') {
                <app-picture-input
                  class="wide"
                  [label]="field.label"
                  [path]="field.path ?? null"
                  [shape]="field.shape ?? 'own-shape'"
                  (chosen)="form.controls[field.key].setValue($event)"
                />
                @if (form.controls[field.key].touched && form.controls[field.key].invalid) {
                  <p class="wide wrong" role="alert">{{ 'form.required' | translate }}</p>
                }
              }
              @case ('place') {
                <div class="wide">
                  <h3>{{ field.label | translate }}</h3>
                  <app-place-input
                    [place]="placeOf(field.key)"
                    (changed)="form.controls[field.key].setValue($event)"
                  />
                  @if (form.controls[field.key].touched && form.controls[field.key].invalid) {
                    <p class="wrong" role="alert">{{ 'store.place_half' | translate }}</p>
                  }
                </div>
              }
              @case ('products') {
                <div class="wide">
                  <h3>{{ field.label | translate }}</h3>
                  <app-product-lines
                    [lines]="linesOf(field.key)"
                    [columns]="field.columns ?? []"
                    (changed)="form.controls[field.key].setValue($event)"
                  />
                  @if (form.controls[field.key].touched && form.controls[field.key].invalid) {
                    <p class="wrong" role="alert">
                      {{
                        (linesOf(field.key).length ? 'form.incomplete' : 'form.no_product')
                          | translate
                      }}
                    </p>
                  }
                </div>
              }
              @default {
                <mat-form-field appearance="outline" [class.wide]="field.kind === 'long'">
                  <mat-label>{{ field.label | translate }}</mat-label>
                  @switch (field.kind) {
                    @case ('long') {
                      <textarea
                        matInput
                        rows="3"
                        [maxlength]="field.maxLength ?? 2000"
                        [formControlName]="field.key"
                      ></textarea>
                    }
                    @case ('number') {
                      <input
                        matInput
                        type="number"
                        inputmode="decimal"
                        step="any"
                        [min]="field.min ?? null"
                        [max]="field.max ?? null"
                        [formControlName]="field.key"
                      />
                    }
                    @case ('day') {
                      <input matInput type="date" [formControlName]="field.key" />
                    }
                    @case ('time') {
                      <input matInput type="time" [formControlName]="field.key" />
                    }
                    @case ('moment') {
                      <input matInput type="datetime-local" [formControlName]="field.key" />
                    }
                    @case ('choice') {
                      <mat-select canSelectNullableOptions [formControlName]="field.key">
                        @for (choice of field.choices; track choice.value) {
                          <mat-option [value]="choice.value">
                            {{ choice.label ? (choice.label | translate) : choice.name }}
                          </mat-option>
                        }
                      </mat-select>
                    }
                    @case ('choices') {
                      <mat-select multiple [formControlName]="field.key">
                        @for (choice of field.choices; track choice.value) {
                          <mat-option [value]="choice.value">
                            {{ choice.label ? (choice.label | translate) : choice.name }}
                          </mat-option>
                        }
                      </mat-select>
                    }
                    @case ('password') {
                      <input
                        matInput
                        type="password"
                        [autocomplete]="field.isOld ? 'current-password' : 'new-password'"
                        maxlength="100"
                        [formControlName]="field.key"
                      />
                    }
                    @default {
                      <input
                        matInput
                        autocomplete="off"
                        [maxlength]="field.maxLength ?? 300"
                        [formControlName]="field.key"
                      />
                    }
                  }
                  @if (field.hint) {
                    <mat-hint>{{ field.hint | translate }}</mat-hint>
                  }
                  <mat-error>
                    {{
                      (form.controls[field.key].hasError('required') ||
                      form.controls[field.key].hasError('pattern')
                        ? 'form.required'
                        : 'form.wrong_number'
                      ) | translate: { min: field.min ?? 0, max: field.max ?? '∞' }
                    }}
                  </mat-error>
                </mat-form-field>
              }
            }
          }
        }
        @if (problem()) {
          <p class="wide wrong" role="alert">{{ problem() | translate }}</p>
        }
      </mat-dialog-content>
      <mat-dialog-actions align="end">
        <button matButton type="button" [mat-dialog-close]="false">
          {{ 'cancel' | translate }}
        </button>
        <button matButton="filled" type="submit" [disabled]="saving()">
          {{ (saving() ? 'form.saving' : 'form.save') | translate }}
        </button>
      </mat-dialog-actions>
    </form>
  `,
  styles: `
    .fields {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 220px), 1fr));
      gap: 8px 16px;
      padding-top: 8px !important;
    }

    .wide {
      grid-column: 1 / -1;
      margin-bottom: 8px;
    }

    h3 {
      margin: 0 0 8px;
      font-size: 16px;
    }

    .wrong {
      color: var(--c3);
    }
  `,
})
class RecordDialog {
  private readonly dialog = inject<MatDialogRef<RecordDialog, boolean>>(MatDialogRef);
  protected readonly record = inject<RecordForm<Record<string, unknown>>>(MAT_DIALOG_DATA);
  protected readonly saving = signal(false);
  protected readonly problem = signal('');
  protected readonly form = new FormGroup(
    Object.fromEntries(
      this.record.fields.map(x => [
        x.key,
        new FormControl<unknown>(this.record.value[x.key], rulesOf(x)),
      ])
    )
  );

  protected placeOf = (key: string) => this.form.controls[key].value as Place;
  protected linesOf = (key: string) => this.form.controls[key].value as ProductLine[];

  protected async save() {
    const values: Record<string, unknown> = { ...this.record.value, ...this.form.getRawValue() };
    const shown = this.record.fields.filter(x => !x.when || x.when(values));
    shown.forEach(x => this.form.controls[x.key].markAsTouched());
    this.problem.set('');
    if (this.saving() || shown.some(x => this.form.controls[x.key].invalid)) return;
    const kinds = new Map(this.record.fields.map(x => [x.key, x.kind]));
    for (const [key, value] of Object.entries(values))
      if (typeof value === 'string' && kinds.get(key) !== 'password') values[key] = value.trim();
    const wrong = this.record.check?.(values);
    if (wrong) return this.problem.set(wrong);
    this.saving.set(true);
    try {
      await this.record.save(values);
      this.dialog.close(true);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}

function rulesOf(field: Field<Record<string, unknown>>) {
  return [
    ...(field.kind === 'place'
      ? [(control: AbstractControl<Place>) => (placeFits(control.value) ? null : { place: true })]
      : []),
    ...(field.kind === 'products'
      ? [
          (control: AbstractControl<ProductLine[]>) =>
            linesFit(control.value, field.columns ?? []) ? null : { lines: true },
        ]
      : []),
    ...(field.required && !(field.kind === 'picture' && field.path) ? [Validators.required] : []),
    ...(field.required && (!field.kind || field.kind === 'text' || field.kind === 'long')
      ? [Validators.pattern(/\S/)]
      : []),
    ...(field.min !== undefined ? [Validators.min(field.min)] : []),
    ...(field.max !== undefined ? [Validators.max(field.max)] : []),
  ];
}

@Service()
export class Records {
  private readonly dialog = inject(MatDialog);

  /** True when it was saved. */
  async edit<T extends object>(record: RecordForm<T>): Promise<boolean> {
    const open = this.dialog.open<RecordDialog, RecordForm<T>, boolean>(RecordDialog, {
      data: record,
      width: '620px',
    });
    return (await firstValueFrom(open.afterClosed())) === true;
  }
}
