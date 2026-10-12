import '@angular/compiler';
import { Injector } from '@angular/core';
import { beforeEach, describe, expect, it } from 'vitest';
import { ThemeService } from './theme.service';

describe('ThemeService', () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.classList.remove('dark');
  });

  it('initializes and toggles theme state', () => {
    const injector = Injector.create({
      providers: [ThemeService]
    });

    const service = injector.get(ThemeService);
    expect(['dark', 'light']).toContain(service.theme());

    const initial = service.theme();
    service.toggleTheme();
    expect(service.theme()).toBe(initial === 'dark' ? 'light' : 'dark');

    service.setTheme('dark');
    expect(service.theme()).toBe('dark');
  });
});
