import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { LoadingService } from '../services/loading.service';

@Component({
  selector: 'app-loading-overlay',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (loading.state().active) {
      <div class="loading-backdrop">
        <section class="loading-panel" role="status" aria-live="polite" aria-busy="true"
          tabindex="-1" data-loading-focus [attr.aria-label]="i18n.t(loading.state().titleKey)">
          <p class="eyebrow">CSV → SQL</p>
          <h2>{{ i18n.t(loading.state().titleKey) }}</h2>
          <p>{{ i18n.t(loading.state().messageKey) }}</p>
          <div class="activity-track" aria-hidden="true"><span></span></div>
        </section>
      </div>
    }
  `
})
export class AppLoadingOverlayComponent {
  i18n = inject(I18nService);
  loading = inject(LoadingService);
}
