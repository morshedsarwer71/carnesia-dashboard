import { Resource, computed, inject } from '@angular/core';
import { MessageService } from '@core/message.service';

/** What is wrong with a resource, in words. Call it where a component is created. */
export function problemOfResource(resource: Resource<unknown>) {
  const messages = inject(MessageService);
  return computed(() => {
    const error = resource.error();
    return error ? messages.textOf(error.cause ?? error) : '';
  });
}
