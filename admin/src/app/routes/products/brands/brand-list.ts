import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { PictureUrlPipe } from '@shared/picture-url.pipe';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';
import { BrandLine, CatalogueApi } from '../catalogue.api';

@Component({
  selector: 'app-brand-list',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    PictureUrlPipe,
  ],
  templateUrl: './brand-list.html',
  styles: `
    .name {
      display: flex;
      gap: 10px;
      align-items: center;
    }

    img {
      object-fit: contain;
    }
  `,
})
export class BrandList {
  private readonly api = inject(CatalogueApi);
  private readonly records = inject(Records);
  private readonly confirm = inject(Confirm);
  private readonly messages = inject(MessageService);

  protected readonly text = signal('');
  protected readonly brands = resource({ loader: this.api.brands });
  protected readonly problem = problemOfResource(this.brands);
  protected readonly found = computed(() => {
    const word = this.text().trim().toLowerCase();
    return (this.brands.hasValue() ? this.brands.value() : []).filter(x =>
      x.name.toLowerCase().includes(word)
    );
  });

  protected async edit(brand: BrandLine | null) {
    const saved = await this.records.edit({
      title: brand ? 'brand.edit' : 'brand.add',
      fields: [
        { key: 'name', label: 'brand.name', required: true, maxLength: 150 },
        { key: 'description', label: 'brand.description', kind: 'long' },
        { key: 'logo', label: 'brand.logo', kind: 'picture', path: brand?.logoUrl },
        { key: 'picture', label: 'brand.picture', kind: 'picture', path: brand?.imageUrl },
        { key: 'isPublished', label: 'brand.published', kind: 'switch' },
        { key: 'isTop', label: 'brand.top', kind: 'switch' },
      ],
      value: {
        name: brand?.name ?? '',
        description: brand?.description ?? '',
        isPublished: brand?.isPublished ?? true,
        isTop: brand?.isTop ?? false,
        logo: null as string | null,
        picture: null as string | null,
      },
      save: values => (brand ? this.api.changeBrand(brand.id, values) : this.api.addBrand(values)),
    });
    if (saved) this.done('brand.saved');
  }

  protected async remove(brand: BrandLine) {
    const ask = { text: 'brand.ask_delete', params: { name: brand.name }, yes: 'delete' };
    if (!(await firstValueFrom(this.confirm.ask(ask)))) return;
    try {
      await this.api.removeBrand(brand.id);
      this.done('brand.deleted');
    } catch {
      // The interceptor has shown and logged the error.
    }
  }

  private done(text: string) {
    this.messages.done(text);
    this.brands.reload();
  }
}
