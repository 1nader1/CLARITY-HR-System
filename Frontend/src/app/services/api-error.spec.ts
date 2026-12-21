import { HttpErrorResponse } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';
import { apiErrorMessage } from './api-error';

function fakeTranslate(lang: string): TranslateService {
  return { currentLang: lang, defaultLang: 'ar', instant: (key: string) => `[${key}]` } as unknown as TranslateService;
}

describe('apiErrorMessage', () => {
  it('shows the server message to English users', () => {
    const err = new HttpErrorResponse({ status: 409, error: { message: 'This email is already registered.' } });
    expect(apiErrorMessage(err, fakeTranslate('en'))).toBe('This email is already registered.');
  });

  it('shows a translated message to Arabic users', () => {
    const err = new HttpErrorResponse({ status: 409, error: { message: 'This email is already registered.' } });
    expect(apiErrorMessage(err, fakeTranslate('ar'))).toBe('[ERRORS.CONFLICT]');
  });

  it('maps the common statuses', () => {
    const t = fakeTranslate('ar');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 0 }), t)).toBe('[ERRORS.NETWORK]');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 403 }), t)).toBe('[ERRORS.FORBIDDEN]');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 429 }), t)).toBe('[ERRORS.TOO_MANY]');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 503 }), t)).toBe('[ERRORS.AI_UNAVAILABLE]');
    expect(apiErrorMessage(new HttpErrorResponse({ status: 500 }), t)).toBe('[ERRORS.SERVER]');
  });
});
