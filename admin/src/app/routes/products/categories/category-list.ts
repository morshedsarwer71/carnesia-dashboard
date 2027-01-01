import { Component, computed, inject, resource } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatIconModule } from '@angular/material/icon';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';
import { CatalogueApi, Category } from '../catalogue.api';

const LEVELS = 3;

/** The tree of categories, one row under the other. */
@Component({
  selector: 'app-category-list',
  imports: [MatButtonModule, MatIconModule, TranslatePipe, LoadProblem, PictureUrlPipe],
  templateUrl: './category-list.html',
  styles: `
    .name {
      display: flex;
      gap: 10px;
      align-items: center;
    }

    img {
      object-fit: cover;
      border-radius: min(var(--radius), 8px);
    }
  `,
})
export class CategoryList {
  private readonly api = inject(CatalogueApi);
  private readonly records = inject(Records);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  protected readonly tree = resource({ loader: this.api.categories });
  protected readonly problem = problemOfResource(this.tree);
  protected readonly rows = computed(() =>
    this.tree.hasValue()
      ? this.tree
          .value()
          .flatMap(x => [
            { category: x, level: 1 },
            ...x.children.flatMap(y => [
              { category: y, level: 2 },
              ...y.children.map(z => ({ category: z, level: LEVELS })),
            ]),
          ])
      : []
  );
  protected readonly lastLevel = LEVELS;

  protected async add(under: Category | null) {
    const saved = await this.records.edit({
      title: under ? 'category.add_under' : 'category.add',
      params: { name: under?.name },
      fields: [
        { key: 'name', label: 'category.name', required: true, maxLength: 100 },
        ...(under ? [] : [{ key: 'picture', label: 'category.picture', kind: 'picture' } as const]),
      ],
      value: { name: '', picture: null as string | null },
      save: values => this.api.addCategory({ ...values, parentId: under?.id ?? null }),
    });
    if (saved) this.done('category.saved');
  }

  protected async edit(category: Category, level: number) {
    const saved = await this.records.edit({
      title: 'category.edit',
      fields: [
        { key: 'name', label: 'category.name', required: true, maxLength: 100 },
        ...(level > 1
          ? []
          : [
              {
                key: 'picture',
                label: 'category.picture',
                kind: 'picture',
                path: category.imageUrl,
              } as const,
            ]),
      ],
      value: { name: category.name, picture: null as string | null },
      save: values => this.api.changeCategory(category.id, values),
    });
    if (saved) this.done('category.saved');
  }

  protected async remove(category: Category) {
    const ask = { text: 'category.ask_delete', params: { name: category.name }, yes: 'delete' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return;
    try {
      await this.api.removeCategory(category.id);
      this.done('category.deleted');
    } catch {
      // The interceptor has shown and logged the error.
    }
  }

  private done(text: string) {
    this.messages.done(text);
    this.tree.reload();
  }
}
