import { CommonModule } from '@angular/common';
import { ChangeDetectionStrategy, Component, inject } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { PipelineStepService } from '../services/pipeline-step.service';

@Component({
  selector: 'app-pipeline-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [CommonModule],
  template: `
    <nav class="pipeline-nav" aria-label="Pipeline Stages">
      <!-- Etapa 1 -->
      <button
        type="button"
        class="pipeline-step-item"
        [class.is-active]="pipeline.currentStep() === 1"
        [class.is-complete]="pipeline.hasTables() && pipeline.currentStep() > 1"
        (click)="pipeline.goToStep(1)"
      >
        <span class="pipeline-step-number">
          @if (pipeline.hasTables() && pipeline.currentStep() > 1) {
            <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
            </svg>
          } @else {
            1
          }
        </span>
        <div class="pipeline-step-title">
          <span class="pipeline-step-heading">{{ i18n.t('pipeline.step1') }}</span>
          <span class="pipeline-step-caption">{{ i18n.t('pipeline.step1Caption') }}</span>
        </div>
      </button>

      <div class="pipeline-step-divider" aria-hidden="true"></div>

      <!-- Etapa 2 -->
      <button
        type="button"
        class="pipeline-step-item"
        [class.is-active]="pipeline.currentStep() === 2"
        [class.is-complete]="pipeline.hasSql() && pipeline.currentStep() > 2"
        [disabled]="!pipeline.hasTables()"
        (click)="pipeline.goToStep(2)"
      >
        <span class="pipeline-step-number">
          @if (pipeline.hasSql() && pipeline.currentStep() > 2) {
            <svg class="h-3.5 w-3.5" viewBox="0 0 20 20" fill="currentColor">
              <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clip-rule="evenodd"/>
            </svg>
          } @else {
            2
          }
        </span>
        <div class="pipeline-step-title">
          <span class="pipeline-step-heading">{{ i18n.t('pipeline.step2') }}</span>
          <span class="pipeline-step-caption">{{ i18n.t('pipeline.step2Caption') }}</span>
        </div>
      </button>

      <div class="pipeline-step-divider" aria-hidden="true"></div>

      <!-- Etapa 3 -->
      <button
        type="button"
        class="pipeline-step-item"
        [class.is-active]="pipeline.currentStep() === 3"
        [disabled]="!pipeline.hasTables() && !pipeline.hasSql()"
        (click)="pipeline.goToStep(3)"
      >
        <span class="pipeline-step-number">3</span>
        <div class="pipeline-step-title">
          <span class="pipeline-step-heading">{{ i18n.t('pipeline.step3') }}</span>
          <span class="pipeline-step-caption">{{ i18n.t('pipeline.step3Caption') }}</span>
        </div>
      </button>
    </nav>
  `
})
export class PipelineHeaderComponent {
  i18n = inject(I18nService);
  pipeline = inject(PipelineStepService);
}
