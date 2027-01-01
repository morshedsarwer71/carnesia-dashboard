import { Pipe, PipeTransform } from '@angular/core';

const format = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 2 });

/** 125000 becomes ৳1,25,000. */
@Pipe({ name: 'taka' })
export class TakaPipe implements PipeTransform {
  transform(amount: number | null | undefined): string {
    return amount == null ? '' : `৳${format.format(amount)}`;
  }
}
