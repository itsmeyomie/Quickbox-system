import { Injectable, signal } from '@angular/core';
import { registerLocaleData } from '@angular/common';
import localeEnKe from '@angular/common/locales/en-KE';
import localeEn from '@angular/common/locales/en';
import localeSw from '@angular/common/locales/sw';
import localeFr from '@angular/common/locales/fr';
import { environment } from '../../../environments/environment';
import { MESSAGES, MessageKey, SupportedLanguage } from './messages';

registerLocaleData(localeEn);
registerLocaleData(localeEnKe, 'en-KE');
registerLocaleData(localeSw, 'sw');
registerLocaleData(localeFr, 'fr');

@Injectable({ providedIn: 'root' })
export class I18nService {
  readonly language = signal<SupportedLanguage>(
    (environment.locale.defaultLanguage as SupportedLanguage) ?? 'en'
  );

  readonly bcp47 = signal(environment.locale.defaultBcp47);

  constructor() {
    const init = this.readStoredLanguage();
    this.language.set(init);
    this.applyBcp47(init);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = init;
    }
  }

  t(key: MessageKey): string {
    const lang = this.language();
    return MESSAGES[lang][key] ?? MESSAGES.en[key] ?? key;
  }

  setLanguage(lang: SupportedLanguage): void {
    this.language.set(lang);
    if (typeof localStorage !== 'undefined') localStorage.setItem('qbc_lang', lang);
    this.applyBcp47(lang);
    if (typeof document !== 'undefined') {
      document.documentElement.lang = lang;
    }
  }

  supportedLanguages(): SupportedLanguage[] {
    return [...environment.locale.supportedLanguages] as SupportedLanguage[];
  }

  private readStoredLanguage(): SupportedLanguage {
    if (typeof localStorage === 'undefined') {
      return environment.locale.defaultLanguage as SupportedLanguage;
    }
    const s = localStorage.getItem('qbc_lang') as SupportedLanguage | null;
    if (s && MESSAGES[s]) return s;
    return environment.locale.defaultLanguage as SupportedLanguage;
  }

  private applyBcp47(lang: SupportedLanguage): void {
    const map: Record<SupportedLanguage, string> = {
      en: 'en-KE',
      sw: 'sw',
      fr: 'fr-FR',
    };
    this.bcp47.set(map[lang] ?? environment.locale.defaultBcp47);
  }
}
