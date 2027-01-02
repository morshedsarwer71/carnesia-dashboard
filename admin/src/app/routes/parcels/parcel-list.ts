import { DatePipe } from '@angular/common';
import { Component, computed, effect, inject, input, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatPaginatorIntl, MatPaginatorModule } from '@angular/material/paginator';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { PagedList, asPage, asPageSize, asText } from '@shared/paged-list';
import { PaginatorTexts } from '@shared/paginator-texts';
import { TakaPipe } from '@shared/taka.pipe';
import { CourierChoice, courierName } from './couriers';
import { ParcelIntake } from './parcel-intake';
import { ParcelsApi } from './parcels.api';
import { GROUPS, GROUP_NAMES, Group, ParcelLine, colourOf, countOf } from './parcels.models';

const LOOK_AGAIN = 2500;

/** All courier parcels, and above them the place where new ones go in. */
@Component({
  selector: 'app-parcel-list',
  imports: [
    DatePipe,
    RouterLink,
    MatButtonModule,
    MatCheckboxModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatPaginatorModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
    ParcelIntake,
  ],
  providers: [{ provide: MatPaginatorIntl, useClass: PaginatorTexts }],
  template: `
    @if (canConnect && couriers.isKnown() && !couriers.key()) {
      <section class="card connect" role="status">
        <p>{{ 'parcel.connect_first' | translate }}</p>
        <a matButton="filled" routerLink="/parcels/courier">
          {{ 'parcel.connect_now' | translate }}
        </a>
      </section>
    }
    @if (canBook) {
      <app-parcel-intake (taken)="reload()" />
    }

    <nav class="tabs" [attr.aria-label]="'parcel.status' | translate">
      @for (name of groups; track name) {
        <a
          [routerLink]="[]"
          [queryParams]="{ group: name === 'todo' ? null : name }"
          [class.on]="group() === name && !only()"
          [attr.aria-current]="group() === name && !only() ? 'true' : null"
        >
          {{ 'parcel.group_' + name | translate }}
          @if (steps(); as steps) {
            <span class="muted">{{ count(name, steps) }}</span>
          }
        </a>
      }
    </nav>

    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic" class="search">
        <mat-icon matPrefix svgIcon="search" />
        <input
          #box
          matInput
          type="search"
          [attr.aria-label]="'parcel.find' | translate"
          [placeholder]="'parcel.find' | translate"
          [value]="text()"
          (input)="list.search(box.value)"
        />
      </mat-form-field>
      @if (summary.hasValue()) {
        @if (summary.value().silent) {
          <a matButton [routerLink]="[]" [queryParams]="{ only: 'silent' }">
            {{ 'parcel.silent' | translate: { count: summary.value().silent } }}
          </a>
        }
        @if (summary.value().backAtCourier) {
          <a matButton [routerLink]="[]" [queryParams]="{ only: 'not-back' }">
            {{ 'parcel.not_back' | translate: { count: summary.value().backAtCourier } }}
          </a>
        }
      }
    </div>

    @if (chosen().size) {
      <div class="toolbar card" role="status">
        <strong>{{ 'parcel.chosen' | translate: { count: chosen().size } }}</strong>
        <button matButton="filled" type="button" [disabled]="!canPrint()" (click)="print()">
          <mat-icon svgIcon="print" />
          {{ 'parcel.labels' | translate }}
        </button>
        @if (canJoin()) {
          <button matButton="outlined" type="button" (click)="join()">
            <mat-icon svgIcon="link" />
            {{ 'parcel.join' | translate }}
          </button>
        }
        <button matButton type="button" (click)="chosen.set(none)">
          {{ 'cancel' | translate }}
        </button>
      </div>
    }

    @if (list.problem()) {
      <app-load-problem [text]="list.problem()" (again)="list.reload()" />
    } @else if (list.empty()) {
      <div class="empty">
        <mat-icon svgIcon="send" />
        <p>
          {{
            (text() || only() || group() !== 'todo' ? 'parcel.none' : 'parcel.none_todo')
              | translate
          }}
        </p>
      </div>
    } @else {
      <div class="table-box" [attr.aria-busy]="list.loading()">
        <table class="table">
          <thead>
            <tr>
              <th class="tick"></th>
              <th>{{ 'order.customer' | translate }}</th>
              <th class="wide-only">{{ 'parcel.address' | translate }}</th>
              <th class="number">{{ 'parcel.to_collect' | translate }}</th>
              <th>{{ 'parcel.status' | translate }}</th>
            </tr>
          </thead>
          <tbody>
            @for (line of list.rows(); track line.id) {
              <tr>
                <td class="tick">
                  @if (line.consignmentId || (line.status === 'draft' && line.source === 'photo')) {
                    <mat-checkbox
                      [aria-label]="line.name || line.id.toString()"
                      [checked]="chosen().has(line.id)"
                      (change)="tick(line, $event.checked)"
                    />
                  }
                </td>
                <td>
                  <a [routerLink]="['/parcels/list', line.id]">
                    <strong>{{ line.name || ('parcel.no_name' | translate) }}</strong>
                  </a>
                  <br />
                  <span class="muted">{{ line.phoneNumber || '…' }}</span>
                  <br />
                  <span class="muted">{{ line.number }}</span>
                </td>
                <td class="wide-only address">{{ line.address }}</td>
                <td class="number">
                  {{ line.toCollect === null ? '?' : (line.toCollect | taka) }}
                </td>
                <td>
                  <span class="pill" [style.--k]="colour(line.status)">
                    {{ 'parcel.step_' + line.status | translate }}
                  </span>
                  @if (line.doubts.length || (line.problem && line.status !== 'problem')) {
                    <br />
                    <span class="look">{{ 'parcel.look' | translate }}</span>
                  }
                  @if (line.consignmentId) {
                    <br />
                    <span class="muted">{{ nameOf(line.courier) }} {{ line.consignmentId }}</span>
                  }
                  <br />
                  <span class="muted">
                    {{ line.newsAt ?? line.createdAt | date: 'dd/MM, h:mm a' }}
                  </span>
                </td>
              </tr>
            }
          </tbody>
        </table>
      </div>
      <mat-paginator
        [length]="list.total()"
        [pageIndex]="page() - 1"
        [pageSize]="size()"
        [pageSizeOptions]="[25, 50, 100]"
        (page)="list.turn($event)"
      />
    }
  `,
  styles: `
    .connect {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      align-items: center;
      justify-content: space-between;
    }

    .connect p {
      margin: 0;
    }

    .tick {
      width: 1px;
    }

    .address {
      max-width: 38ch;
    }

    a {
      color: inherit;
    }

    .look {
      font-size: 13.5px;
      color: var(--c3);
    }

    @media (width < 600px) {
      th,
      td {
        padding-inline: 6px;
      }

      th {
        white-space: normal;
      }

      td .muted {
        font-size: 12.5px;
      }
    }
  `,
})
export class ParcelList {
  private readonly api = inject(ParcelsApi);
  private readonly router = inject(Router);

