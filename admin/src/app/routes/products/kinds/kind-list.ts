import { Component, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { firstValueFrom } from 'rxjs';
import { CatalogueApi } from '../catalogue.api';
import { KindForm } from './kind-form';
import { ProductKind } from './kind.models';

/** The kinds of products that the shop sells, such as books, and the fields of each. */
@Component({
  selector: 'app-kind-list',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, LoadProblem],
  template: `
    <div class="toolbar">
      <p class="muted">{{ 'kind.about' | translate }}</p>
      <span class="fill"></span>
      <button matButton="filled" type="button" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'kind.add' | translate }}
      </button>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="kinds.reload()" />
    } @else if (!kinds.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      <div class="cards">
        @for (kind of kinds.value(); track kind.id) {
          <section class="card">
            <div class="head">
              <h2>{{ kind.name }}</h2>
              <button
                matIconButton
                type="button"
                [attr.aria-label]="'edit_one' | translate: { name: kind.name }"
                (click)="edit(kind)"
              >
                <mat-icon svgIcon="edit" />
              </button>
              @if (!kind.products) {
                <button
                  matIconButton
                  type="button"
                  [attr.aria-label]="'delete_one' | translate: { name: kind.name }"
                  (click)="remove(kind)"
                >
                  <mat-icon svgIcon="delete" />
                </button>
              }
            </div>
            <p class="muted">{{ 'kind.products' | translate: { count: kind.products } }}</p>
            <ul>
              @for (field of kind.fields; track field.key) {
                <li>
                  {{ field.name }}
                  @if (field.required) {
                    <span class="pill" [style.--k]="'var(--c2)'">
                      {{ 'kind.required' | translate }}
                    </span>
                  }
                </li>
              }
            </ul>
          </section>
        } @empty {
          <div class="empty">
            <mat-icon svgIcon="sell" />
            <p>{{ 'kind.none_yet' | translate }}</p>
          </div>
        }
      </div>
    }
  `,
  styles: `
    .cards {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 280px), 1fr));
      gap: 16px;
    }

    .empty {
      grid-column: 1 / -1;
    }

    .head {
      display: flex;
      align-items: center;

      h2 {
        flex: 1;
        margin: 0;
      }
    }

    ul {
      display: grid;
      gap: 6px;
      padding: 0;
      margin: 12px 0 0;
      list-style: none;
    }

    li {
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
    }
  `,
})
export class KindList {
  private readonly api = inject(CatalogueApi);
  private readonly dialog = inject(MatDialog);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  protected readonly kinds = resource({ loader: this.api.kinds });
  protected readonly problem = problemOfResource(this.kinds);

  protected async edit(kind: ProductKind | null) {
    const open = this.dialog.open<KindForm, ProductKind | null, boolean>(KindForm, {
      data: kind,
      width: '720px',
      maxWidth: '96vw',
    });
    if (await firstValueFrom(open.afterClosed())) this.done('kind.saved');
  }

  protected async remove(kind: ProductKind) {
    const ask = { text: 'kind.ask_delete', params: { name: kind.name }, yes: 'delete' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return;
    try {
      await this.api.removeKind(kind.id);
      this.done('kind.deleted');
    } catch {
      // The interceptor has shown and logged the error.
    }
  }

  private done(text: string) {
    this.messages.done(text);
    this.kinds.reload();
  }
}
