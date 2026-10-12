import { Injectable, computed, inject, signal } from '@angular/core';
import { StoreService } from './store.service';

export type PipelineStep = 1 | 2 | 3;

@Injectable({
  providedIn: 'root'
})
export class PipelineStepService {
  private store = inject(StoreService);

  readonly currentStep = signal<PipelineStep>(1);

  readonly hasTables = computed(() => this.store.tables().length > 0);
  readonly hasSql = computed(() => Boolean(this.store.generatedSql()));

  goToStep(step: PipelineStep) {
    if (step === 2 && !this.hasTables()) {
      return;
    }
    if (step === 3 && !this.hasTables() && !this.hasSql()) {
      return;
    }
    this.currentStep.set(step);
  }

  next() {
    const cur = this.currentStep();
    if (cur === 1 && this.hasTables()) {
      this.currentStep.set(2);
    } else if (cur === 2) {
      this.currentStep.set(3);
    }
  }

  previous() {
    const cur = this.currentStep();
    if (cur === 3) {
      this.currentStep.set(2);
    } else if (cur === 2) {
      this.currentStep.set(1);
    }
  }
}
