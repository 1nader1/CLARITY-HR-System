import { HttpErrorResponse } from '@angular/common/http';
import { TranslateService } from '@ngx-translate/core';

/**
 * Turns an API error into a message in the language the user is currently reading.
 * The API answers in English, so English users get the server's own message, while Arabic users get
 * a translated message chosen from the HTTP status.
 */
export function apiErrorMessage(err: unknown, translate: TranslateService, fallbackKey = 'ERRORS.GENERIC'): string {
  const error = err as HttpErrorResponse | undefined;
  const status = error?.status ?? 0;
  const serverMessage = typeof error?.error?.message === 'string' ? (error.error.message as string) : '';
  const lang = translate.currentLang || translate.defaultLang || 'ar';

  if (status !== 0 && serverMessage && lang === 'en') {
    return serverMessage;
  }

  switch (status) {
    case 0: return translate.instant('ERRORS.NETWORK');
    case 400: return translate.instant(fallbackKey === 'ERRORS.GENERIC' ? 'ERRORS.VALIDATION' : fallbackKey);
    case 401: return translate.instant('LOGIN.SESSION_EXPIRED');
    case 403: return translate.instant('ERRORS.FORBIDDEN');
    case 404: return translate.instant('ERRORS.NOT_FOUND');
    case 409: return translate.instant('ERRORS.CONFLICT');
    case 429: return translate.instant('ERRORS.TOO_MANY');
    case 502: return translate.instant('ERRORS.AI_BAD');
    case 503: return translate.instant('ERRORS.AI_UNAVAILABLE');
    default: return translate.instant(status >= 500 ? 'ERRORS.SERVER' : fallbackKey);
  }
}
