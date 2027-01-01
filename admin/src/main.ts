import { bootstrapApplication } from '@angular/platform-browser';
import { App } from './app/app';
import { createAppConfig } from './app/app.config';
import { loadConfig } from '@core/config';

loadConfig()
  .then(config => bootstrapApplication(App, createAppConfig(config)))
  .catch(err => {
    console.error(err);
    const boot = document.querySelector('.boot');
    if (boot) boot.textContent = 'The page could not start. Please reload it.';
  });
