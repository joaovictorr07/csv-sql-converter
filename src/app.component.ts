import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, computed, inject, signal } from '@angular/core';
import { AppLoadingOverlayComponent } from './components/app-loading-overlay.component';
import { PipelineHeaderComponent } from './components/pipeline-header.component';
import { TableConfigComponent } from './components/table-config.component';
import { UploadComponent } from './components/upload.component';
import { I18nService } from './services/i18n.service';
import { PipelineStepService } from './services/pipeline-step.service';
import { StoreService } from './services/store.service';
import { ThemeService } from './services/theme.service';
import { Locale } from './types/locale';

@Component({
  selector: 'app-root',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [
    CommonModule,
    PipelineHeaderComponent,
    UploadComponent,
    TableConfigComponent,
    AppLoadingOverlayComponent
  ],
  templateUrl: './app.component.html'
})
export class AppComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
  theme = inject(ThemeService);
  pipeline = inject(PipelineStepService);

  copied = signal(false);
  locales: Locale[] = [...this.i18n.supportedLocales];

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

  onFiles(files: FileList) {
    this.store.addFiles(files);
  }

  async onGenerate() {
    await this.store.generate();
    this.pipeline.goToStep(3);
  }

  copyToClipboard() {
    if (this.store.isGenerating()) return;

    const sql = this.store.generatedSql();
    navigator.clipboard.writeText(sql).then(() => {
      this.copied.set(true);
      setTimeout(() => this.copied.set(false), 2200);
    });
  }

  setLocale(locale: Locale) {
    this.i18n.setLocale(locale);
  }

  languageLabel(locale: Locale) {
    return this.i18n.t(`languages.${locale}`);
  }
}
