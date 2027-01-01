import { formatDate } from '@angular/common';
import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { Router, RouterLink } from '@angular/router';
import { TranslatePipe } from '@ngx-translate/core';
import { problemOfResource } from '@shared/loaded';
import { SwitchListApi } from '@shared/switch-list.api';
import { ShownList, ShownRow } from './shown-list';

export interface Post {
  id: number;
  title: string;
  imageUrl: string | null;
  isShown: boolean;
  createdAt: string;
}

@Component({
  selector: 'app-blog',
  imports: [MatButtonModule, MatIconModule, RouterLink, TranslatePipe, ShownList],
  template: `
    <div class="toolbar">
      <span class="fill"></span>
      <a matButton="filled" routerLink="/website/blog/new">
        <mat-icon svgIcon="add" />
        {{ 'site.add_post' | translate }}
      </a>
    </div>
    <app-shown-list
      none="site.empty"
      [rows]="rows()"
      [problem]="problem()"
      (again)="posts.reload()"
      (edited)="router.navigate(['/website/blog', $event.id])"
      (switched)="switch($event)"
      (removed)="remove($event)"
    />
  `,
})
export class Blog {
  private readonly api = inject(SwitchListApi);
  protected readonly router = inject(Router);

  protected readonly posts = resource({ loader: () => this.api.get<Post[]>('website/blog') });
  protected readonly problem = problemOfResource(this.posts);
  protected readonly rows = computed(() =>
    this.posts.hasValue()
      ? this.posts.value().map(x => ({
          id: x.id,
          name: x.title,
          picture: x.imageUrl,
          isShown: x.isShown,
          notes: [formatDate(x.createdAt, 'dd/MM/yyyy', 'en')],
        }))
      : null
  );

  protected async switch(row: ShownRow) {
    if (await this.api.switch(`website/blog/${row.id}`, !row.isShown)) this.posts.reload();
  }

  protected async remove(row: ShownRow) {
    if (await this.api.remove(`website/blog/${row.id}`, row.name)) this.posts.reload();
  }
}
