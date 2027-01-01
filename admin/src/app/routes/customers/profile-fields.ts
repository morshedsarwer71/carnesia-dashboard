import { Field } from '@shared/record-dialog';

export interface CustomerProfile {
  name: string;
  phone: string;
  email: string;
  address: string;
}

export const PROFILE_FIELDS: Field<CustomerProfile>[] = [
  { key: 'name', label: 'customer.name', required: true, maxLength: 150 },
  { key: 'phone', label: 'pos.phone', required: true, maxLength: 20 },
  { key: 'email', label: 'customer.email', maxLength: 200 },
  { key: 'address', label: 'customer.address', kind: 'long', maxLength: 500 },
];

/** The API takes no empty e-mail address. */
export const toSave = (profile: CustomerProfile) => ({ ...profile, email: profile.email || null });
