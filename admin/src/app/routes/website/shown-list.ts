import { Component, input, output } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatSlideToggleModule } from '@angular/material/slide-toggle';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PictureUrlPipe } from '@shared/picture-url.pipe';

export interface ShownRow {
  id: number;
  name: string;
  /** Small lines below the name, already translated. */
  notes: string[];
  picture?: string | null;
  isShown: boolean;
}

/** Things on the website, each with a switch that shows or hides it. */
@Component({
  selector: 'app-shown-list',
  imports: [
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
      <ul>
        @for (row of rows(); track row.id) {
          <li class="card">
            @if (row.picture; as picture) {
              <img [src]="picture | pictureUrl" alt="" loading="lazy" />
            }
            <div class="what">
              <strong>{{ row.name }}</strong>
              @for (note of row.notes; track $index) {
                <small class="muted">{{ note }}</small>
              }
            </div>
            <div class="do">
              <mat-slide-toggle
                #toggle
                [checked]="row.isShown"
                [aria-label]="
                  'site.' + (row.isShown ? 'hide' : 'show') | translate: { name: row.name }
                "
                (change)="toggle.checked = row.isShown; switched.emit(row)"
              >
                {{ 'product.' + (row.isShown ? 'shown' : 'hidden') | translate }}
              </mat-slide-toggle>
              <span class="fill"></span>
              <button
                matIconButton
                type="button"
                [attr.aria-label]="'edit_one' | translate: { name: row.name }"
                (click)="edited.emit(row)"
              >
                <mat-icon svgIcon="edit" />
              </button>
              @if (!row.isShown) {
                <button
                  matIconButton
                  type="button"
                  [attr.aria-label]="'delete_one' | translate: { name: row.name }"
                  (click)="removed.emit(row)"
                >
                  <mat-icon svgIcon="delete" />
                </button>
              }
            </div>
          </li>
        } @empty {
          <li class="muted">{{ none() | translate }}</li>
        }
      </ul>
    }
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: var(--gap);
      padding: 0;
      margin: 0;
      list-style: none;
    }

    .card {
      grid-template-rows: auto 1fr auto;
      gap: 10px;
    }

    .what {
      grid-row: 2;
      min-width: 0;
      overflow-wrap: anywhere;
    }

    small {
      display: block;
      font-size: 13.5px;
    }

    img {
      width: 100%;
      height: 130px;
      object-fit: contain;
      background: var(--tile);
      border-radius: min(var(--radius), 8px);
    }

    .do {
      display: flex;
      grid-row: 3;
      align-items: center;
      min-height: 48px;
    }
  `,
})
export class ShownList {
  readonly rows = input.required<ShownRow[] | null>();
  readonly problem = input('');
  /** What an empty list says, as a key of the language files. */
  readonly none = input.required<string>();

  readonly again = output();
  readonly edited = output<ShownRow>();
  readonly switched = output<ShownRow>();
  readonly removed = output<ShownRow>();
}
