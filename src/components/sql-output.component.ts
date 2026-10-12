import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { PipelineStepService } from '../services/pipeline-step.service';
import { StoreService } from '../services/store.service';

@Component({
  selector: 'app-sql-output',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <!-- Barra Superior do Estágio -->
      <div class="flex items-center justify-between">
        <h2 class="step-heading">
          <span class="step-number">3</span>
          {{ i18n.t('pipeline.step3') }}
        </h2>

        <button
          type="button"
          class="ui-secondary-button"
          (click)="pipeline.goToStep(2)"
        >
          &larr; {{ i18n.t('pipeline.back') }}
        </button>
      </div>

      <div class="grid grid-cols-1 gap-8 lg:grid-cols-3">
        <!-- Coluna 1: Controles de Operação & Telemetria da Forja (1 col) -->
        <div class="space-y-6 lg:col-span-1">
          <div class="panel panel-padded space-y-5">
            <div>
              <p class="field-label">{{ i18n.t('generation.sqlOperation') }}</p>
              <div
                class="ui-segmented"
                role="group"
                [attr.aria-label]="i18n.t('generation.sqlOperation')"
              >
                <button
                  type="button"
                  class="ui-segmented-button"
                  [class.is-active]="store.sqlOperation() === 'INSERT'"
                  [attr.aria-pressed]="store.sqlOperation() === 'INSERT'"
                  (click)="store.setOperation('INSERT')"
                >{{ i18n.t('operations.INSERT') }}</button>
                <button
                  type="button"
                  class="ui-segmented-button"
                  [class.is-active]="store.sqlOperation() === 'UPDATE'"
                  [attr.aria-pressed]="store.sqlOperation() === 'UPDATE'"
                  (click)="store.setOperation('UPDATE')"
                >{{ i18n.t('operations.UPDATE') }}</button>
                <button
                  type="button"
                  class="ui-segmented-button"
                  [class.is-active]="store.sqlOperation() === 'DELETE'"
                  [attr.aria-pressed]="store.sqlOperation() === 'DELETE'"
                  (click)="store.setOperation('DELETE')"
                >{{ i18n.t('operations.DELETE') }}</button>
              </div>
            </div>

            @if (store.sqlOperation() !== 'INSERT') {
              <p class="ui-alert ui-alert-warning">
                {{ i18n.t('generation.primaryKeyNote') }}
              </p>
            }

            <button
              type="button"
              (click)="onGenerate()"
              [disabled]="store.tables().length === 0 || store.isGenerating()"
              class="ui-primary-button w-full"
            >
              <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M11.3 1.046A1 1 0 0112 2v5h4a1 1 0 01.82 1.573l-7 10A1 1 0 018 18v-5H4a1 1 0 01-.82-1.573l7-10a1 1 0 011.12-.38z" clip-rule="evenodd" />
              </svg>
              {{ store.isGenerating() ? i18n.t('generation.generating') : i18n.t('generation.generateSql') }}
            </button>
          </div>

          <!-- Painel de Telemetria da Forja -->
          <div class="panel panel-padded space-y-4">
            <h3 class="text-xs font-bold uppercase tracking-wider text-[var(--app-text-muted)]">
              {{ i18n.t('generation.telemetryTitle') }}
            </h3>

            <div class="grid grid-cols-3 gap-2 text-center">
              <div class="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-2.5">
                <span class="block text-base font-extrabold text-[var(--app-text)] font-mono">{{ totalRows() }}</span>
                <span class="text-[0.6875rem] text-[var(--app-text-muted)]">{{ i18n.t('generation.telemetryRows') }}</span>
              </div>
              <div class="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-2.5">
                <span class="block text-base font-extrabold text-[var(--app-text)] font-mono">{{ sqlSizeFormatted() }}</span>
                <span class="text-[0.6875rem] text-[var(--app-text-muted)]">{{ i18n.t('generation.telemetrySize') }}</span>
              </div>
              <div class="rounded-lg border border-[var(--app-border)] bg-[var(--app-surface-muted)] p-2.5">
                <span class="block text-base font-extrabold text-[var(--app-text)] font-mono">
                  {{ store.lastGenerationDurationMs() !== null ? store.lastGenerationDurationMs() + 'ms' : '-' }}
                </span>
                <span class="text-[0.6875rem] text-[var(--app-text-muted)]">{{ i18n.t('generation.telemetryWorker') }}</span>
              </div>
            </div>
          </div>

          <!-- Alertas & Validações -->
          @if (store.runtimeGenerationError()) {
            <div class="ui-alert ui-alert-error" role="alert">
              {{ store.runtimeGenerationError() }}
            </div>
          }

          @if (store.generationErrors().length > 0) {
            <div class="ui-alert ui-alert-error" role="alert">
              <p class="mb-2 font-bold">{{ i18n.t('validationIssues.sections.errors', { count: store.generationErrors().length }) }}</p>
              <ul class="list-disc space-y-1 pl-5">
                @for (message of store.generationErrors(); track $index) {
                  <li>{{ message }}</li>
                }
              </ul>
            </div>
          }

          @if (store.generationWarnings().length > 0) {
            <div class="ui-alert ui-alert-warning" role="status">
              <p class="mb-2 font-bold">{{ i18n.t('validationIssues.sections.warnings', { count: store.generationWarnings().length }) }}</p>
              <ul class="list-disc space-y-1 pl-5">
                @for (message of store.generationWarnings(); track $index) {
                  <li>{{ message }}</li>
                }
              </ul>
            </div>
          }
        </div>

        <!-- Coluna 2: Saída SQL Cristalizada (2 cols) -->
        <div class="lg:col-span-2">
          @if (store.generatedSql()) {
            <section class="ui-code-panel" aria-label="Generated SQL">
              <div class="ui-code-header">
                <div class="flex items-center gap-2 sm:gap-3 flex-wrap">
                  <span class="font-bold text-[var(--app-text)] font-mono">{{ downloadFileName() }}</span>
                  <span class="telemetry-tag font-mono">{{ totalRows() }} rows</span>
                  <span class="telemetry-tag font-mono">{{ sqlSizeFormatted() }}</span>
                  @if (store.lastGenerationDurationMs() !== null) {
                    <span class="telemetry-tag font-mono">{{ store.lastGenerationDurationMs() }}ms</span>
                  }
                </div>

                <div class="flex items-center gap-2">
                  <!-- Botão de Download do Arquivo SQL -->
                  <button
                    type="button"
                    (click)="downloadSql()"
                    class="ui-code-download"
                    [class.is-downloaded]="downloaded()"
                    title="Baixar arquivo .sql"
                  >
                    @if (downloaded()) {
                      <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                      </svg>
                      {{ i18n.t('generation.downloaded') }}
                    } @else {
                      <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M3 17a1 1 0 011-1h12a1 1 0 110 2H4a1 1 0 01-1-1zm3.293-7.707a1 1 0 011.414 0L9 10.586V3a1 1 0 112 0v7.586l1.293-1.293a1 1 0 111.414 1.414l-3 3a1 1 0 01-1.414 0l-3-3a1 1 0 010-1.414z" clip-rule="evenodd"/>
                      </svg>
                      {{ i18n.t('generation.download') }}
                    }
                  </button>

                  <!-- Botão de Copiar para Clipboard -->
                  <button
                    type="button"
                    (click)="copyToClipboard()"
                    [disabled]="store.isGenerating()"
                    class="ui-code-copy"
                    [class.is-copied]="copied()"
                  >
                    @if (copied()) {
                      <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
                      </svg>
                      {{ i18n.t('generation.copied') }}
                    } @else {
                      <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
                        <path d="M8 3a1 1 0 011-1h2a1 1 0 110 2H9a1 1 0 01-1-1z" />
                        <path d="M6 3a2 2 0 00-2 2v11a2 2 0 002 2h8a2 2 0 002-2V5a2 2 0 00-2-2 3 3 0 01-3 3H9a3 3 0 01-3-3z" />
                      </svg>
                      {{ i18n.t('generation.copy') }}
                    }
                  </button>
                </div>
              </div>

              <div class="ui-code-content custom-scrollbar">
                <pre><code>{{ store.generatedSql() }}</code></pre>
              </div>
            </section>
          } @else {
            <div class="panel panel-padded flex min-h-[380px] flex-col items-center justify-center text-center">
              <div class="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)] mb-4">
                <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="16 18 22 12 16 6"></polyline>
                  <polyline points="8 6 2 12 8 18"></polyline>
                </svg>
              </div>
              <h3 class="text-base font-bold text-[var(--app-text)]">{{ i18n.t('generation.noScriptYet') }}</h3>
              <p class="mt-1 max-w-sm text-sm text-[var(--app-text-muted)]">
                {{ i18n.t('generation.noScriptHint') }}
              </p>
            </div>
          }
        </div>
      </div>
    </div>
  `
})
export class SqlOutputComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
  pipeline = inject(PipelineStepService);

  copied = signal(false);
  downloaded = signal(false);

  totalRows = computed(() => {
    return this.store.tables().reduce((acc, table) => acc + (table.selected ? table.data.length : 0), 0);
  });

  sqlSizeBytes = computed(() => {
    const sql = this.store.generatedSql();
    if (!sql) return 0;
    return new TextEncoder().encode(sql).length;
  });

  sqlSizeFormatted = computed(() => {
    const bytes = this.sqlSizeBytes();
    if (bytes === 0) return '0 B';
    if (bytes < 1024) return `${bytes} B`;
    return `${(bytes / 1024).toFixed(1)} KB`;
  });

  downloadFileName = computed(() => {
    const firstTable = this.store.tables().find((t) => t.selected);
    if (firstTable) {
      return `${firstTable.sqlTableName || firstTable.name}.sql`;
    }
    return 'output.sql';
  });

  async onGenerate() {
    await this.store.generate();
  }

  async copyToClipboard() {
    if (this.store.isGenerating()) return;

    const sql = this.store.generatedSql();
    try {
      await navigator.clipboard.writeText(sql);
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2200);
    } catch {
      // Ignora erro
    }
  }

  downloadSql() {
    if (this.store.isGenerating()) return;

    const sql = this.store.generatedSql();
    if (!sql) return;

    const blob = new Blob([sql], { type: 'text/sql;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = this.downloadFileName();
    link.click();
    URL.revokeObjectURL(url);

    this.downloaded.set(true);
    setTimeout(() => this.downloaded.set(false), 2200);
  }
}
