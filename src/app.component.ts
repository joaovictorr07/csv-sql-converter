import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { AppLoadingOverlayComponent } from './components/app-loading-overlay.component';
import { PipelineHeaderComponent } from './components/pipeline-header.component';
import { SqlOutputComponent } from './components/sql-output.component';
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
    SqlOutputComponent,
    AppLoadingOverlayComponent
  ],
  templateUrl: './app.component.html'
})
export class AppComponent {
  i18n = inject(I18nService);
  store = inject(StoreService);
  theme = inject(ThemeService);
  pipeline = inject(PipelineStepService);

  locales: Locale[] = [...this.i18n.supportedLocales];

  onFiles(files: FileList) {
    this.store.addFiles(files);
  }

  async onGenerate() {
    await this.store.generate();
    this.pipeline.goToStep(3);
  }

  setLocale(locale: Locale) {
    this.i18n.setLocale(locale);
  }

  languageLabel(locale: Locale) {
    return this.i18n.t(`languages.${locale}`);
  }
}
