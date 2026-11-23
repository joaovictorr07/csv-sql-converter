import { CommonModule, DOCUMENT } from '@angular/common';
import { ChangeDetectionStrategy, Component, Injector, afterNextRender, afterRenderEffect, computed, effect, inject, signal } from '@angular/core';
import { AppLoadingOverlayComponent } from './components/app-loading-overlay.component';
import { PipelineHeaderComponent } from './components/pipeline-header.component';
import { SqlOutputComponent } from './components/sql-output.component';
import { TableConfigComponent } from './components/table-config.component';
import { UploadComponent } from './components/upload.component';
import { TransformCue, TransformPose } from './components/data-transform.component';
import { LoadingService } from './services/loading.service';
import { GenerationIssuesComponent } from './components/generation-issues.component';
import { I18nService } from './services/i18n.service';
import { PipelineStepService } from './services/pipeline-step.service';
import { StoreService } from './services/store.service';
import { ThemeService } from './services/theme.service';
import { Locale } from './types/locale';
import { SQL_OPERATIONS } from './types/sql-operation';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    PipelineHeaderComponent,
    UploadComponent,
    TableConfigComponent,
    SqlOutputComponent,
    AppLoadingOverlayComponent,
    GenerationIssuesComponent
  ],
  templateUrl: './app.component.html'
})
export class AppComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
  theme = inject(ThemeService);
  pipeline = inject(PipelineStepService);
  loading = inject(LoadingService);
  private document = inject(DOCUMENT);
  private injector = inject(Injector);

  isImporting = signal(false);
  importError = signal<string | null>(null);
  importConfirmed = signal(false);
  generationConfirmed = signal(false);
  readonly transformPose = computed<TransformPose>(() => {
    const step = this.pipeline.currentStep();
    return step === 1 ? 'source' : step === 2 ? 'structure' : 'result';
  });
  readonly transformCue = signal<TransformCue | null>(null);
  private confirmationRevision = 0;
  private focusedStep = 1;
  private overlayWasActive = false;
  private focusBeforeGeneration: HTMLElement | null = null;
  private issuesFocusRevision = signal(0);
  private focusedIssuesRevision = 0;
  private readonly openFileId = signal<string | null>(null);
  readonly activeFileId = computed(() => {
    const tables = this.store.tables();
    return tables.find(table => table.id === this.openFileId())?.id ?? tables[0]?.id ?? null;
  });

  readonly sqlOperations = SQL_OPERATIONS;

  constructor() {
    effect(() => {
      const step = this.pipeline.currentStep();
      if (step !== 2) this.importConfirmed.set(false);
      if (step !== 3) this.generationConfirmed.set(false);
      const cue = this.transformCue();
      if ((cue?.kind === 'import' && step !== 2) || (cue?.kind === 'generation' && step !== 3)) {
        this.cancelConfirmationMotion();
      }
    });
    afterRenderEffect(() => {
      const step = this.pipeline.currentStep();
      const active = this.loading.state().active;
      const issuesRevision = this.issuesFocusRevision();
      if (active) {
        if (!this.overlayWasActive) this.document.querySelector<HTMLElement>('[data-loading-focus]')?.focus({ preventScroll: true });
      } else if (issuesRevision !== this.focusedIssuesRevision) {
        const issues = this.document.getElementById(`step-${step}-issues`);
        issues?.focus({ preventScroll: true });
        issues?.scrollIntoView({ block: 'start', behavior: 'instant' });
        this.focusedIssuesRevision = issuesRevision;
      } else if (step !== this.focusedStep) {
        const heading = this.document.getElementById(`step-${step}-heading`);
        heading?.focus({ preventScroll: true });
        heading?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
      } else if (this.overlayWasActive && this.focusBeforeGeneration?.isConnected) {
        this.focusBeforeGeneration.focus({ preventScroll: true });
      }
      this.focusedStep = step;
      this.overlayWasActive = active;
    });
  }

  async onFiles(files: FileList) {
    if (this.isImporting()) return;
    // FileList belongs to the native input, which is reset immediately after emission.
    const requestedFiles = files.length;
    this.isImporting.set(true);
    this.importError.set(null);
    this.importConfirmed.set(false);
    this.cancelConfirmationMotion();
    try {
      const added = await this.store.addFiles(files);
      this.importError.set(this.store.runtimeGenerationError());
      if (added > 0) {
        this.pipeline.goToStep(2);
        const complete = !this.importError() && added === requestedFiles;
        this.importConfirmed.set(complete);
        if (complete) this.transformCue.set({ revision: ++this.confirmationRevision, kind: 'import' });
        else this.issuesFocusRevision.update(revision => revision + 1);
      } else if (this.importError()) {
        this.issuesFocusRevision.update(revision => revision + 1);
      }
    } finally {
      this.isImporting.set(false);
    }
  }

  async onGenerate() {
    if (this.store.isGenerating() || this.isImporting() || this.store.tables().length === 0) return;
    this.focusBeforeGeneration = this.document.activeElement as HTMLElement | null;
    const originStep = this.pipeline.currentStep();
    this.importConfirmed.set(false);
    this.generationConfirmed.set(false);
    this.cancelConfirmationMotion();
    await this.store.generate();
    if (this.store.generationErrors().length > 0 || this.store.runtimeGenerationError()) {
      if (originStep === 2) {
        if (this.pipeline.currentStep() !== 2) this.pipeline.goToStep(2);
      }
      this.issuesFocusRevision.update(revision => revision + 1);
      return;
    }
    this.pipeline.goToStep(3);
    this.generationConfirmed.set(Boolean(this.store.generatedSql()));
    if (this.generationConfirmed()) this.transformCue.set({ revision: ++this.confirmationRevision, kind: 'generation' });
  }

  setLocale(locale: Locale) {
    this.i18n.setLocale(locale);
  }

  openFile(id: string) {
    this.openFileId.set(id);
  }

  removeFile(id: string) {
    const tables = this.store.tables();
    const index = tables.findIndex(table => table.id === id);
    const nextId = tables[index + 1]?.id ?? tables[index - 1]?.id ?? null;
    this.openFileId.set(nextId);
    this.store.removeTable(id);
    afterNextRender(() => {
      const target = nextId ? this.document.getElementById('file-' + nextId) : this.document.getElementById('step-2-heading');
      target?.focus();
    }, { injector: this.injector });
  }

  private cancelConfirmationMotion() {
    this.transformCue.update(cue => cue ? { ...cue, kind: null } : null);
  }

}
