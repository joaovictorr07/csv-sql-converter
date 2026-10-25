import { Injectable, signal } from '@angular/core';
import { LoadingConfig, LoadingState } from '../types/loading';

@Injectable({
  providedIn: 'root'
})
export class LoadingService {
  private timerId: ReturnType<typeof setTimeout> | null = null;

  state = signal<LoadingState>({
    active: false,
    context: null,
    titleKey: '',
    messageKey: ''
  });

  show(config: LoadingConfig) {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.state.set({
      active: true,
      ...config
    });
  }

  hide() {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }
    this.state.update((current) => ({
      ...current,
      active: false,
      context: null,
      titleKey: '',
      messageKey: ''
    }));
  }

  async track<T>(config: LoadingConfig, task: () => Promise<T>): Promise<T> {
    if (this.timerId) {
      clearTimeout(this.timerId);
      this.timerId = null;
    }

    // Debounce de 250ms para evitar efeito estroboscópico em operações rápidas
    this.timerId = setTimeout(() => {
      this.state.set({
        active: true,
        ...config
      });
      this.timerId = null;
    }, 250);

    try {
      return await task();
    } finally {
      this.hide();
    }
  }
}
