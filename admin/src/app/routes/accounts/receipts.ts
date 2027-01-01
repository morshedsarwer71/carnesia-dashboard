import { Service, inject } from '@angular/core';
import { MessageService } from '@core/message.service';
import { Field, Records } from '@shared/record-dialog';
import { today } from '../reports/period';
import { AccountsApi, Choice, Receipt } from './accounts.api';

const options = (list: Choice[]) => list.map(x => ({ value: x.id, name: x.name }));
const only = (list: Choice[]) => (list.length === 1 ? list[0].id : null);

/** What is wrong with a receipt for so much money, as a key of the language files. */
export function wrongWith(receipt: Receipt, open: number): string | null {
  const sum = receipt.received + receipt.charge;
  if (sum > open + 0.001) return 'money.too_much';
  return sum > 0 || open === 0 ? null : 'money.no_amount';
}

/** Asks how money came in, and what was kept back on the way. */
@Service()
export class Receipts {
  private readonly api = inject(AccountsApi);
  private readonly records = inject(Records);
  private readonly messages = inject(MessageService);

  /** True when it was saved. */
  async ask(title: string, open: number, save: (x: Receipt) => Promise<unknown>): Promise<boolean> {
    let choices;
    try {
      choices = await this.api.choices();
    } catch {
      // The interceptor has shown and logged the error.
      return false;
    }
    if (!choices.banks.length || !choices.paymentMethods.length) {
      this.messages.done('money.lists_first');
      return false;
    }
    const fields: Field<Receipt>[] = [
      { key: 'received', label: 'money.received', kind: 'number', required: true, min: 0 },
      {
        key: 'charge',
        label: 'money.charge',
        hint: 'money.charge_hint',
        kind: 'number',
        required: true,
        min: 0,
      },
      {
        key: 'chargeTypeId',
        label: 'money.charge_type',
        kind: 'choice',
        required: true,
        choices: options(choices.chargeTypes),
        when: x => x.charge > 0,
      },
      {
        key: 'bankId',
        label: 'money.bank',
        kind: 'choice',
        required: true,
        choices: options(choices.banks),
      },
      {
        key: 'paymentMethodId',
        label: 'money.method',
        kind: 'choice',
        required: true,
        choices: options(choices.paymentMethods),
      },
      { key: 'day', label: 'money.day', kind: 'day', required: true },
      { key: 'reference', label: 'pos.reference', maxLength: 100 },
      { key: 'note', label: 'money.note', kind: 'long', maxLength: 500 },
    ];
    return this.records.edit({
      title,
      fields,
      value: {
        received: open,
        charge: 0,
        chargeTypeId: only(choices.chargeTypes),
        bankId: only(choices.banks),
        paymentMethodId: only(choices.paymentMethods),
        day: today(),
        reference: '',
        note: '',
      },
      check: x => wrongWith(x, open),
      save,
    });
  }
}
