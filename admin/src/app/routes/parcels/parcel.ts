import { DatePipe, NgTemplateOutlet } from '@angular/common';
import {
  Component,
  computed,
  effect,
  inject,
  input,
  resource,
  signal,
  untracked,
} from '@angular/core';
import {
  AbstractControl,
  NonNullableFormBuilder,
  ReactiveFormsModule,
  Validators,
} from '@angular/forms';
import { MatButtonModule } from '@angular/material/button';
import { MatFormFieldModule } from '@angular/material/form-field';
import { MatIconModule } from '@angular/material/icon';
import { MatInputModule } from '@angular/material/input';
import { MatSelectModule } from '@angular/material/select';
import { Router, RouterLink } from '@angular/router';
import { AuthService } from '@core/auth.service';
import { MessageService } from '@core/message.service';
import { TranslatePipe } from '@ngx-translate/core';
import { Confirm } from '@shared/confirm';
import { LoadProblem } from '@shared/load-problem';
import { problemOfResource } from '@shared/loaded';
import { Records } from '@shared/record-dialog';
import { shrinkPicture } from '@shared/shrink-picture';
import { TakaPipe } from '@shared/taka.pipe';
import { firstValueFrom } from 'rxjs';
import { CourierChoice, courierName } from './couriers';
import { ParcelPhoto } from './parcel-photo';
import { ParcelsApi } from './parcels.api';
import { BY_HAND, Doubt, ParcelForm, ParcelStep, colourOf } from './parcels.models';
import { mobile, taka } from './phone';

const isMobile = (control: AbstractControl<string>) =>
  !control.value.trim() || mobile(control.value) ? null : { mobile: true };
const isAmount = (control: AbstractControl<string>) =>
  taka(control.value) === null ? { amount: true } : null;

/** One parcel: the photo beside what was read from it, and one button that sends it to the courier. */
@Component({
  selector: 'app-parcel',
  imports: [
    DatePipe,
    NgTemplateOutlet,
    ReactiveFormsModule,
    RouterLink,
    MatButtonModule,
    MatFormFieldModule,
    MatIconModule,
    MatInputModule,
    MatSelectModule,
    TranslatePipe,
    LoadProblem,
    TakaPipe,
    ParcelPhoto,
  ],
  templateUrl: './parcel.html',
  styleUrls: ['../../shared/details.scss', './parcel.scss'],
})
export class ParcelPage {
  private readonly api = inject(ParcelsApi);
  private readonly router = inject(Router);
  private readonly messages = inject(MessageService);
  private readonly confirm = inject(Confirm);
  private readonly records = inject(Records);
  private readonly auth = inject(AuthService);
  protected readonly couriers = inject(CourierChoice);

  /** From the address. `new` is one that is typed in. */
  readonly id = input.required<string>();
  protected readonly isNew = computed(() => this.id() === 'new');
  protected readonly data = resource({
    params: () => (this.isNew() ? undefined : Number(this.id())),
    loader: ({ params }) => this.api.one(params),
  });
  protected readonly problem = problemOfResource(this.data);
  protected readonly details = computed(() => (this.data.hasValue() ? this.data.value() : null));
  protected readonly parcel = computed(() => this.details()?.parcel ?? null);
  protected readonly isOpen = computed(
    () => this.auth.can('parcels.book') && (this.isNew() || this.parcel()?.status === 'draft')
  );
  protected readonly canSet = this.auth.can('parcels.status');
  protected readonly canMoney = this.auth.can('parcels.money');
  protected readonly colour = colourOf;
  protected readonly nameOf = courierName;
  protected readonly busy = signal(false);

  protected readonly form = inject(NonNullableFormBuilder).group({
    phoneNumber: ['', [Validators.required, isMobile]],
    secondPhone: ['', isMobile],
    name: '',
    address: ['', [Validators.required, Validators.minLength(10), Validators.maxLength(220)]],
    toCollect: ['', isAmount],
    product: '',
    note: '',
    orderNumber: '',
    weight: '',
  });

