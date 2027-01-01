import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { SwitchListApi } from '@shared/switch-list.api';

export interface Role {
  name: string;
  permissions: string[];
  /** How many people have it. */
  staff: number;
}

/** The roles of the shop. What each may do is on a page of its own. */
@Component({
  selector: 'app-roles',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslatePipe, LoadProblem],
  template: `
    <div class="toolbar">
      <span class="muted">{{ 'staff.roles_about' | translate }}</span>
      <span class="fill"></span>
      <button matButton="filled" type="button" [disabled]="!roles.hasValue()" (click)="add()">
        <mat-icon svgIcon="add" />
        {{ 'staff.add_role' | translate }}
      </button>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="roles.reload()" />
    } @else if (!roles.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else {
      <ul class="roles">
        @for (role of roles.value(); track role.name) {
          <li class="card">
            <a [routerLink]="[role.name]">{{ role.name }}</a>
            <span class="muted">
              {{
                'staff.role_counts'
                  | translate: { people: role.staff, permissions: role.permissions.length }
              }}
            </span>
            @if (role.staff === 0) {
              <button
                matIconButton
                type="button"
                [attr.aria-label]="'delete_one' | translate: { name: role.name }"
                (click)="remove(role)"
              >
                <mat-icon svgIcon="delete" />
              </button>
            }
          </li>
        } @empty {
          <li class="muted">{{ 'staff.no_role' | translate }}</li>
        }
      </ul>
    }
  `,
  styles: `
    .roles {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
      gap: var(--gap);
      margin: 0;
      padding: 0;
      list-style: none;
    }

    .card {
      position: relative;
      display: grid;
      gap: 4px;
      padding-right: 56px;
      overflow-wrap: anywhere;
    }

    a {
      font-weight: 600;
    }

    button[matIconButton] {
      position: absolute;
      top: 8px;
      right: 8px;
    }
  `,
})
export class Roles {
  private readonly api = inject(SwitchListApi);
  private readonly records = inject(Records);
  private readonly router = inject(Router);

  protected readonly roles = resource({ loader: () => this.api.get<Role[]>('roles') });
  protected readonly problem = problemOfResource(this.roles);
  private readonly choices = computed(() => [
    { value: '', label: 'staff.nothing_yet' },
    ...(this.roles.hasValue() ? this.roles.value() : []).map(x => ({
      value: x.name,
      name: x.name,
    })),
  ]);

  protected async add() {
    let made = '';
    const saved = await this.records.edit({
      title: 'staff.new_role',
      fields: [
        { key: 'name', label: 'staff.role_name', required: true, maxLength: 100 },
        {
          key: 'like',
          label: 'staff.same_as',
          hint: 'staff.same_as_hint',
          kind: 'choice',
          choices: this.choices(),
        },
      ],
      value: { name: '', like: '' },
      save: ({ name, like }) => {
        made = name;
        const permissions = this.roles.value()?.find(x => x.name === like)?.permissions;
        // Nearly every page reads these lists.
        return this.api.save('roles', true, { name, permissions: permissions ?? ['lists.view'] });
      },
    });
    if (saved) this.router.navigate(['/staff/roles', made]);
  }

  protected async remove(role: Role) {
    if (await this.api.remove(`roles/${encodeURIComponent(role.name)}`, role.name))
      this.roles.reload();
  }
}
