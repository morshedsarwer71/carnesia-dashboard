import { TestBed } from '@angular/core/testing';
import { provideTranslateService } from '@ngx-translate/core';
import { SettingsService } from './settings.service';

describe('SettingsService', () => {
  const create = () => {
    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideTranslateService()] });
    return TestBed.inject(SettingsService);
  };

  beforeEach(() => localStorage.clear());

  it('remembers the style of each user', () => {
    const settings = create();
    settings.useFor('rima');
    settings.set({ style: 'soft', mode: 'dark' });
    settings.useFor('Karim');
    expect(settings.style()).toBe('clean');
    settings.useFor('Rima');
    expect(settings.style()).toBe('soft');

    const afterReload = create();
    expect([afterReload.style(), afterReload.mode()]).toEqual(['soft', 'dark']);
  });

  it('puts the style on the page and the menu on top only in the ledger', () => {
    const settings = create();
    settings.useFor('rima');
    settings.set({ style: 'ledger' });
    TestBed.tick();
    expect(document.documentElement.dataset['style']).toBe('ledger');
    expect(settings.menuOnTop()).toBe(true);
  });

  it('starts with the first style when what is stored makes no sense', () => {
    localStorage.setItem('admin-settings:', '{"style":"old-name"}');
    expect(create().style()).toBe('clean');
    localStorage.setItem('admin-settings:', 'broken');
    expect(create().style()).toBe('clean');
  });
});
