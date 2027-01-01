import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { firstValueFrom } from 'rxjs';
import { WarehouseApi } from '../warehouse.api';
import { Vendor } from '../warehouse.models';
import { VendorForm } from './vendor-form';

/** Whom the company buys from. There are few, so the search needs no call. */
@Component({
  selector: 'app-vendor-list',
  imports: [
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
  ],
  templateUrl: './vendor-list.html',
})
export class VendorList {
  private readonly api = inject(WarehouseApi);
  private readonly auth = inject(AuthService);
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);

  protected readonly canAdd = this.auth.can('vendors.create');
  protected readonly canEdit = this.auth.can('vendors.edit');
  protected readonly text = signal('');
  protected readonly vendors = resource({ loader: this.api.vendors });
  protected readonly problem = computed(() => {
    const error = this.vendors.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly found = computed(() => {
    const word = this.text().trim().toLowerCase();
    const all = this.vendors.hasValue() ? this.vendors.value() : [];
    return all.filter(x =>
      [x.name, x.initial, x.phoneNumber, x.managerName].some(y => y?.toLowerCase().includes(word))
    );
  });

  protected async edit(vendor: Vendor | null) {
    const open = this.dialog.open<VendorForm, Vendor | null, string>(VendorForm, {
      data: vendor,
      width: '620px',
    });
    const name = await firstValueFrom(open.afterClosed());
    if (!name) return;
    this.messages.done('vendor.saved', { name });
    this.vendors.reload();
  }
}
