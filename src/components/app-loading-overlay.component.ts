import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { LoadingService } from '../services/loading.service';

@Component({
  selector: 'app-loading-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading.state().active) {
      <div
        class="loading-backdrop"
        role="status"
        aria-live="polite"
        aria-busy="true"
      >
        <div class="loading-panel">
          <div class="flex items-start gap-4">
            <div class="loading-forge-spinner shrink-0" aria-hidden="true"></div>
            <div class="min-w-0 flex-1">
              <p class="text-base font-bold text-[var(--app-text)]">{{ i18n.t(loading.state().titleKey) }}</p>
              <p class="mt-1 text-sm text-[var(--app-text-muted)]">{{ i18n.t(loading.state().messageKey) }}</p>
              
              <!-- Feixe de fluxo térmico animado -->
              <div class="mt-4 h-1.5 w-full overflow-hidden rounded-full bg-[var(--app-surface-muted)]">
                <div class="h-full w-2/3 animate-[pulse_1s_ease-in-out_infinite] rounded-full bg-gradient-to-r from-[var(--app-primary)] to-orange-500"></div>
              </div>
            </div>
          </div>
        </div>
      </div>
    }
  `
})
export class AppLoadingOverlayComponent {
  i18n = inject(I18nService);
  loading = inject(LoadingService);
}
