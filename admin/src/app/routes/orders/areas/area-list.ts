import { Component, computed, inject, resource, signal } from '@angular/core';
import { MatButtonModule } from '@angular/material/button';
import { MatDialog } from '@angular/material/dialog';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { LoadProblem } from '@shared/load-problem';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { OrdersApi } from '../orders.api';
import { Area } from '../orders.models';
import { AreaForm } from './area-form';

/** Where the shop delivers, and for how much. */
@Component({
  selector: 'app-area-list',
  imports: [
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
  ],
  templateUrl: './area-list.html',
})
export class AreaList {
  private readonly api = inject(OrdersApi);
  private readonly dialog = inject(MatDialog);
  private readonly messages = inject(MessageService);

  protected readonly canEdit = inject(AuthService).can('zones.edit');
  protected readonly text = signal('');
  protected readonly areas = resource({ loader: this.api.areas });
  protected readonly problem = computed(() => {
    const error = this.areas.error();
    return error ? this.messages.textOf(error.cause ?? error) : '';
  });
  protected readonly found = computed(() => {
    const word = this.text().trim().toLowerCase();
    const all = this.areas.hasValue() ? this.areas.value() : [];
    return all.filter(x => [x.zone, x.district].some(y => y.toLowerCase().includes(word)));
  });

  protected async edit(area: Area | null) {
    const open = this.dialog.open<AreaForm, Area | null, string>(AreaForm, {
      data: area,
      width: '560px',
    });
    const name = await firstValueFrom(open.afterClosed());
    if (!name) return;
    this.messages.done('area.saved', { name });
    this.areas.reload();
  }
}
