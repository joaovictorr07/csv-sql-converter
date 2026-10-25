import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type TransformPose = 'source' | 'structure' | 'result';
export interface TransformCue { revision: number; kind: 'import' | 'generation' | null; }

@Component({
  selector: 'app-data-transform',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="data-transform" [attr.data-pose]="pose()" [class.is-pending]="pending()" aria-hidden="true">
      @for (revision of [cue()?.revision ?? 0]; track revision) {
        <span class="transform-parts" [attr.data-cue]="cue()?.kind ?? 'arrival'"
          [animate.enter]="cue() ? 'transform-confirm' : 'transform-arrive'">
          <span class="data-fragments"><i></i><i></i><i></i><i></i><i></i><i></i></span>
          <span class="data-guide"></span>
        </span>
      }
    </span>
  `
})
export class DataTransformComponent {
  pose = input<TransformPose>('source');
  cue = input<TransformCue | null>(null);
  pending = input(false);
}