  constructor() {
    effect(onCleanup => {
      const parcel = this.parcel();
      if (!parcel) return untracked(() => this.isNew() && this.form.reset());
      if (parcel.status === 'reading' || parcel.status === 'booking') {
        const timer = setTimeout(() => this.data.reload(), 2000);
        return onCleanup(() => clearTimeout(timer));
      }
      this.form.reset({
        phoneNumber: parcel.phoneNumber,
        secondPhone: parcel.secondPhone ?? '',
        name: parcel.name,
        address: parcel.address,
        toCollect: parcel.toCollect?.toString() ?? '',
        product: parcel.product ?? '',
        note: parcel.note ?? '',
        orderNumber: parcel.orderNumber ?? '',
        weight: parcel.source !== 'typed' && parcel.weight === 0.5 ? '' : String(parcel.weight),
      });
      // What is missing shows at once, without a tap into each field
      if (parcel.status === 'draft') this.form.markAllAsTouched();
    });
  }

  protected doubtsOf = (field: Doubt['field']) =>
    this.parcel()?.doubts.filter(x => x.field === field) ?? [];

  /** One of the versions that were read is right. */
  protected take(field: Doubt['field'], text: string) {
    const control = { phone: 'phoneNumber', cod: 'toCollect', address: 'address' } as const;
    this.form.controls[control[field]].setValue(text);
  }

  private read(): ParcelForm {
    const x = this.form.getRawValue();
    return {
      name: x.name,
      phoneNumber: mobile(x.phoneNumber) ?? x.phoneNumber,
      secondPhone: mobile(x.secondPhone),
      address: x.address,
      toCollect: taka(x.toCollect),
      product: x.product || null,
      note: x.note || null,
      orderNumber: x.orderNumber || null,
      quantity: this.parcel()?.quantity ?? 1,
      weight: Number(x.weight) || null,
    };
  }

  private async save(): Promise<number> {
    if (this.isNew()) return this.api.typeIn(this.read());
    const id = Number(this.id());
    await this.api.change(id, this.read());
    return id;
  }

  protected saveOnly = () =>
    this.work(async () => {
      const id = await this.save();
      this.messages.done('parcel.saved');
      if (this.isNew()) await this.router.navigate(['/parcels/list', id], { replaceUrl: true });
    });

  /** The one tap: what was compared is saved and goes to the courier. */
  protected async send() {
    this.form.markAllAsTouched();
    const courier = this.couriers.key();
    if (this.form.invalid || !courier) return;
    await this.work(async () => {
      const wasNew = this.isNew();
      const id = await this.save();
      // From here on it is there, so a second tap must not make another one
      if (wasNew) await this.router.navigate(['/parcels/list', id], { replaceUrl: true });
      let answer = await this.api.book(id, courier, false);
      if (answer.result === 'twice') {
        const twin = answer.twins.at(0);
        const sure = twin
          ? await this.sure('parcel.ask_twice', 'parcel.send_anyway', {
              name: twin.name,
              amount: twin.toCollect ?? 0,
              number: twin.consignmentId ?? '—',
            })
          : await this.sure('parcel.ask_has_order', 'parcel.send_anyway', { order: answer.order });
        if (!sure) return;
        answer = await this.api.book(id, courier, true);
      }
      if (answer.result === 'booked')
        this.messages.done('parcel.sent', { number: answer.consignmentId });
    });
  }

  protected next = () =>
    this.work(async () => {
      const id = await this.api.nextDraft(Number(this.id()));
      await this.router.navigate(id ? ['/parcels/list', id] : ['/parcels/list']);
    });

  protected async remove() {
    if (!(await this.sure('parcel.ask_delete', 'delete'))) return;
    await this.work(async () => {
      await this.api.remove(Number(this.id()));
      await this.router.navigate(['/parcels/list']);
    });
  }

