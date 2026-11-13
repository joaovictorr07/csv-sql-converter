import {
  AfterViewInit,
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  computed,
  effect,
  inject,
  signal
} from '@angular/core';
import { I18nService } from '../services/i18n.service';
import { buildSchemaGraph, SchemaScene3dService, SchemaSceneHandle } from '../services/schema-scene3d.service';
import { StoreService } from '../services/store.service';
import { ThemeService } from '../services/theme.service';

@Component({
  selector: 'app-schema-visualizer-3d',
  standalone: true,
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="ui-card p-4 space-y-3" role="region" [attr.aria-label]="i18n.t('schema3d.title')">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="field-label">{{ i18n.t('schema3d.title') }}</h3>
          <p class="field-hint">{{ i18n.t('schema3d.hint') }}</p>
        </div>
        <div class="text-xs opacity-80">
          <span>{{ graph().nodes.length }} {{ i18n.t('schema3d.nodesLabel') }}</span>
          <span aria-hidden="true"> · </span>
          <span>{{ graph().edges.length }} {{ i18n.t('schema3d.edgesLabel') }}</span>
        </div>
      </div>

      @if (webglUnavailable()) {
        <p class="ui-alert" role="status">{{ i18n.t('schema3d.webglUnavailable') }}</p>
      } @else {
        <div
          data-schema-canvas
          class="w-full h-64 rounded border border-current/15 overflow-hidden cursor-grab active:cursor-grabbing"
          [attr.aria-label]="i18n.t('schema3d.canvasLabel')"
        ></div>
      }

      @if (graph().nodes.length > 0) {
        <ul class="flex flex-wrap gap-2 text-xs" [attr.aria-label]="i18n.t('schema3d.nodesLabel')">
          @for (node of graph().nodes; track node.id) {
            <li class="px-2 py-1 rounded border border-current/20">
              <strong>{{ node.label }}</strong> ({{ node.columnCount }})
            </li>
          }
        </ul>
      }
    </section>
  `
})
export class SchemaVisualizer3dComponent implements AfterViewInit {
  i18n = inject(I18nService);
  private store = inject(StoreService);
  private theme = inject(ThemeService);
  private scene3d = inject(SchemaScene3dService);
  private elementRef = inject<ElementRef<HTMLElement>>(ElementRef);
  private destroyRef = inject(DestroyRef);

  graph = computed(() => buildSchemaGraph(this.store.tables()));
  webglUnavailable = signal(false);

  private handle: SchemaSceneHandle | null = null;
  private mounting = false;
  private disposed = false;

  constructor() {
    effect(() => {
      this.graph();
      this.theme.theme();
      this.syncScene();
    });

    this.destroyRef.onDestroy(() => {
      this.disposed = true;
      this.handle?.dispose();
      this.handle = null;
    });
  }

  ngAfterViewInit() {
    this.syncScene();
  }

  private syncScene() {
    const host = this.elementRef.nativeElement.querySelector<HTMLElement>('[data-schema-canvas]');
    const currentGraph = this.graph();
    const isDark = this.theme.theme() === 'dark';

    if (!host) {
      return;
    }

    if (this.handle) {
      this.handle.updateGraph(currentGraph);
      this.handle.setTheme(isDark);
      return;
    }

    if (this.mounting) {
      return;
    }

    this.mounting = true;
    void this.scene3d
      .mountScene(host, currentGraph, { isDark })
      .then((mounted) => {
        this.mounting = false;
        if (this.disposed) {
          mounted?.dispose();
          return;
        }
        if (!mounted) {
          this.webglUnavailable.set(true);
          return;
        }
        this.handle = mounted;
        this.handle.updateGraph(this.graph());
        this.handle.setTheme(this.theme.theme() === 'dark');
      })
      .catch(() => {
        this.mounting = false;
        this.webglUnavailable.set(true);
      });
  }
}
