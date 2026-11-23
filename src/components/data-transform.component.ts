import { ChangeDetectionStrategy, Component, input } from '@angular/core';

export type TransformPose = 'source' | 'structure' | 'result';
export interface TransformCue { revision: number; kind: 'import' | 'generation' | null; }

@Component({
  selector: 'app-data-transform',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <span class="data-transform" [attr.data-pose]="pose()" aria-hidden="true">
      @for (revision of [cue()?.revision ?? 0]; track revision) {
        <span class="transform-parts" [attr.data-cue]="cue()?.kind" [animate.enter]="cue()?.kind ? 'transform-confirm' : ''">
          <svg viewBox="0 0 80 38">
          <path d="M0 4h77v30H0z" fill="none" stroke="currentColor" stroke-opacity=".3" stroke-dasharray="2 3"/>
          <rect class="data-cell" width="7" height="4" rx="1" style="--source-x:8px;--source-y:9px;--grid-x:22px;--grid-y:10px;--code-x:10px;--code-y:10px;--code-scale:2.1"/>
          <rect class="data-cell" width="7" height="4" rx="1" style="--source-x:38px;--source-y:16px;--grid-x:35px;--grid-y:10px;--code-x:29px;--code-y:10px;--code-scale:4.7"/>
          <rect class="data-cell" width="7" height="4" rx="1" style="--source-x:60px;--source-y:8px;--grid-x:48px;--grid-y:10px;--code-x:10px;--code-y:17px;--code-scale:3.1"/>
          <rect class="data-cell" width="7" height="4" rx="1" style="--source-x:18px;--source-y:24px;--grid-x:22px;--grid-y:23px;--code-x:35px;--code-y:17px;--code-scale:3"/>
          <rect class="data-cell" width="7" height="4" rx="1" style="--source-x:39px;--source-y:27px;--grid-x:35px;--grid-y:23px;--code-x:10px;--code-y:24px;--code-scale:2.5"/>
          <rect class="data-cell" width="7" height="4" rx="1" style="--source-x:63px;--source-y:22px;--grid-x:48px;--grid-y:23px;--code-x:32px;--code-y:24px;--code-scale:2.3"/>
        </svg>
        </span>
      }
    </span>
  `
})
export class DataTransformComponent {
  pose = input<TransformPose>('source');
  cue = input<TransformCue | null>(null);
}
