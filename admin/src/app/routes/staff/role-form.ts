import { Component, computed, inject, input, linkedSignal, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatCheckboxModule } from '@angular/material/checkbox';
import { MatIconModule } from '@angular/material/icon';
import { RouterLink } from '@angular/router';
import { MessageService } from '@core/message.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { SwitchListApi } from '@shared/switch-list.api';
import { PermissionGroup, grouped, textKey } from './permission-groups';
import { Role } from './roles';

/** What the people of one role may do. */
@Component({
  selector: 'app-role-form',
  imports: [
    MatButtonModule,
    MatCheckboxModule,
    MatIconModule,
    RouterLink,
    TranslatePipe,
    LoadProblem,
  ],
  template: `
    <div class="toolbar">
      <a matButton routerLink="/staff/roles">
        <mat-icon svgIcon="arrow_back" />
        {{ 'staff.roles' | translate }}
      </a>
      <strong>{{ name() }}</strong>
    </div>
    @if (problem()) {
      <app-load-problem [text]="problem()" (again)="loaded.reload()" />
    } @else if (!loaded.hasValue()) {
      <p class="muted" role="status">{{ 'loading' | translate }}</p>
    } @else if (!saved()) {
      <p class="muted">{{ 'staff.no_such_role' | translate }}</p>
    } @else {
      <p class="muted">{{ 'staff.role_about' | translate }}</p>
      <div class="groups">
        @for (group of groups(); track group.title) {
          <section class="card">
            <mat-checkbox
              class="all"
              [checked]="chosenOf(group) === group.permissions.length"
              [indeterminate]="chosenOf(group) > 0 && chosenOf(group) < group.permissions.length"
              (change)="set(group.permissions, $event.checked)"
            >
              {{ group.title | translate }}
              ({{ chosenOf(group) }}/{{ group.permissions.length }})
            </mat-checkbox>
            @for (one of group.permissions; track one) {
              <mat-checkbox [checked]="chosen().has(one)" (change)="set([one], $event.checked)">
                {{ textOf(one) }}
              </mat-checkbox>
            }
          </section>
        }
      </div>
      <div class="save">
        <button
          matButton="filled"
          type="button"
          [disabled]="busy() || !hasChanges()"
          (click)="save()"
        >
          {{ (busy() ? 'form.saving' : 'form.save') | translate }}
        </button>
      </div>
    }
  `,
  styles: `
    strong {
      overflow-wrap: anywhere;
    }

    .groups {
      columns: 320px;
      column-gap: var(--gap);
    }

    .card {
      display: grid;
      margin-bottom: var(--gap);
      break-inside: avoid;
    }

    .all {
      --mat-checkbox-label-text-weight: 600;
    }

    .save {
      position: sticky;
      bottom: 0;
      display: flex;
      justify-content: flex-end;
      padding: 12px 0;
    }
  `,
})
export class RoleForm {
  private readonly api = inject(SwitchListApi);
  private readonly messages = inject(MessageService);
  private readonly translate = inject(TranslateService);

  /** From the address. */
  readonly name = input.required<string>();

  protected readonly loaded = resource({
    loader: () =>
      Promise.all([
        this.api.get<{ name: string; description: string }[]>('permissions'),
        this.api.get<Role[]>('roles'),
      ]),
  });
  protected readonly problem = problemOfResource(this.loaded);
  protected readonly groups = computed(() =>
    this.loaded.hasValue() ? grouped(this.loaded.value()[0].map(x => x.name)) : []
  );
  protected readonly saved = linkedSignal(() => {
    const role = this.loaded.hasValue()
      ? this.loaded.value()[1].find(x => x.name === this.name())
      : null;
    return role ? new Set(role.permissions) : null;
  });
  protected readonly chosen = linkedSignal<ReadonlySet<string>>(() => this.saved() ?? new Set());
  protected readonly busy = signal(false);

  hasChanges = () => {
    const before = this.saved();
    const now = this.chosen();
    return !!before && (before.size !== now.size || [...now].some(x => !before.has(x)));
  };

  protected chosenOf = (group: PermissionGroup) =>
    group.permissions.filter(x => this.chosen().has(x)).length;

  /** In the words of the API for one that it has and this panel does not know yet. */
  protected textOf(permission: string): string {
    const key = textKey(permission);
    const text = this.translate.instant(key);
    return text === key
      ? (this.loaded.value()?.[0].find(x => x.name === permission)?.description ?? permission)
      : text;
  }

  protected set(permissions: string[], may: boolean) {
    const next = new Set(this.chosen());
    for (const one of permissions)
      if (may) next.add(one);
      else next.delete(one);
    this.chosen.set(next);
  }

  protected async save() {
    const permissions = [...this.chosen()];
    this.busy.set(true);
    try {
      await this.api.save(`roles/${encodeURIComponent(this.name())}/permissions`, false, {
        permissions,
      });
      this.saved.set(new Set(permissions));
      this.messages.done('staff.role_saved');
    } catch {
      // The interceptor has shown and logged the error. The choices stay.
    }
    this.busy.set(false);
  }
}
