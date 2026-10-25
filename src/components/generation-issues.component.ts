import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { StoreService } from '../services/store.service';

@Component({
  selector: 'app-generation-issues',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    @if (store.runtimeGenerationError()) {
      <p class="ui-alert ui-alert-error" role="alert">{{ store.runtimeGenerationError() }}</p>
    }
    @if (store.generationErrors().length > 0) {
      <div class="ui-alert ui-alert-error" role="alert">
        <p class="font-semibold">{{ i18n.t('validationIssues.sections.errors', { count: store.generationErrors().length }) }}</p>
        <ul class="list-disc space-y-1 pl-5">@for (message of store.generationErrors(); track $index) { <li>{{ message }}</li> }</ul>
      </div>
    }
    @if (store.generationWarnings().length > 0) {
      <div class="ui-alert ui-alert-warning" role="status">
        <p class="font-semibold">{{ i18n.t('validationIssues.sections.warnings', { count: store.generationWarnings().length }) }}</p>
        <ul class="list-disc space-y-1 pl-5">@for (message of store.generationWarnings(); track $index) { <li>{{ message }}</li> }</ul>
      </div>
    }
    @if (store.generationReport()?.keptPreviousSql) {
      <p class="ui-alert ui-alert-warning previous-sql" role="status">{{ i18n.t('generation.previousSql') }}</p>
    }
  `
})
export class GenerationIssuesComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
}
