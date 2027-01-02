import { Component, computed, inject, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MAT_DIALOG_DATA, MatDialogModule, MatDialogRef } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { CatalogueApi } from '../catalogue.api';
import {
  DETAIL_TYPES,
  DetailType,
  EXAMPLES,
  ProductField,
  ProductKind,
  emptyField,
} from './kind.models';

/** A field with the choices as they are typed. */
interface Row {
  id: number;
  field: ProductField;
  choices: string;
}

const splitChoices = (text: string) =>
  text
    .split(/[,\n،]/)
    .map(x => x.trim())
    .filter(Boolean);

/** Adds or changes a kind of product and its fields. Closes with true when saved. */
@Component({
  selector: 'app-kind-form',
  imports: [
    MatButtonModule,
    MatDialogModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSlideToggleModule,
    TranslatePipe,
  ],
  template: `
    <h2 mat-dialog-title>{{ (kind ? 'kind.edit' : 'kind.add') | translate }}</h2>
    <mat-dialog-content>
      @if (!kind) {
        <p class="muted">{{ 'kind.start_from' | translate }}</p>
        <div class="examples">
          @for (example of examples; track example) {
            <button matButton="outlined" type="button" (click)="startFrom(example)">
              {{ example }}
            </button>
          }
        </div>
      }
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="name">
        <mat-label>{{ 'kind.name' | translate }}</mat-label>
        <input #box matInput maxlength="100" [value]="name()" (input)="name.set(box.value)" />
      </mat-form-field>
      @for (row of rows(); track row.id; let i = $index) {
        <div class="row">
          <label class="what">
            {{ 'kind.field' | translate }}
            <input
              #label
              maxlength="100"
              [class.wrong]="tried() && !row.field.name.trim()"
              [value]="row.field.name"
              (input)="change(i, { name: label.value })"
            />
          </label>
          <label>
            {{ 'kind.type' | translate }}
            <select #type (change)="change(i, { type: +type.value })">
              @for (option of typeNumbers; track option) {
                <option [value]="option" [selected]="option === row.field.type">
                  {{ 'kind.type_' + option | translate }}
                </option>
              }
            </select>
          </label>
          @if (row.field.type === types.Number) {
            <label class="unit">
              {{ 'kind.unit' | translate }}
              <input
                #unit
                maxlength="20"
                placeholder="GB"
                [value]="row.field.unit ?? ''"
                (input)="change(i, { unit: unit.value })"
              />
            </label>
          }
          @if (row.field.type === types.Choice) {
            <label class="choices">
              {{ 'kind.choices' | translate }}
              <input
                #choices
                [class.wrong]="tried() && !row.choices.trim()"
                [value]="row.choices"
                (input)="setChoices(i, choices.value)"
              />
            </label>
          }
          <span class="tools">
            <mat-slide-toggle
              [checked]="row.field.required"
              (change)="change(i, { required: $event.checked })"
            >
              {{ 'kind.required' | translate }}
            </mat-slide-toggle>
            <mat-slide-toggle
              [checked]="row.field.onWebsite"
              (change)="change(i, { onWebsite: $event.checked })"
            >
              {{ 'kind.on_website' | translate }}
            </mat-slide-toggle>
            <span class="fill"></span>
            @if (i > 0) {
              <button
                matIconButton
                type="button"
                [attr.aria-label]="'kind.move_up' | translate: { name: row.field.name }"
                (click)="moveUp(i)"
              >
                <mat-icon svgIcon="arrow_upward" />
              </button>
            }
            <button
              matIconButton
              type="button"
              [attr.aria-label]="'delete_one' | translate: { name: row.field.name }"
              (click)="remove(i)"
            >
              <mat-icon svgIcon="delete" />
            </button>
          </span>
        </div>
      }
      <button matButton type="button" (click)="add()">
        <mat-icon svgIcon="add" />
        {{ 'kind.add_field' | translate }}
      </button>
      @if (loses()) {
        <p class="wrong-text">{{ 'kind.loses' | translate: { count: kind!.products } }}</p>
      }
      @if (tried() && !complete()) {
        <p class="wrong-text" role="alert">{{ 'form.incomplete' | translate }}</p>
      }
    </mat-dialog-content>
    <mat-dialog-actions align="end">
      <button matButton type="button" mat-dialog-close>{{ 'cancel' | translate }}</button>
      <button matButton="filled" type="button" [disabled]="saving()" (click)="save()">
        {{ (saving() ? 'form.saving' : 'form.save') | translate }}
      </button>
    </mat-dialog-actions>
  `,
  styles: `
    .examples {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin: 8px 0 20px;
    }

    .name {
      width: 100%;
      margin: 8px 0 12px;
    }

    .row {
      display: flex;
      flex-wrap: wrap;
      gap: 10px 12px;
      align-items: end;
      padding: 14px 0;
      border-top: 1px solid var(--line);
    }

    label {
      display: grid;
      flex: 1 1 130px;
      gap: 4px;
      font-size: 13.5px;
      color: var(--mut);
    }

    .what {
      flex: 2 1 180px;
    }

    .unit {
      flex: 0 1 90px;
    }

    .choices {
      flex: 3 1 260px;
    }

    .tools {
      display: flex;
      flex: 1 1 100%;
      flex-wrap: wrap;
      gap: 4px 20px;
      align-items: center;
    }

    .fill {
      flex: 1;
    }

    label input,
    label select {
      width: 100%;
      min-width: 0;
      height: var(--control);
      padding: 0 10px;
      font: inherit;
      font-size: 16px;
      color: var(--ink);
      background: var(--pan);
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 8px);

      &.wrong {
        border: 2px solid var(--c3);
      }
    }

    .wrong-text {
      color: var(--c3);
    }
  `,
})
export class KindForm {
  private readonly api = inject(CatalogueApi);
  private readonly dialog = inject<MatDialogRef<KindForm, boolean>>(MatDialogRef);
  protected readonly kind = inject<ProductKind | null>(MAT_DIALOG_DATA);
  protected readonly types = DetailType;
  protected readonly typeNumbers = DETAIL_TYPES;
  protected readonly examples = Object.keys(EXAMPLES);
  protected readonly saving = signal(false);
  protected readonly tried = signal(false);
  private nextId = 0;
  private readonly rowOf = (field: ProductField): Row => ({
    id: this.nextId++,
    field: { ...field },
    choices: field.choices.join(', '),
  });

