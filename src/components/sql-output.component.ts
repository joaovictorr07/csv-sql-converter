import { ChangeDetectionStrategy, Component, DestroyRef, computed, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { PipelineStepService } from '../services/pipeline-step.service';
import { StoreService } from '../services/store.service';
import { SQL_OPERATIONS } from '../types/sql-operation';
import { GenerationIssuesComponent } from './generation-issues.component';

@Component({
  selector: 'app-sql-output',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [GenerationIssuesComponent],
  template: `
    <div class="stage-top">
      <div>
        <h2 id="step-3-heading" tabindex="-1" class="stage-heading">{{ i18n.t('workbench.resultTitle') }}</h2>
        <p class="stage-description">{{ i18n.t('workbench.resultDescription') }}</p></div>
      <button type="button" class="ui-secondary-button" [disabled]="store.isGenerating() || store.tables().length === 0" (click)="pipeline.goToStep(2)">← {{ i18n.t('pipeline.step2') }}</button>
    </div>
    @if (confirmed()) {
      <div class="completion-status" role="status">{{ i18n.t('generation.complete') }}</div>
    }
    @if (store.generationErrors().length > 0 || store.runtimeGenerationError() || store.generationWarnings().length > 0) {
      <section id="step-3-issues" tabindex="-1" class="generation-issues" [attr.aria-label]="i18n.t('validationIssues.summary')">
        <app-generation-issues></app-generation-issues>
      </section>
    }
    <div class="result-layout">
      <div class="result-script">
        @if (store.generatedSql()) {
          <section class="ui-code-panel" [attr.aria-label]="i18n.t('generation.scriptLabel')">
            <header class="ui-code-header">
              <span class="code-file-name">{{ downloadFileName() }}</span>
              <div class="code-actions">
                <button type="button" class="ui-code-copy" [class.is-copied]="copied()" [disabled]="store.isGenerating()" (click)="copyToClipboard()">{{ i18n.t('generation.copy') }}</button>
                <button type="button" class="ui-code-download" [class.is-downloaded]="downloaded()" [disabled]="store.isGenerating()" (click)="downloadSql()">{{ i18n.t('generation.download') }}</button>
              </div>
            </header>
            <div class="ui-code-content custom-scrollbar" tabindex="0" role="region" [attr.aria-label]="i18n.t('generation.scriptLabel')">
              <pre><code>{{ store.generatedSql() }}</code></pre>
            </div>
          </section>
          <p class="output-feedback" role="status">{{ copied() ? i18n.t('generation.copied') : downloaded() ? i18n.t('generation.downloaded') : '' }}</p>
          @if (copyError()) { <p class="ui-alert ui-alert-error" role="alert">{{ i18n.t('generation.copyError') }}</p> }
          @if (downloadError()) { <p class="ui-alert ui-alert-error" role="alert">{{ i18n.t('generation.downloadError') }}</p> }
        } @else {
          <div class="empty-output"><h3>{{ i18n.t('generation.noScriptYet') }}</h3><p>{{ i18n.t('generation.noScriptHint') }}</p></div>
        }
      </div>
      <aside class="result-tools">
        <fieldset class="configuration-fields operation-toolbar" [disabled]="store.isGenerating()">
          <div class="operation-row">
            <h3 class="field-label">{{ i18n.t('generation.sqlOperation') }}</h3>
            <div class="ui-segmented" role="group" [attr.aria-label]="i18n.t('generation.sqlOperation')">
              @for (operation of sqlOperations; track operation) {
                <button type="button" class="ui-segmented-button" [class.is-active]="store.sqlOperation() === operation"
                  [attr.aria-pressed]="store.sqlOperation() === operation" (click)="store.setOperation(operation)">{{ operation }}</button>
              }
            </div>
          </div>
          @if (store.sqlOperation() === 'INSERT') {
            <label class="operation-detail">
              <input class="ui-checkbox" type="checkbox" [checked]="store.includeCreateTable()" (change)="store.setIncludeCreateTable($any($event.target).checked)" />
              <span>{{ i18n.t('generation.includeCreateTable') }}</span>
            </label>
          }
          @if (store.sqlOperation() === 'UPDATE' || store.sqlOperation() === 'DELETE') { <p class="operation-detail">{{ i18n.t('generation.primaryKeyNote') }}</p> }
          <button type="button" class="ui-primary-button" [disabled]="store.tables().length === 0 || store.isGenerating()" (click)="onGenerate()">{{ store.isGenerating() ? i18n.t('generation.generating') : i18n.t('generation.generateSql') }} <span aria-hidden="true">→</span></button>
        </fieldset>
        <dl class="result-metrics">
          <div><dt>{{ i18n.t('generation.telemetryRows') }}</dt><dd>{{ totalRows() }}</dd><p>{{ i18n.t('generation.currentConfig') }}</p></div>
          <div><dt>{{ i18n.t('generation.telemetrySize') }}</dt><dd>{{ sqlSizeFormatted() }}</dd><p>{{ i18n.t('generation.displayedScript') }}</p></div>
          <div><dt>{{ i18n.t('generation.telemetryWorker') }}</dt><dd>{{ store.lastGenerationDurationMs() !== null ? store.lastGenerationDurationMs() + ' ms' : '—' }}</dd><p>{{ i18n.t('generation.lastMeasuredAttempt') }}</p></div>
        </dl>
      </aside>
    </div>
  `
})
export class SqlOutputComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
  pipeline = inject(PipelineStepService);
  readonly sqlOperations = SQL_OPERATIONS;
  private destroyRef = inject(DestroyRef);
  confirmed = input(false);
  generateRequested = output<void>();
  copied = signal(false);
  downloaded = signal(false);
  copyError = signal(false);
  downloadError = signal(false);
  private feedbackTimer: ReturnType<typeof setTimeout> | null = null;

  totalRows = computed(() => this.store.tables().reduce((acc, table) => acc + (table.selected ? table.data.length : 0), 0));
  sqlSizeBytes = computed(() => new TextEncoder().encode(this.store.generatedSql()).length);
  sqlSizeFormatted = computed(() => {
    const bytes = this.sqlSizeBytes();
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  });
  downloadFileName = computed(() => {
    const table = this.store.tables().find(t => t.selected);
    return table ? `${table.sqlTableName || table.name}.sql` : 'output.sql';
  });

  constructor() {
    this.destroyRef.onDestroy(() => { if (this.feedbackTimer !== null) clearTimeout(this.feedbackTimer); });
  }

  onGenerate() {
    this.resetFeedback();
    this.generateRequested.emit();
  }

  async copyToClipboard() {
    if (this.store.isGenerating() || !this.store.generatedSql()) return;
    this.resetFeedback();
    try {
      await navigator.clipboard.writeText(this.store.generatedSql());
      if (this.destroyRef.destroyed) return;
      this.copied.set(true);
      this.clearFeedbackLater();
    } catch {
      if (!this.destroyRef.destroyed) this.copyError.set(true);
    }
  }

  downloadSql() {
    if (this.store.isGenerating() || !this.store.generatedSql()) return;
    this.resetFeedback();
    let url: string | null = null;
    try {
      url = URL.createObjectURL(new Blob([this.store.generatedSql()], { type: 'text/sql;charset=utf-8;' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = this.downloadFileName();
      link.click();
      this.downloaded.set(true);
      this.clearFeedbackLater();
    } catch {
      this.downloadError.set(true);
    } finally {
      if (url !== null) URL.revokeObjectURL(url);
    }
  }

  private resetFeedback() {
    if (this.feedbackTimer !== null) clearTimeout(this.feedbackTimer);
    this.copied.set(false);
    this.downloaded.set(false);
    this.copyError.set(false);
    this.downloadError.set(false);
  }

  private clearFeedbackLater() {
    this.feedbackTimer = setTimeout(() => this.resetFeedback(), 2200);
  }
}
