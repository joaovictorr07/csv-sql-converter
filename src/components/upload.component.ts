import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
      <div class="upload-surface" [class.is-dragover]="isDragOver()" [class.is-reading]="busy()"
        [attr.aria-busy]="busy()" (drop)="onDrop($event)" (dragover)="onDragOver($event)" (dragleave)="onDragLeave($event)">
        <span class="upload-icon" aria-hidden="true">
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 16V4m-4 4 4-4 4 4M5 15v4a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1v-4"/></svg>
        </span>
        <h3>{{ i18n.t('upload.sourceFiles') }}</h3>
        <p>{{ i18n.t('upload.prompt') }}</p>
        <label class="file-picker">
          <span class="ui-primary-button">{{ i18n.t('upload.select') }}</span>
          <input type="file" multiple accept=".csv" [disabled]="busy()" [attr.aria-label]="i18n.t('upload.select')"
            (change)="onFileSelected($event)">
        </label>
        <p class="privacy-note">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>
          {{ i18n.t('workbench.localProcessing') }}
        </p>
        @if (busy()) {
          <p class="import-status" role="status" animate.enter="feedback-enter">{{ i18n.t('upload.reading') }}</p>
        }
      </div>
  `
})
export class UploadComponent {
  i18n = inject(I18nService);
  busy = input(false);
  filesUploaded = output<FileList>();
  isDragOver = signal(false);

  onFileSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!this.busy() && input.files?.length) this.filesUploaded.emit(input.files);
    input.value = '';
  }

  onDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.isDragOver.set(false);
    if (!this.busy() && event.dataTransfer?.files.length) this.filesUploaded.emit(event.dataTransfer.files);
  }

  onDragOver(event: DragEvent) {
    event.preventDefault();
    if (!this.busy()) this.isDragOver.set(true);
  }

  onDragLeave(event: DragEvent) {
    event.preventDefault();
    const surface = event.currentTarget as HTMLElement;
    const next = event.relatedTarget;
    if (next instanceof Node && surface.contains(next)) return;
    this.isDragOver.set(false);
  }
}
