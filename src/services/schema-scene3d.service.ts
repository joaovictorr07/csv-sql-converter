import { Injectable } from '@angular/core';
import { TableConfig } from '../models/table-config';

export interface SchemaGraphNode {
  id: string;
  label: string;
  columnCount: number;
  isChild: boolean;
  position: { x: number; y: number; z: number };
}

export interface SchemaGraphEdge {
  fromId: string;
  toId: string;
  kind: 'same-file' | 'external';
}

export interface SchemaGraphData {
  nodes: SchemaGraphNode[];
  edges: SchemaGraphEdge[];
}

export interface SchemaSceneHandle {
  updateGraph: (graph: SchemaGraphData) => void;
  setTheme: (isDark: boolean) => void;
  dispose: () => void;
}

export type ThreeModule = typeof import('three');

export function buildSchemaGraph(tables: TableConfig[]): SchemaGraphData {
  const selectedTables = tables.filter((table) => table.selected);
  const selectedIds = new Set(selectedTables.map((table) => table.id));
  const rawNodes: Omit<SchemaGraphNode, 'position'>[] = [];
  const edges: SchemaGraphEdge[] = [];

  for (const table of selectedTables) {
    const parentCols = table.parentMappings.filter((m) => m.include).length + (table.autoIncrementId.enabled ? 1 : 0);
    rawNodes.push({
      id: table.id,
      label: table.sqlTableName || table.name,
      columnCount: parentCols,
      isChild: Boolean(table.externalParentTableId && selectedIds.has(table.externalParentTableId))
    });

    if (table.hasChildInSameFile) {
      const childId = `${table.id}__child`;
      const childCols = table.childMappings.filter((m) => m.include).length + 1;
      rawNodes.push({
        id: childId,
        label: table.childSqlTableName || `${table.sqlTableName || table.name}_child`,
        columnCount: childCols,
        isChild: true
      });
      edges.push({ fromId: table.id, toId: childId, kind: 'same-file' });
    }

    if (!table.hasChildInSameFile && table.externalParentTableId && selectedIds.has(table.externalParentTableId)) {
      edges.push({ fromId: table.externalParentTableId, toId: table.id, kind: 'external' });
    }
  }

  const total = rawNodes.length;
  const radius = total <= 1 ? 0 : Math.max(2.2, total * 0.65);
  const nodes: SchemaGraphNode[] = rawNodes.map((node, index) => {
    const angle = total <= 1 ? 0 : (index / total) * Math.PI * 2;
    return {
      ...node,
      position: {
        x: Number((Math.cos(angle) * radius).toFixed(3)),
        y: node.isChild ? -0.45 : 0.35,
        z: Number((Math.sin(angle) * radius).toFixed(3))
      }
    };
  });

  return { nodes, edges };
}

@Injectable({
  providedIn: 'root'
})
export class SchemaScene3dService {
  isWebglSupported(doc: Document | null = typeof document !== 'undefined' ? document : null): boolean {
    if (!doc) {
      return false;
    }
    try {
      const canvas = doc.createElement('canvas');
      return Boolean(canvas.getContext('webgl2') || canvas.getContext('webgl'));
    } catch {
      return false;
    }
  }

  prefersReducedMotion(win: Window | null = typeof window !== 'undefined' ? window : null): boolean {
    try {
      return Boolean(win?.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
    } catch {
      return false;
    }
  }

  async mountScene(
    container: HTMLElement,
    initialGraph: SchemaGraphData,
    options?: {
      isDark?: boolean;
      loader?: () => Promise<ThreeModule>;
    }
  ): Promise<SchemaSceneHandle | null> {
    if (!this.isWebglSupported(container.ownerDocument)) {
      return null;
    }

    const THREE = await (options?.loader ? options.loader() : import('three'));
    const width = Math.max(container.clientWidth || 640, 320);
    const height = Math.max(container.clientHeight || 280, 220);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(45, width / height, 0.1, 100);
    camera.position.set(0, 3.2, 6.8);
    camera.lookAt(0, 0, 0);

    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2));
    container.appendChild(renderer.domElement);

    const ambient = new THREE.AmbientLight(0xffffff, 0.85);
    const directional = new THREE.DirectionalLight(0xffffff, 0.9);
    directional.position.set(4, 7, 5);
    scene.add(ambient, directional);

