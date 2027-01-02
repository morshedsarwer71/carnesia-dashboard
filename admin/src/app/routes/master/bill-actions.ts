import { Service, inject } from '@angular/core';
import { Confirm } from '@shared/confirm';
import { MerchantBill } from '@shared/merchant-plan';
import { Records } from '@shared/record-dialog';
import { firstValueFrom } from 'rxjs';
import { MasterApi } from './master.api';

const today = () => new Date(Date.now() + 6 * 3_600_000).toISOString().slice(0, 10);

/** What can be done with a bill. Each answers true when something changed. */
@Service()
export class BillActions {
  private readonly api = inject(MasterApi);
  private readonly records = inject(Records);
  private readonly confirm = inject(Confirm);

  pay = (bill: MerchantBill) =>
    this.records.edit({
      title: 'master.pay',
      fields: [
        { key: 'day', label: 'master.paid_on', kind: 'day', required: true },
        { key: 'reference', label: 'master.reference', maxLength: 200 },
      ],
      value: { day: today(), reference: '' },
      save: x => this.api.pay(bill.id, x),
    });

  unpay = (bill: MerchantBill) =>
    this.ask('master.ask_unpay', 'master.unpay', bill, () => this.api.unpay(bill.id));
  remove = (bill: MerchantBill) =>
    this.ask('master.ask_remove', 'delete', bill, () => this.api.remove(bill.id));

  private async ask(text: string, yes: string, bill: MerchantBill, work: () => Promise<unknown>) {
    const params = { name: bill.merchantName };
    if (!(await firstValueFrom(this.confirm.ask({ text, yes, params })))) return false;
    return work().then(
      () => true,
      // The interceptor has shown the error
      () => false
    );
  }
}
