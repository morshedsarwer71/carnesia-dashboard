import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { TranslatePipe, TranslateService } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { SwitchListApi } from '@shared/switch-list.api';
import { ShownList, ShownRow } from './shown-list';
import { SECTION_KINDS, Section } from './website.models';

/** Groups of pictures on the home page and on the pages of campaigns. */
@Component({
  selector: 'app-sections',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatSelectModule,
    RouterLink,
    TranslatePipe,
    ShownList,
  ],
  template: `
    <div class="toolbar">
      <mat-form-field appearance="outline" subscriptSizing="dynamic">
        <mat-label>{{ 'site.section_kind' | translate }}</mat-label>
        <mat-select [value]="kind()" (valueChange)="kind.set($event)">
          @for (one of kinds; track one.key) {
            <mat-option [value]="one.key">{{ 'section.' + one.key | translate }}</mat-option>
          }
        </mat-select>
      </mat-form-field>
      <span class="fill"></span>
      <a matButton="filled" [routerLink]="['/website/sections', kind(), 'new']">
        <mat-icon svgIcon="add" />
        {{ 'site.add_section' | translate }}
      </a>
    </div>
    <app-shown-list
      none="site.empty"
      [rows]="rows()"
      [problem]="problem()"
      (again)="sections.reload()"
      (edited)="router.navigate(['/website/sections', kind(), $event.id])"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Sections {
  private readonly api = inject(SwitchListApi);
  private readonly auth = inject(AuthService);
  private readonly translate = inject(TranslateService);
  protected readonly router = inject(Router);

  protected readonly kinds = SECTION_KINDS.filter(x => this.auth.can(...x.permissions));
  protected readonly kind = signal(this.kinds[0].key);
  private readonly path = computed(() => `website/sections/${this.kind()}`);
  protected readonly sections = resource({
    params: () => this.path(),
    loader: ({ params }) => this.api.get<Section[]>(params),
  });
  protected readonly problem = problemOfResource(this.sections);
  protected readonly rows = computed(() =>
    this.sections.hasValue()
      ? this.sections.value().map(x => ({
          ...x,
          picture: x.tiles[0]?.picture,
          notes: [
            ...(x.targetName ? [x.targetName] : []),
            this.translate.instant('site.pictures', { count: x.tiles.length }),
            ...(x.onHome ? [this.translate.instant('campaign.home_mark')] : []),
          ],
        }))
      : null
  );

  protected async switch(row: ShownRow) {
    if (await this.api.switch(`${this.path()}/${row.id}`, !row.isShown)) this.sections.reload();
  }

  protected async remove(row: ShownRow) {
    if (await this.api.remove(`${this.path()}/${row.id}`, row.name)) this.sections.reload();
  }
}
