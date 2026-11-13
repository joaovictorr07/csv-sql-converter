import '@angular/compiler';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DOCUMENT } from '@angular/common';
import {
  ChangeDetectionStrategy,
  Component,
  createComponent,
  provideZonelessChangeDetection,
  signal,
  ɵresolveComponentResources as resolveComponentResources
} from '@angular/core';
import { createApplication } from '@angular/platform-browser';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { AppComponent } from '../app.component';
import { TableConfig } from '../models/table-config';
import { I18nService } from '../services/i18n.service';
import { LoadingService } from '../services/loading.service';
import { PipelineStepService } from '../services/pipeline-step.service';
import { SchemaScene3dService } from '../services/schema-scene3d.service';
import { StoreService } from '../services/store.service';
import { ThemeService } from '../services/theme.service';
import { createMappingFixture, createTableFixture } from '../testing/table-fixtures';
import { SchemaVisualizer3dComponent } from './schema-visualizer-3d.component';

@Component({
  selector: 'app-schema-toggle-host',
  standalone: true,
  imports: [SchemaVisualizer3dComponent],
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <button type="button" [attr.aria-expanded]="show()" (click)="toggle()">toggle</button>
    @if (show()) {
      <app-schema-visualizer-3d></app-schema-visualizer-3d>
    }
  `
})
class SchemaToggleHostComponent {
  show = signal(false);
  toggle() {
    this.show.update((v) => !v);
  }
}

describe('SchemaVisualizer3dComponent', () => {
  beforeAll(async () => {
    await resolveComponentResources((url) =>
      Promise.resolve(new Response(readFileSync(resolve(process.cwd(), 'src', url.replace(/^\.\//, '')), 'utf8')))
    );
  });

  it('renders schema nodes and shows graceful fallback when WebGL is unavailable', async () => {
    const parent = createTableFixture({
      id: 'parent',
      sqlTableName: 'departamentos',
      parentMappings: [createMappingFixture('nome')]
    });
    const child = createTableFixture({
      id: 'child',
      sqlTableName: 'funcionarios',
      parentMappings: [createMappingFixture('nome')],
      externalParentTableId: 'parent'
    });

    const tablesSignal = signal<TableConfig[]>([parent, child]);
    const sceneMock = {
      mountScene: vi.fn().mockResolvedValue(null)
    };

    const app = await createApplication({
      providers: [
        provideZonelessChangeDetection(),
        { provide: StoreService, useValue: { tables: tablesSignal } },
        { provide: ThemeService, useValue: { theme: signal<'light' | 'dark'>('light') } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: SchemaScene3dService, useValue: sceneMock }
      ]
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const compRef = createComponent(SchemaVisualizer3dComponent, {
      environmentInjector: app.injector,
      hostElement: host
    });
    app.attachView(compRef.hostView);
    app.tick();
    await new Promise((r) => setTimeout(r, 20));
    await app.whenStable();

    expect(sceneMock.mountScene).toHaveBeenCalledOnce();
    expect(host.textContent).toContain('departamentos');
    expect(host.textContent).toContain('funcionarios');
    expect(host.textContent).toContain('schema3d.webglUnavailable');

    app.detachView(compRef.hostView);
    compRef.destroy();
    host.remove();
    app.destroy();
  });

  it('disposes the mounted 3D scene handle when destroyed', async () => {
    const dispose = vi.fn();
    const updateGraph = vi.fn();
    const setTheme = vi.fn();
    const sceneMock = {
      mountScene: vi.fn().mockResolvedValue({ updateGraph, setTheme, dispose })
    };

    const app = await createApplication({
      providers: [
        provideZonelessChangeDetection(),
        { provide: StoreService, useValue: { tables: signal<TableConfig[]>([]) } },
        { provide: ThemeService, useValue: { theme: signal<'light' | 'dark'>('dark') } },
        { provide: I18nService, useValue: { t: (key: string) => key } },
        { provide: SchemaScene3dService, useValue: sceneMock }
      ]
    });

    const host = document.createElement('div');
    document.body.appendChild(host);
    const compRef = createComponent(SchemaVisualizer3dComponent, {
      environmentInjector: app.injector,
      hostElement: host
    });
    app.attachView(compRef.hostView);
    app.tick();
    await new Promise((r) => setTimeout(r, 20));
    await app.whenStable();

    expect(sceneMock.mountScene).toHaveBeenCalledOnce();

    app.detachView(compRef.hostView);
    compRef.destroy();
    host.remove();
    expect(dispose).toHaveBeenCalledOnce();
    app.destroy();
  });

  it('toggles showSchema3d in AppComponent and mounts SchemaVisualizer3dComponent with aria-expanded', async () => {
    const storeMock = {
      tables: signal([createTableFixture({ id: 't1', sqlTableName: 'clientes' })]),
      generatedSql: signal('')
    };

    const application = await createApplication({
      providers: [
        provideZonelessChangeDetection(),
        AppComponent,
        { provide: DOCUMENT, useValue: document },
        { provide: StoreService, useValue: storeMock },
        { provide: PipelineStepService, useValue: { currentStep: signal(2), direction: signal('forward'), hasTables: signal(true), hasSql: signal(false), goToStep: vi.fn() } },
        { provide: ThemeService, useValue: { theme: signal('light'), toggleTheme: vi.fn() } },
        { provide: I18nService, useValue: { locale: signal('pt-BR'), supportedLocales: ['pt-BR', 'en'], t: (k: string) => k, setLocale: vi.fn() } },
        { provide: LoadingService, useValue: { state: signal({ active: false, titleKey: '', messageKey: '' }) } },
        { provide: SchemaScene3dService, useValue: { mountScene: vi.fn().mockResolvedValue(null) } }
      ]
    });

    const appInstance = application.injector.get(AppComponent);
    expect(appInstance.showSchema3d()).toBe(false);
    appInstance.toggleSchema3d();
    expect(appInstance.showSchema3d()).toBe(true);
    appInstance.toggleSchema3d();
    expect(appInstance.showSchema3d()).toBe(false);

    const host = document.createElement('div');
    document.body.appendChild(host);
    const compRef = createComponent(SchemaToggleHostComponent, { environmentInjector: application.injector, hostElement: host });
    application.attachView(compRef.hostView);
    application.tick();
    await application.whenStable();

    const toggleBtn = host.querySelector('button')!;
    expect(toggleBtn.getAttribute('aria-expanded')).toBe('false');
    expect(host.querySelector('app-schema-visualizer-3d')).toBeNull();

    toggleBtn.click();
    application.tick();
    await application.whenStable();

    expect(toggleBtn.getAttribute('aria-expanded')).toBe('true');
    expect(host.querySelector('app-schema-visualizer-3d')).not.toBeNull();

    application.detachView(compRef.hostView);
    compRef.destroy();
    host.remove();
    application.destroy();
  });
});
