import { ChangeDetectionStrategy, Component, inject, input, output, signal } from '@angular/core';
import { I18nService } from '../services/i18n.service';

@Component({
  selector: 'app-upload',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <div class="import-layout">
      <div class="upload-surface" [class.is-dragover]="isDragOver()" [class.is-reading]="busy()"
        [attr.aria-busy]="busy()" (drop)="onDrop($event)" (dragover)="onDragOver($event)" (dragleave)="onDragLeave($event)">
        <span class="eyebrow" aria-hidden="true">CSV →</span>
        <h3>{{ i18n.t('upload.sourceFiles') }}</h3>
        <p>{{ i18n.t('upload.prompt') }}</p>
        <label class="file-picker">
          <span class="ui-primary-button">{{ i18n.t('upload.select') }}</span>
          <input type="file" multiple accept=".csv" [disabled]="busy()" [attr.aria-label]="i18n.t('upload.select')"
            (change)="onFileSelected($event)">
        </label>
        <p class="field-hint">{{ i18n.t('upload.support') }}</p>
        @if (busy()) {
          <p class="import-status" role="status" animate.enter="feedback-enter">{{ i18n.t('upload.reading') }}</p>
        }
      </div>
      <aside class="conversion-summary">
        <p class="eyebrow">{{ i18n.t('upload.conversionFlow') }}</p>
        <p class="conversion-labels">CSV <span>/ {{ i18n.t('upload.csvStructure') }}</span><br>SQL <span>/ INSERT, UPDATE, DELETE</span></p>
        <p class="privacy-note">{{ i18n.t('upload.privacy') }}</p>
      </aside>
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
