import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject, output, signal } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { PipelineStepService } from '../services/pipeline-step.service';
import { StoreService } from '../services/store.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    <div class="space-y-6">
      <label
        class="upload-surface"
        [class.is-dragover]="isDragOver()"
        (drop)="onDrop($event)"
        (dragover)="onDragOver($event)"
        (dragleave)="onDragLeave($event)"
      >
        <input
          type="file"
          multiple
          accept=".csv"
          class="hidden"
          (change)="onFileSelected($event)"
        >

        <div class="flex flex-col items-center gap-4">
          <!-- Ícone Forja / Ingestão de Matéria Bruta -->
          <div
            class="grid h-16 w-16 place-items-center rounded-2xl bg-[var(--app-primary-soft)] text-[var(--app-primary)] transition-transform duration-300"
            [class.scale-110]="isDragOver()"
          >
            <svg class="h-8 w-8" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M4 14.899A7 7 0 1 1 15.71 8h1.79a4.5 4.5 0 0 1 2.5 8.242" />
              <path d="M12 12v9" />
              <path d="m16 16-4-4-4 4" />
            </svg>
          </div>

          <div class="space-y-1">
            <span class="upload-action">{{ i18n.t('upload.prompt') }}</span>
            <p class="text-sm text-[var(--app-text-muted)]">{{ i18n.t('upload.support') }}</p>
          </div>

          <div class="flex items-center gap-2 rounded-full border border-[var(--app-border)] bg-[var(--app-surface-muted)] px-3 py-1 text-xs text-[var(--app-text-subtle)]">
            <svg class="h-3.5 w-3.5 text-emerald-500" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M10 1a4.5 4.5 0 00-4.5 4.5V9H5a2 2 0 00-2 2v6a2 2 0 002 2h10a2 2 0 002-2v-6a2 2 0 00-2-2h-.5V5.5A4.5 4.5 0 0010 1zm3 8V5.5a3 3 0 10-6 0V9h6z" clip-rule="evenodd" />
            </svg>
            <span>{{ i18n.t('upload.privacy') }}</span>
          </div>
        </div>
      </label>

      <!-- Se já existirem tabelas importadas, exibe um painel de transição rápida -->
      @if (store.tables().length > 0) {
        <div class="panel panel-padded flex flex-col items-center justify-between gap-4 sm:flex-row">
          <div class="flex items-center gap-3">
            <div class="grid h-10 w-10 place-items-center rounded-lg bg-emerald-500/10 text-emerald-500">
              <svg class="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
                <path fill-rule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clip-rule="evenodd"/>
              </svg>
            </div>
            <div>
              <p class="font-bold text-[var(--app-text)]">{{ i18n.t('pipeline.recordsLoaded', { count: store.tables().length }) }}</p>
              <p class="text-xs text-[var(--app-text-muted)]">
                @for (t of store.tables(); track t.id; let last = $last) {
                  {{ t.name }}{{ last ? '' : ', ' }}
                }
              </p>
            </div>
          </div>

          <button
            type="button"
            class="ui-primary-button w-full sm:w-auto"
            (click)="pipeline.goToStep(2)"
          >
            {{ i18n.t('pipeline.next') }}
            <svg class="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clip-rule="evenodd" />
            </svg>
          </button>
        </div>
      }
    </div>
  `
})
export class UploadComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
  pipeline = inject(PipelineStepService);

  filesUploaded = output<FileList>();
  isDragOver = signal(false);

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (input.files && input.files.length > 0) {
      this.filesUploaded.emit(input.files);
      input.value = '';
      this.advanceToStep2();
    }
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
    if (event.dataTransfer?.files && event.dataTransfer.files.length > 0) {
      this.filesUploaded.emit(event.dataTransfer.files);
      this.advanceToStep2();
    }
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
  }

  private advanceToStep2() {
    setTimeout(() => {
      this.pipeline.goToStep(2);
    }, 400);
  }
}
