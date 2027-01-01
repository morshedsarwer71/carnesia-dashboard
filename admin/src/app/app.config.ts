import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
  provideZonelessChangeDetection,
} from '@angular/core';
import {
  TitleStrategy,
  provideRouter,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
} from '@angular/router';
import { apiInterceptor, errorInterceptor } from '@core/api.interceptors';
import { APP_CONFIG, AppConfig } from '@core/config';
import { provideIcons } from '@core/icons';
import { PageTitle } from '@core/page-title';
import { reloadAfterUpdate } from '@core/reload-after-update';
import { StartupService } from '@core/startup.service';
import { provideTranslateService } from '@ngx-translate/core';
import { provideTranslateHttpLoader } from '@ngx-translate/http-loader';
import { routes } from './app.routes';

export const createAppConfig = (config: AppConfig): ApplicationConfig => ({
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideZonelessChangeDetection(),
    { provide: APP_CONFIG, useValue: config },
    provideHttpClient(withInterceptors([errorInterceptor, apiInterceptor])),
    provideTranslateService({
      loader: provideTranslateHttpLoader({ prefix: 'i18n/', suffix: '.json' }),
    }),
    provideIcons(),
    provideAppInitializer(() => inject(StartupService).load()),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled' }),
      withNavigationErrorHandler(reloadAfterUpdate)
    ),
    { provide: TitleStrategy, useExisting: PageTitle },
  ],
});
