import { mapAuthError } from './authErrors';

describe('mapAuthError', () => {
  it('maps known Firebase codes to friendly text', () => {
    expect(mapAuthError({ code: 'auth/email-already-in-use' })).toMatch(/already exists/);
  });
  it('is silent when the user closes the Google popup', () => {
    expect(mapAuthError({ code: 'auth/popup-closed-by-user' })).toBeNull();
  });
  it('never leaks raw error text for unknown errors', () => {
    expect(mapAuthError({ code: 'auth/weird', message: 'Firebase: secret details' })).toBe('Something went wrong. Please try again.');
  });
});
