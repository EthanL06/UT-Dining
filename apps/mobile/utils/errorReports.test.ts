import { describe, expect, it } from 'vitest';
import {
  createErrorReportFilter,
  type ErrorReportContext,
  errorReportKey,
  isOfflineError,
} from './errorReports';

const context: ErrorReportContext = {
  screen: '/location/J2_Dining',
  updateId: 'abc-123',
  updateChannel: 'production',
  runtimeVersion: '2.1.1',
  embeddedLaunch: false,
  appVariant: 'production',
};

const exception = (type: string, value: string) => ({
  event: '$exception',
  properties: { $exception_list: [{ type, value }], $lib: 'posthog-react-native' },
});

describe('errorReportKey', () => {
  it('uses the type and message of the first exception', () => {
    expect(errorReportKey(exception('TypeError', 'x is undefined').properties)).toBe(
      'TypeError:x is undefined',
    );
  });

  it('falls back to the exception message property', () => {
    expect(errorReportKey({ $exception_message: 'boom' })).toBe(':boom');
  });

  it('caps the key length', () => {
    expect(errorReportKey(exception('Error', 'a'.repeat(1000)).properties)).toHaveLength(300);
  });
});

describe('isOfflineError', () => {
  it('spots network failures', () => {
    expect(isOfflineError(exception('TypeError', 'Network request failed').properties)).toBe(true);
    expect(
      isOfflineError(
        exception('Error', 'The Internet connection appears to be offline.').properties,
      ),
    ).toBe(true);
  });

  it('keeps real bugs', () => {
    expect(isOfflineError(exception('TypeError', 'x is undefined').properties)).toBe(false);
  });
});

describe('createErrorReportFilter', () => {
  it('passes other events through untouched', () => {
    const filter = createErrorReportFilter(() => context);
    const screen = { event: '$screen', properties: { $screen_name: '/' } };
    expect(filter(screen)).toBe(screen);
  });

  it('adds the screen and update to an error report', () => {
    const filter = createErrorReportFilter(() => context);
    expect(filter(exception('TypeError', 'x is undefined'))?.properties).toMatchObject({
      $lib: 'posthog-react-native',
      screen: '/location/J2_Dining',
      update_id: 'abc-123',
      update_channel: 'production',
      runtime_version: '2.1.1',
      embedded_launch: false,
      app_variant: 'production',
    });
  });

  it('sends each error once per launch', () => {
    const filter = createErrorReportFilter(() => context);
    expect(filter(exception('TypeError', 'x is undefined'))).not.toBeNull();
    expect(filter(exception('TypeError', 'x is undefined'))).toBeNull();
    expect(filter(exception('TypeError', 'y is undefined'))).not.toBeNull();
  });

  it('stops after the per-launch cap', () => {
    const filter = createErrorReportFilter(() => context, 2);
    expect(filter(exception('Error', 'one'))).not.toBeNull();
    expect(filter(exception('Error', 'two'))).not.toBeNull();
    expect(filter(exception('Error', 'three'))).toBeNull();
  });

  it('drops offline errors without using up the cap', () => {
    const filter = createErrorReportFilter(() => context, 1);
    expect(filter(exception('TypeError', 'Network request failed'))).toBeNull();
    expect(filter(exception('Error', 'real bug'))).not.toBeNull();
  });

  it('reads the context when the error happens', () => {
    let screen = '/';
    const filter = createErrorReportFilter(() => ({ ...context, screen }));
    screen = '/map';
    expect(filter(exception('Error', 'late'))?.properties).toMatchObject({ screen: '/map' });
  });
});
