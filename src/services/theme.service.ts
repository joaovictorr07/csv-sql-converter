import { Injectable, signal } from '@angular/core';

export type ThemeMode = 'dark' | 'light';

@Injectable({
  providedIn: 'root'
})
export class ThemeService {
  private readonly storageKey = 'csv_sql_foundry_theme';

  readonly theme = signal<ThemeMode>(this.detectInitialTheme());

  constructor() {
    this.applyThemeToDom(this.theme());
  }

  toggleTheme() {
    const next: ThemeMode = this.theme() === 'dark' ? 'light' : 'dark';
    this.setTheme(next);
  }

  setTheme(mode: ThemeMode) {
    this.theme.set(mode);
    this.applyThemeToDom(mode);
    try {
      localStorage.setItem(this.storageKey, mode);
    } catch {
      // Ignora erro de localStorage
    }
  }

  private detectInitialTheme(): ThemeMode {
    try {
      const stored = localStorage.getItem(this.storageKey);
      if (stored === 'dark' || stored === 'light') {
        return stored;
      }
    } catch {
      // Ignora erro
    }

    if (typeof window !== 'undefined' && window.matchMedia) {
      if (window.matchMedia('(prefers-color-scheme: light)').matches) {
        return 'light';
      }
    }

    return 'dark';
  }

  private applyThemeToDom(mode: ThemeMode) {
    if (typeof document === 'undefined') return;

    const root = document.documentElement;
    root.setAttribute('data-theme', mode);
    if (mode === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }
}
