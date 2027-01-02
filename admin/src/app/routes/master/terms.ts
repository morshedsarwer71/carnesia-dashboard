import { Fees, SHOP_MODULES, USAGE_KINDS } from '@shared/merchant-plan';
import { Field } from '@shared/record-dialog';

/** What a form for fees holds: one number for each thing that can cost something. */
export type TermValues = Record<string, unknown> & { modules: string[] };

const price = { kind: 'number', min: 0, max: 10_000_000 } as const;

/** The fees as fields. A module asks for its price only while it is chosen. */
export const feeFields = (shown: (x: TermValues) => boolean = () => true): Field<TermValues>[] => [
  { key: 'monthly', label: 'plan.monthly', ...price, when: shown },
  ...SHOP_MODULES.map(module => ({
    key: `module:${module}`,
    label: `plan.module_${module}`,
    ...price,
    hint: 'plan.per_month',
    when: (x: TermValues) => shown(x) && x.modules.includes(module),
  })),
  ...USAGE_KINDS.map(kind => ({
    key: `unit:${kind}`,
    label: `plan.unit_${kind}`,
    ...price,
    hint: 'plan.per_unit',
    when: shown,
  })),
];

export const MODULES_FIELD: Field<TermValues> = {
  key: 'modules',
  label: 'master.modules',
  kind: 'choices',
  hint: 'master.modules_hint',
  choices: SHOP_MODULES.map(value => ({ value, label: `plan.module_${value}` })),
};

export const feesToForm = (fees: Fees): Record<string, unknown> => ({
  monthly: fees.monthly,
  ...Object.fromEntries(SHOP_MODULES.map(x => [`module:${x}`, fees.modules[x] ?? 0])),
  ...Object.fromEntries(USAGE_KINDS.map(x => [`unit:${x}`, fees.units[x] ?? 0])),
});

/** Of a module that is not chosen the price stays, so that it is there when it is chosen again. */
export function feesOfForm(values: Record<string, unknown>): Fees {
  const pick = (kind: string, names: string[]) =>
    Object.fromEntries(
      names.map(x => [x, Number(values[`${kind}:${x}`]) || 0] as const).filter(x => x[1] > 0)
    );
  return {
    monthly: Number(values['monthly']) || 0,
    modules: pick('module', SHOP_MODULES),
    units: pick('unit', USAGE_KINDS),
  };
}