    const graphGroup = new THREE.Group();
    scene.add(graphGroup);

    let currentGraph = initialGraph;
    let isDark = Boolean(options?.isDark);
    const disposables: { dispose: () => void }[] = [];

    const clearGroup = () => {
      while (graphGroup.children.length > 0) {
        graphGroup.remove(graphGroup.children[0]);
      }
      while (disposables.length > 0) {
        disposables.pop()?.dispose();
      }
    };

    const rebuild = () => {
      clearGroup();
      const positionById = new Map(currentGraph.nodes.map((n) => [n.id, n.position]));
      const parentColor = isDark ? 0x38bdf8 : 0x0284c7;
      const childColor = isDark ? 0xf59e0b : 0xd97706;
      const edgeColor = isDark ? 0x94a3b8 : 0x475569;

      for (const node of currentGraph.nodes) {
        const geometry = new THREE.BoxGeometry(0.95, 0.48 + Math.min(node.columnCount, 8) * 0.04, 0.65);
        const material = new THREE.MeshStandardMaterial({
          color: node.isChild ? childColor : parentColor,
          roughness: 0.35,
          metalness: 0.15
        });
        const mesh = new THREE.Mesh(geometry, material);
        mesh.position.set(node.position.x, node.position.y, node.position.z);
        graphGroup.add(mesh);
        disposables.push(geometry, material);
      }

      for (const edge of currentGraph.edges) {
        const from = positionById.get(edge.fromId);
        const to = positionById.get(edge.toId);
        if (!from || !to) {
          continue;
        }
        const points = [
          new THREE.Vector3(from.x, from.y, from.z),
          new THREE.Vector3(to.x, to.y, to.z)
        ];
        const geometry = new THREE.BufferGeometry().setFromPoints(points);
        const material = new THREE.LineBasicMaterial({ color: edgeColor });
        const line = new THREE.Line(geometry, material);
        graphGroup.add(line);
        disposables.push(geometry, material);
      }

      renderer.render(scene, camera);
    };

    rebuild();

    let frameId: number | null = null;
    let isDragging = false;
    let lastPointerX = 0;

    const onPointerDown = (event: PointerEvent) => {
      isDragging = true;
      lastPointerX = event.clientX;
    };
    const onPointerMove = (event: PointerEvent) => {
      if (!isDragging) return;
      const deltaX = event.clientX - lastPointerX;
      lastPointerX = event.clientX;
      graphGroup.rotation.y += deltaX * 0.01;
      renderer.render(scene, camera);
    };
    const onPointerUp = () => {
      isDragging = false;
    };

    renderer.domElement.addEventListener('pointerdown', onPointerDown);
    renderer.domElement.addEventListener('pointermove', onPointerMove);
    renderer.domElement.addEventListener('pointerup', onPointerUp);
    renderer.domElement.addEventListener('pointerleave', onPointerUp);

    const reducedMotion = this.prefersReducedMotion();
    if (!reducedMotion && typeof requestAnimationFrame === 'function') {
      const animate = () => {
        if (!isDragging) {
          graphGroup.rotation.y += 0.004;
        }
        renderer.render(scene, camera);
        frameId = requestAnimationFrame(animate);
      };
      frameId = requestAnimationFrame(animate);
    }

    const resizeObserver =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => {
            const w = Math.max(container.clientWidth || 640, 320);
            const h = Math.max(container.clientHeight || 280, 220);
            camera.aspect = w / h;
            camera.updateProjectionMatrix();
            renderer.setSize(w, h);
            renderer.render(scene, camera);
          })
        : null;
    resizeObserver?.observe(container);

    return {
      updateGraph: (graph: SchemaGraphData) => {
        currentGraph = graph;
        rebuild();
      },
      setTheme: (dark: boolean) => {
        isDark = dark;
        rebuild();
      },
      dispose: () => {
        if (frameId !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(frameId);
        }
        resizeObserver?.disconnect();
        renderer.domElement.removeEventListener('pointerdown', onPointerDown);
        renderer.domElement.removeEventListener('pointermove', onPointerMove);
        renderer.domElement.removeEventListener('pointerup', onPointerUp);
        renderer.domElement.removeEventListener('pointerleave', onPointerUp);
        clearGroup();
        renderer.dispose();
        renderer.domElement.remove();
      }
    };
  }
}
