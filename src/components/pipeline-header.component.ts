import { ChangeDetectionStrategy, Component, inject, input } from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { PipelineStep, PipelineStepService } from '../services/pipeline-step.service';
import { DataTransformComponent, TransformCue, TransformPose } from './data-transform.component';

@Component({
  selector: 'app-pipeline-header',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  imports: [DataTransformComponent],
  template: `
    <div class="pipeline-workbench">
    <nav class="pipeline-nav" [style.--pipeline-index]="pipeline.currentStep() - 1" [attr.aria-label]="i18n.t('pipeline.navigation')">
      @for (step of steps; track step) {
        <button type="button" class="pipeline-step-item" [class.is-active]="pipeline.currentStep() === step"
          [attr.aria-current]="pipeline.currentStep() === step ? 'step' : null"
          [disabled]="busy() || (step === 2 && !pipeline.hasTables()) || (step === 3 && !pipeline.hasSql())"
          (click)="pipeline.goToStep(step)">
          <span class="pipeline-step-number" aria-hidden="true">0{{ step }}</span>
          <span class="pipeline-step-heading">{{ i18n.t('pipeline.step' + step) }}</span>
        </button>
      }
      <span class="pipeline-marker" aria-hidden="true"></span>
    </nav>
    <div class="pipeline-reference" aria-hidden="true">
      <app-data-transform [pose]="pose()" [cue]="cue()"></app-data-transform>
    </div>
    </div>
  `
})
export class PipelineHeaderComponent {
  i18n = inject(I18nService);
  pipeline = inject(PipelineStepService);
  busy = input(false);
  pose = input<TransformPose>('source');
  cue = input<TransformCue | null>(null);
  steps: PipelineStep[] = [1, 2, 3];
}
