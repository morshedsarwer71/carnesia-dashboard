import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';
import { Store } from '../warehouse/warehouse.models';

interface StaffLine {
  id: string;
  username: string;
  name: string;
  role: string;
  isActive: boolean;
  /** Where they work now. */
  storeId: number | null;
  /** An admin may work in every store, so nothing is chosen. */
  allStores: boolean;
  storeIds: number[];
}

const URL = '/api/v1/admin/staff-stores';

/** Who may work in which stores. */
@Component({
  selector: 'app-staff',
  imports: [MatFormFieldModule, MatInputModule, MatSelectModule, TranslatePipe, LoadProblem],
  template: `
    <p class="muted">{{ 'staff.about' | translate }}</p>
    <mat-form-field appearance="outline" subscriptSizing="dynamic">
      <mat-label>{{ 'staff.search' | translate }}</mat-label>
      <input #word matInput type="search" autocomplete="off" (input)="text.set(word.value)" />
    </mat-form-field>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="reload()" />
    } @else if (staff.hasValue() && stores.hasValue()) {
      <div class="people">
        @for (person of found(); track person.id) {
          <section class="card" [class.closed]="!person.isActive">
            <div>
              <strong>{{ person.name || person.username }}</strong>
              <p class="muted">
                {{ person.username }} · {{ person.role }}
                @if (!person.isActive) {
                  · {{ 'staff.closed' | translate }}
                }
              </p>
            </div>
            @if (person.allStores) {
              <p>{{ 'staff.all_stores' | translate }}</p>
            } @else {
              <mat-form-field appearance="outline" subscriptSizing="dynamic">
                <mat-label>{{ 'staff.stores' | translate }}</mat-label>
                <mat-select
                  #chosen
                  multiple
                  [value]="person.storeIds"
                  [disabled]="busy()"
                  (closed)="save(person, chosen.value)"
                >
                  @for (store of stores.value(); track store.storeId) {
                    <mat-option [value]="store.storeId">{{ store.storeName }}</mat-option>
                  }
                </mat-select>
              </mat-form-field>
              <p class="muted">
                {{ 'staff.now' | translate: { store: nameOf(person.storeId) } }}
              </p>
            }
          </section>
        } @empty {
          <p class="muted">{{ 'staff.none_found' | translate }}</p>
        }
      </div>
    } @else {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    }
  `,
  styles: `
    p {
      margin: 0;
    }

    .people {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: var(--gap);
      align-items: start;
    }

    .closed strong {
      color: var(--mut);
    }
  `,
})
export class Staff {
  private readonly http = inject(HttpClient);
  private readonly messages = inject(MessageService);
  private readonly me = inject(AuthService).user;

  protected readonly staff = httpResource<StaffLine[]>(() => URL);
  protected readonly stores = httpResource<Store[]>(() => '/api/v1/admin/stores');
  protected readonly problem = computed(() => {
    const error = this.staff.error() ?? this.stores.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly text = signal('');
  protected readonly found = computed(() => {
    const word = this.text().trim().toLowerCase();
    const all = this.staff.hasValue() ? this.staff.value() : [];
    return all.filter(x => `${x.name} ${x.username} ${x.role}`.toLowerCase().includes(word));
  });
  protected readonly busy = signal(false);

  protected nameOf = (id: number | null) =>
    (this.stores.hasValue() && this.stores.value().find(x => x.storeId === id)?.storeName) || '–';

  protected reload() {
    this.staff.reload();
    this.stores.reload();
  }

  protected async save(person: StaffLine, chosen: number[]) {
    const same =
      chosen.length === person.storeIds.length && chosen.every(x => person.storeIds.includes(x));
    if (same || this.busy()) return;
    this.busy.set(true);
    try {
      if (chosen.length) {
        await firstValueFrom(
          this.http.put(`${URL}/${person.id}`, { storeIds: chosen }, { responseType: 'text' })
        );
        this.messages.done('staff.saved', { name: person.name || person.username });
        // The stores to change between are in the header of this very page.
        if (person.username === this.me()?.username) location.reload();
      } else this.messages.done('staff.one_store');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.staff.reload();
  }
}
