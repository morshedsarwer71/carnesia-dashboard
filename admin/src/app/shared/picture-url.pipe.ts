import { Pipe, PipeTransform, inject } from '@angular/core';
import { APP_CONFIG } from '@core/config';

/** The API stores `Images/name.webp`, or a whole address when pictures are kept in a storage service. */
@Pipe({ name: 'pictureUrl' })
export class PictureUrlPipe implements PipeTransform {
  private readonly apiUrl = inject(APP_CONFIG).apiUrl;

  transform(path: string): string {
    return /^https?:\/\//i.test(path) ? path : `${this.apiUrl}/${path.replace(/^[/\\]+/, '')}`;
  }
}
