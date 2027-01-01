import { DatePipe } from '@angular/common';
import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { Promotion, stateOf } from './promotions';

export interface Row extends Promotion {
  id: number | string;
  name: string;
  imageUrl?: string | null;
  /** Small lines below the name, already translated. */
  notes: string[];
  worth: string;
  worthNote?: string;
}

const COLOURS = { on: 'c4', later: 'c2', off: 'mut', over: 'mut' };

/** The list of one kind of promotion, each with its switch. */
@Component({
  selector: 'app-promotion-table',
  imports: [
    DatePipe,
    MatButtonModule,
    MatIconModule,
    MatSlideToggleModule,
    TranslatePipe,
    LoadProblem,
    PictureUrlPipe,
  ],
  template: `
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="again.emit()" />
    } @else if (!rows()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      <div class="table-box">
        <table class="table">
          <thead>
            <tr>
              <th>{{ 'promo.name' | translate }}</th>
              <th class="number">{{ worth() | translate }}</th>
              <th class="wide-only">{{ 'promo.period' | translate }}</th>
              <th>{{ 'promo.on' | translate }}</th>
              <th>
                <span class="cdk-visually-hidden">{{ 'product.actions' | translate }}</span>
              </th>
            </tr>
          </thead>
          <tbody>
            @for (row of rows(); track row.id) {
              @let state = stateOf(row);
              <tr>
                <td>
                  <span class="name">
                    @if (row.imageUrl) {
                      <img
                        [src]="row.imageUrl | pictureUrl"
                        alt=""
                        width="38"
                        height="38"
                        loading="lazy"
                      />
                    }
                    <span>
                      <strong>{{ row.name }}</strong>
                      <span class="pill" [style.--k]="'var(--' + colours[state] + ')'">
                        {{ 'promo.' + state | translate }}
                      </span>
                      @for (note of row.notes; track $index) {
                        <small class="muted">{{ note }}</small>
                      }
                      <small class="muted narrow-only">
                        {{ row.from | date: 'dd/MM/yy' }} – {{ row.to | date: 'dd/MM/yy' }}
                      </small>
                    </span>
                  </span>
                </td>
                <td class="number">
                  {{ row.worth }}
                  @if (row.worthNote) {
                    <small class="muted">{{ row.worthNote }}</small>
                  }
                </td>
                <td class="wide-only">
                  {{ row.from | date: 'dd/MM/yyyy, h:mm a' }}
                  <small class="muted">{{ row.to | date: 'dd/MM/yyyy, h:mm a' }}</small>
                </td>
                <td>
                  <mat-slide-toggle
                    #toggle
                    [checked]="row.isOn"
                    [aria-label]="
                      'promo.switch_' + (row.isOn ? 'off' : 'on') | translate: { name: row.name }
                    "
                    (change)="toggle.checked = row.isOn; switched.emit(row)"
                  />
                </td>
                <td class="actions">
                  <span class="name">
                    <button
                      matIconButton
                      type="button"
                      [attr.aria-label]="'edit_one' | translate: { name: row.name }"
                      (click)="edited.emit(row)"
                    >
                      <mat-icon svgIcon="edit" />
                    </button>
                    @if (!row.isOn || state === 'over') {
                      <button
                        matIconButton
                        type="button"
                        [attr.aria-label]="'delete_one' | translate: { name: row.name }"
                        (click)="removed.emit(row)"
                      >
                        <mat-icon svgIcon="delete" />
                      </button>
                    }
                  </span>
                </td>
              </tr>
            } @empty {
              <tr>
                <td colspan="5" class="muted">{{ none() | translate }}</td>
              </tr>
            }
          </tbody>
        </table>
      </div>
    }
  `,
  styles: `
    .name {
      display: flex;
      gap: 10px;
      align-items: center;
    }

    .pill {
      margin-inline-start: 6px;
    }

    small {
      display: block;
      font-size: 13.5px;
    }

    img {
      object-fit: cover;
      border-radius: 6px;
    }

    @media (width < 760px) {
      .wide-only {
        display: none;
      }

      .actions .name {
        flex-direction: column;
        gap: 0;
      }
    }

    @media (width >= 760px) {
      .narrow-only {
        display: none;
      }
    }
  `,
})
export class PromotionTable {
  readonly rows = input.required<Row[] | null>();
  readonly problem = input('');
  /** Keys of the language files: the head of the second column, and what an empty list says. */
  readonly worth = input('promo.worth');
  readonly none = input.required<string>();

  readonly again = output();
  readonly edited = output<Row>();
  readonly switched = output<Row>();
  readonly removed = output<Row>();

  protected readonly stateOf = stateOf;
  protected readonly colours = COLOURS;
}