  /** A courier's refusal is a problem too, and reading changes nothing about it. */
  protected canReadAgain = () =>
    !!this.parcel()?.problem && this.details()!.readings.some(x => !x.isRead);

  protected readAgain = () => this.work(() => this.api.readAgain(Number(this.id())));

  protected async addPhoto(box: HTMLInputElement) {
    const file = box.files?.[0];
    box.value = '';
    if (file)
      await this.work(async () =>
        this.api.addPhoto(Number(this.id()), await shrinkPicture(file, 'paper'))
      );
  }

  /** The answer of the courier was lost, and a person has looked in his panel. */
  protected async settle(isThere: boolean) {
    if (!isThere) {
      if (await this.sure('parcel.ask_not_there', 'parcel.not_there', this.names()))
        await this.work(() => this.api.settle(Number(this.id()), null));
      return;
    }
    const saved = await this.records.edit({
      title: 'parcel.is_there',
      fields: [
        { key: 'consignmentId', label: 'parcel.consignment', required: true, maxLength: 50 },
      ],
      value: { consignmentId: '' },
      save: x => this.api.settle(Number(this.id()), x.consignmentId),
    });
    if (saved) this.data.reload();
  }

  protected async setStep() {
    const parcel = this.parcel()!;
    const saved = await this.records.edit({
      title: 'parcel.set_status',
      fields: [
        {
          key: 'status',
          label: 'parcel.status',
          kind: 'choice',
          required: true,
          choices: BY_HAND.map(x => ({ value: x, label: 'parcel.step_' + x })),
        },
        {
          key: 'collected',
          label: 'parcel.collected',
          kind: 'number',
          min: 0,
          max: 500000,
          when: x => x.status === 'partly-delivered' || x.status === 'delivered',
        },
        { key: 'reason', label: 'parcel.reason', maxLength: 200 },
      ],
      value: {
        status: parcel.status as ParcelStep,
        collected: parcel.collected ?? parcel.toCollect,
        reason: '',
      },
      check: x =>
        x.status === 'partly-delivered' && x.collected === null ? 'parcel.need_collected' : null,
      save: x =>
        this.api.setStep(parcel.id, {
          ...x,
          collected: ['delivered', 'partly-delivered'].includes(x.status) ? x.collected : null,
        }),
    });
    if (saved) this.data.reload();
  }

  protected async changeMoney() {
    const { id, ...parcel } = this.parcel()!;
    const number = (key: string, min = 0) => ({
      key,
      label: 'parcel.' + key.replace(/[A-Z]/g, x => '_' + x.toLowerCase()),
      kind: 'number' as const,
      min,
      max: 500000,
    });
    const value = {
      collected: parcel.collected,
      deliveryCharge: parcel.deliveryCharge as number | null,
      codCharge: parcel.codCharge as number | null,
      returnCharge: parcel.returnCharge as number | null,
      otherCharge: parcel.otherCharge as number | null,
    };
    const saved = await this.records.edit({
      title: 'parcel.change_money',
      fields: [
        number('collected'),
        number('deliveryCharge'),
        number('codCharge'),
        number('returnCharge'),
        number('otherCharge', -500000),
      ] as never,
      value,
      save: x => this.api.changeMoney(id, x),
    });
    if (saved) this.data.reload();
  }

  protected names = () => ({ courier: courierName(this.parcel()?.courier ?? null) });

  protected receiveBack = () =>
    this.work(async () => {
      await this.api.receiveBack(Number(this.id()));
      this.messages.done('parcel.is_back');
    });

  private sure = (text: string, yes: string, params = {}) =>
    firstValueFrom(this.confirm.ask({ text, yes, params }));

  private async work(what: () => Promise<unknown>) {
    if (this.busy()) return;
    this.busy.set(true);
    try {
      await what();
    } catch {
      // The interceptor has shown and logged the error. What was typed stays when nothing was saved.
      this.busy.set(false);
      return;
    }
    this.busy.set(false);
    if (!this.isNew()) this.data.reload();
  }
}
