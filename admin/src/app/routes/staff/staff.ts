import { HttpClient, httpResource } from '@angular/common/http';
import { Component, computed, inject, signal } from '@angular/core';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { tooShort } from '@shared/password';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';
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
  firstName: string | null;
  lastName: string | null;
  phone: string | null;
  email: string | null;
  departmentId: number | null;
  designationId: number | null;
  team: string | null;
  jobDescription: string | null;
}

interface Named {
  id: number;
  name: string;
}

const URL = '/api/v1/admin/staff-stores';
const LOGINS = 'staff-users';

/** Who may log in, with which role and in which stores. */
@Component({
  selector: 'app-staff',
  imports: [
    MatButtonModule,
    MatIconModule,
    MatMenuModule,
    MatFormFieldModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    <p class="muted">{{ 'staff.about' | translate }}</p>
    <div class="toolbar">
      <mat-form-field class="fill" appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'staff.search' | translate }}</mat-label>
        <input #word matInput type="search" autocomplete="off" (input)="text.set(word.value)" />
      </mat-form-field>
      <button matButton="filled" type="button" [disabled]="busy()" (click)="edit(null)">
        <mat-icon svgIcon="add" />
        {{ 'staff.add' | translate }}
      </button>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="reload()" />
    } @else if (staff.hasValue() && stores.hasValue()) {
      <div class="people">
        @for (person of found(); track person.id) {
          <section class="card" [class.closed]="!person.isActive">
            <div class="who">
              <strong>{{ person.name || person.username }}</strong>
              <p class="muted">
                {{ person.username }} · {{ person.role }}
                @if (!person.isActive) {
                  · {{ 'staff.closed' | translate }}
                }
              </p>
              <p class="muted">{{ person.phone }}</p>
              <!-- Only an admin changes an admin. -->
              @if (isAdmin() || person.role !== 'Admin') {
                <button
                  matIconButton
                  type="button"
                  [disabled]="busy()"
                  [matMenuTriggerFor]="more"
                  [attr.aria-label]="
                    'edit_one' | translate: { name: person.name || person.username }
                  "
                >
                  <mat-icon svgIcon="more_vert" />
                </button>
                <mat-menu #more="matMenu">
                  <button mat-menu-item type="button" (click)="edit(person)">
                    {{ 'staff.edit' | translate }}
                  </button>
                  @if (isAdmin() && person.username !== me()?.username) {
                    <button mat-menu-item type="button" (click)="setPassword(person)">
                      {{ 'staff.new_password' | translate }}
                    </button>
                  }
                  @if (person.username !== me()?.username) {
                    <button mat-menu-item type="button" (click)="setActive(person)">
                      {{ (person.isActive ? 'staff.close' : 'staff.open') | translate }}
                    </button>
                  }
                </mat-menu>
              }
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

    .toolbar {
      margin: 12px 0;
    }

    .who {
      position: relative;
      padding-right: 44px;
      overflow-wrap: anywhere;
    }

    .who button {
      position: absolute;
      top: -8px;
      right: -8px;
    }

    .closed strong {
      color: var(--mut);
    }
  `,
})
export class Staff {
  private readonly http = inject(HttpClient);
  private readonly messages = inject(MessageService);
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly confirm = inject(Confirm);
  protected readonly me = inject(AuthService).user;
  protected readonly isAdmin = inject(AuthService).isAdmin;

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
    return all.filter(x =>
      `${x.name} ${x.username} ${x.role} ${x.phone}`.toLowerCase().includes(word)
    );
  });
  protected readonly busy = signal(false);

  protected nameOf = (id: number | null) =>
    (this.stores.hasValue() && this.stores.value().find(x => x.storeId === id)?.storeName) || '–';

  protected reload() {
    this.staff.reload();
    this.stores.reload();
  }

  /** Changes a login, or makes one. */
  protected async edit(person: StaffLine | null) {
    if (this.busy()) return;
    this.busy.set(true);
    let lists: [string[], Named[], Named[]];
    try {
      lists = await Promise.all([
        this.api.get<string[]>('staff-roles'),
        this.api.get<Named[]>('departments'),
        this.api.get<Named[]>('designations'),
      ]);
    } catch (err) {
      return this.messages.error(err);
    } finally {
      this.busy.set(false);
    }
    const [roles, departments, designations] = lists;
    const choices = (rows: Named[]) => [
      { value: null, label: 'staff.none' },
      ...rows.map(x => ({ value: x.id, name: x.name })),
    ];
    const stores = this.stores.hasValue() ? this.stores.value() : [];
    const saved = await this.records.edit({
      title: person ? 'staff.edit' : 'staff.add',
      fields: [
        { key: 'firstName', label: 'staff.first_name', required: true, maxLength: 100 },
        { key: 'lastName', label: 'staff.last_name', required: true, maxLength: 100 },
        { key: 'phoneNumber', label: 'staff.phone', required: true, maxLength: 30 },
        { key: 'email', label: 'staff.email', required: true, maxLength: 200 },
        {
          key: 'username',
          label: 'login.username',
          hint: 'staff.username_hint',
          required: true,
          maxLength: 50,
          when: () => !person,
        },
        {
          key: 'password',
          label: 'login.password',
          hint: 'staff.password_hint',
          kind: 'password',
          required: true,
          when: () => !person,
        },
        {
          key: 'roleType',
          label: 'profile.role',
          kind: 'choice',
          required: true,
          choices: roles
            .filter(x => x !== 'Admin' || this.isAdmin())
            .map(x => ({ value: x, name: x })),
        },
        {
          key: 'storeId',
          label: 'profile.store',
          kind: 'choice',
          required: true,
          choices: stores.map(x => ({ value: x.storeId, name: x.storeName })),
        },
        {
          key: 'departmentId',
          label: 'staff.department',
          kind: 'choice',
          choices: choices(departments),
          when: () => departments.length > 0,
        },
        {
          key: 'designationId',
          label: 'staff.designation',
          kind: 'choice',
          choices: choices(designations),
          when: () => designations.length > 0,
        },
        { key: 'team', label: 'staff.team', maxLength: 100 },
        { key: 'jobDescription', label: 'staff.work', kind: 'long' },
      ],
      value: {
        firstName: person?.firstName ?? '',
        lastName: person?.lastName ?? '',
        phoneNumber: person?.phone ?? '',
        email: person?.email ?? '',
        username: '',
        password: '',
        roleType: person?.role ?? '',
        storeId: person ? person.storeId : stores.length === 1 ? stores[0].storeId : null,
        departmentId: person?.departmentId ?? null,
        designationId: person?.designationId ?? null,
        team: person?.team ?? '',
        jobDescription: person?.jobDescription ?? '',
      },
      check: x => (person ? null : tooShort(x.password)),
      save: ({ username, password, ...x }) =>
        this.api.save(
          LOGINS,
          !person,
          person ? { ...x, userID: person.id } : { ...x, username, password }
        ),
    });
    if (!saved) return;
    this.messages.done(person ? 'promo.saved' : 'staff.added');
    // Their own name and store are in the header of this very page.
    if (person && person.username === this.me()?.username) location.reload();
    this.staff.reload();
  }

  protected async setPassword(person: StaffLine) {
    const saved = await this.records.edit({
      title: 'staff.password_of',
      params: { name: person.name || person.username },
      fields: [
        {
          key: 'password',
          label: 'staff.new_password',
          hint: 'staff.password_hint',
          kind: 'password',
          required: true,
        },
      ],
      value: { password: '' },
      check: x => tooShort(x.password),
      save: body =>
        firstValueFrom(
          this.http.put(
            `/api/v1/admin/${LOGINS}/${encodeURIComponent(person.username)}/password`,
            body,
            { responseType: 'text' }
          )
        ),
    });
    if (saved) this.messages.done('staff.password_saved');
  }

  protected async setActive(person: StaffLine) {
    const ask = {
      text: 'staff.ask_close',
      params: { name: person.name || person.username },
      yes: 'staff.close',
    };
    if (this.busy() || (person.isActive && !(await firstValueFrom(this.confirm.ask(ask))))) return;
    this.busy.set(true);
    try {
      await this.api.save(`${LOGINS}/${person.id}/active`, false, { active: !person.isActive });
      this.messages.done('promo.saved');
    } catch {
      // The interceptor has shown and logged the error.
    }
    this.busy.set(false);
    this.staff.reload();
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
