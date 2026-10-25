import { describe, expect, it, vi } from 'vitest';
import { LoadingService } from './loading.service';

describe('LoadingService', () => {
  it('does not activate state if task completes before 250ms debounce', async () => {
    vi.useFakeTimers();
    const service = new LoadingService();

    expect(service.state().active).toBe(false);

    const promise = service.track(
      { context: 'sql-generation', titleKey: 'test.title', messageKey: 'test.msg' },
      async () => {
        // Tarefa rápida de 50ms
        vi.advanceTimersByTime(50);
        return 'success';
      }
    );

    expect(service.state().active).toBe(false);

    const result = await promise;
    expect(result).toBe('success');
    expect(service.state().active).toBe(false);

    vi.useRealTimers();
  });

  it('activates state if task takes more than 250ms', async () => {
    vi.useFakeTimers();
    const service = new LoadingService();

    let finished = false;
    const promise = service.track(
      { context: 'sql-generation', titleKey: 'test.title', messageKey: 'test.msg' },
      async () => {
        await new Promise((resolve) => setTimeout(resolve, 500));
        finished = true;
        return 'done';
      }
    );

    // Antes dos 250ms: inativo
    vi.advanceTimersByTime(200);
    expect(service.state().active).toBe(false);

    // Passou dos 250ms: ativo!
    vi.advanceTimersByTime(60);
    expect(service.state().active).toBe(true);
    expect(service.state().titleKey).toBe('test.title');

    // Conclui tarefa
    vi.advanceTimersByTime(250);
    const result = await promise;
    expect(finished).toBe(true);
    expect(result).toBe('done');
    expect(service.state().active).toBe(false);

    vi.useRealTimers();
  });

  it('shows and hides immediately when requested explicitly', () => {
    const service = new LoadingService();
    service.show({ context: 'sql-generation', titleKey: 'manual.title', messageKey: 'manual.msg' });
    expect(service.state().active).toBe(true);

    service.hide();
    expect(service.state().active).toBe(false);
  });
});