  protected readonly name = signal(this.kind?.name ?? '');
  protected readonly rows = signal((this.kind?.fields ?? [emptyField()]).map(this.rowOf));
  protected readonly complete = computed(
    () =>
      !!this.name().trim() &&
      this.rows().every(
        ({ field, choices }) =>
          field.name.trim() &&
          (field.type !== DetailType.Choice || splitChoices(choices).length > 0)
      )
  );
  /** True when products lose what they have in a field that is taken away. */
  protected readonly loses = computed(
    () =>
      !!this.kind?.products &&
      this.kind.fields.some(x => this.rows().every(row => row.field.key !== x.key))
  );

  protected startFrom(example: string) {
    this.name.set(example);
    this.rows.set(EXAMPLES[example].map(this.rowOf));
  }

  protected change(index: number, part: Partial<ProductField>) {
    this.rows.update(all =>
      all.map((x, i) => (i === index ? { ...x, field: { ...x.field, ...part } } : x))
    );
  }

  protected setChoices(index: number, choices: string) {
    this.rows.update(all => all.map((x, i) => (i === index ? { ...x, choices } : x)));
  }

  protected add() {
    this.rows.update(all => [...all, this.rowOf(emptyField())]);
  }

  protected remove(index: number) {
    this.rows.update(all => all.filter((_, i) => i !== index));
  }

  protected moveUp(index: number) {
    this.rows.update(all => [
      ...all.slice(0, index - 1),
      all[index],
      all[index - 1],
      ...all.slice(index + 1),
    ]);
  }

  protected async save() {
    this.tried.set(true);
    if (this.saving() || !this.complete()) return;
    this.saving.set(true);
    try {
      await this.api.saveKind(this.kind?.id ?? null, {
        name: this.name().trim(),
        fields: this.rows().map(x => ({ ...x.field, choices: splitChoices(x.choices) })),
      });
      this.dialog.close(true);
    } catch {
      // The interceptor has shown and logged the error. What was typed stays.
      this.saving.set(false);
    }
  }
}