  readonly group = input<Group, string | undefined>('todo', {
    transform: x => GROUP_NAMES.find(y => y === x) ?? 'todo',
  });
  /** From the address: `silent` or `not-back`, instead of a group. */
  readonly only = input('', { transform: asText });
  readonly text = input('', { transform: asText });
  readonly page = input(1, { transform: asPage });
  readonly size = input(25, { transform: asPageSize });

  protected readonly canBook = inject(AuthService).can('parcels.book');
  /** Only the merchant's admin gets to the page of the accounts. */
  protected readonly canConnect = inject(AuthService).isAdmin();
  protected readonly couriers = inject(CourierChoice);
  protected readonly nameOf = courierName;
  protected readonly groups = GROUP_NAMES;
  protected readonly count = countOf;
  protected readonly colour = colourOf;
  protected readonly none: ReadonlyMap<number, ParcelLine> = new Map();
  protected readonly chosen = signal(this.none);
  protected readonly summary = this.api.summary();
  protected readonly steps = computed(() =>
    this.summary.hasValue() ? this.summary.value().steps : null
  );
  protected readonly list = new PagedList(
    this.api.list(
      computed(() => ({
        page: this.page(),
        pageSize: this.size(),
        ...(this.text() && { search: this.text() }),
        ...(this.only()
          ? { [this.only() === 'silent' ? 'silent' : 'notBack']: true }
          : // A search looks everywhere, or the person thinks that the parcel is gone
            !this.text() && { status: GROUPS[this.group()].join(',') }),
      }))
    ),
    this.page,
    this.size
  );
  protected readonly canPrint = computed(() =>
    [...this.chosen().values()].every(x => x.consignmentId)
  );
  protected readonly canJoin = computed(
    () =>
      this.canBook &&
      this.chosen().size > 1 &&
      [...this.chosen().values()].every(x => x.status === 'draft')
  );

  constructor() {
    // What is read in the background appears by itself.
    effect(onCleanup => {
      if (!this.list.rows().some(x => x.status === 'reading' || x.status === 'booking')) return;
      const timer = setTimeout(() => this.reload(), LOOK_AGAIN);
      onCleanup(() => clearTimeout(timer));
    });
  }

  protected reload() {
    this.list.reload();
    this.summary.reload();
  }

  protected tick(line: ParcelLine, on: boolean) {
    const now = new Map(this.chosen());
    if (on) now.set(line.id, line);
    else now.delete(line.id);
    this.chosen.set(now);
  }

  protected print() {
    void this.router.navigate(['/print/parcels'], {
      queryParams: { ids: [...this.chosen().keys()].join(',') },
    });
  }

  protected async join() {
    try {
      await this.api.join([...this.chosen().keys()]);
      this.chosen.set(this.none);
      this.reload();
    } catch {
      // The interceptor has shown and logged the error.
    }
  }
}
