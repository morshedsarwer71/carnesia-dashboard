import { Component, inject, input } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { PictureInput } from '@shared/picture-input';
import { PictureShape } from '@shared/shrink-picture';
import { DesignStudio } from './design-studio';
import { SiteLook } from './look';

export interface LookField {
  key: keyof SiteLook & string;
  kind?: 'text' | 'long' | 'color' | 'switch' | 'number' | 'choice' | 'picture';
  /** A key of the language files. */
  hint?: string;
  max?: number;
  choices?: string[];
  shape?: PictureShape;
}

/** Fields of the look, each shown by its kind. The label is `design.` and the key. */
@Component({
  selector: 'app-look-fields',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    MatSlideToggleModule,
    TranslatePipe,
    PictureInput,
  ],
  template: `
    @let look = studio.look()!;
    @for (field of fields(); track field.key) {
      @let value = look[field.key];
      @switch (field.kind) {
        @case ('color') {
          <label class="color">
            <input #color type="color" [value]="value" (input)="set(field.key, color.value)" />
            <span>
              {{ 'design.' + field.key | translate }}
              <small class="muted">{{ value }}</small>
            </span>
          </label>
        }
        @case ('switch') {
          <div>
            <mat-slide-toggle [checked]="!!value" (change)="set(field.key, $event.checked)">
              {{ 'design.' + field.key | translate }}
            </mat-slide-toggle>
            @if (field.hint) {
              <small class="muted under">{{ field.hint | translate }}</small>
            }
          </div>
        }
        @case ('picture') {
          <div class="picture">
            <app-picture-input
              [label]="'design.' + field.key"
              [shape]="field.shape ?? 'logo'"
              [path]="studio.pictureOf($any(value))"
              (chosen)="upload(field.key, $event)"
            />
            @if (value) {
              <button matButton type="button" (click)="set(field.key, null)">
                {{ 'design.no_picture' | translate }}
              </button>
            }
            @if (field.hint) {
              <small class="muted">{{ field.hint | translate }}</small>
            }
          </div>
        }
        @case ('choice') {
          <mat-form-field appearance="outline">
            <mat-label>{{ 'design.' + field.key | translate }}</mat-label>
            <mat-select [value]="value" (valueChange)="set(field.key, $event)">
              @for (one of field.choices; track one) {
                <mat-option [value]="one">{{ 'design.is_' + one | translate }}</mat-option>
              }
            </mat-select>
          </mat-form-field>
        }
        @default {
          <mat-form-field appearance="outline" [class.wide]="field.kind === 'long'">
            <mat-label>{{ 'design.' + field.key | translate }}</mat-label>
            @if (field.kind === 'long') {
              <textarea
                #long
                matInput
                rows="3"
                [attr.maxlength]="field.max"
                [value]="value ?? ''"
                (input)="set(field.key, long.value)"
              ></textarea>
            } @else if (field.kind === 'number') {
              <input
                #number
                matInput
                type="number"
                min="0"
                [max]="field.max!"
                [value]="value"
                (input)="set(field.key, clamp(number.valueAsNumber, field.max!))"
              />
            } @else {
              <input
                #text
                matInput
                [attr.maxlength]="field.max"
                [value]="value ?? ''"
                (input)="set(field.key, text.value)"
              />
            }
            @if (field.hint) {
              <mat-hint>{{ field.hint | translate }}</mat-hint>
            }
          </mat-form-field>
        }
      }
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(100%, 230px), 1fr));
      gap: 10px 16px;
      align-items: start;
    }

    .wide {
      grid-column: 1 / -1;
    }

    .color {
      display: flex;
      gap: 12px;
      align-items: center;
      min-height: 48px;
      cursor: pointer;
    }

    .color input {
      flex: none;
      width: 48px;
      height: 44px;
      padding: 2px;
      cursor: pointer;
      background: none;
      border: 1px solid var(--line);
      border-radius: min(var(--radius), 8px);
    }

    small {
      display: block;
    }

    .under {
      padding-inline-start: 62px;
    }

    .picture {
      display: flex;
      flex-wrap: wrap;
      gap: 4px 8px;
      align-items: center;
    }
  `,
})
export class LookFields {
  protected readonly studio = inject(DesignStudio);
  readonly fields = input.required<LookField[]>();

  protected set = (key: string, value: unknown) => this.studio.change({ [key]: value });

  protected clamp = (value: number, max: number) =>
    Math.min(max, Math.max(0, Math.round(value || 0)));

  protected async upload(key: string, base64: string) {
    const path = await this.studio.upload(base64);
    if (path) this.set(key, path);
  }
}
