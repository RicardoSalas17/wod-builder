import { useLocale, useTranslations } from 'next-intl';
import type { ReactNode } from 'react';

import { CopyButton } from './copy-button';

/** Siempre la pública: un chat no puede llegar a localhost ni a una versión de prueba. */
const ADDRESS = 'https://wodbuilder.ricardosalas.com/api/mcp';

/*
  Los nombres de los botones salen de estas guías oficiales, en cada idioma. Si
  un chat cambia sus menús, aquí se confirma cómo se llaman ahora.
*/
const APPS = [
  {
    id: 'claude',
    settings: 'https://claude.ai/customize/connectors',
    guide: {
      es: 'https://support.claude.com/es/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
      en: 'https://support.claude.com/en/articles/11175166-get-started-with-custom-connectors-using-remote-mcp',
    },
    steps: ['open', 'add', 'paste'],
  },
  {
    id: 'chatgpt',
    settings: 'https://chatgpt.com/plugins',
    guide: {
      es: 'https://help.openai.com/es-419/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt',
      en: 'https://help.openai.com/en/articles/12584461-developer-mode-and-mcp-apps-in-chatgpt',
    },
    steps: ['open', 'add', 'paste', 'create'],
  },
] as const;

const strong = (chunks: ReactNode) => <strong>{chunks}</strong>;

export const ChatGuide = () => {
  const t = useTranslations('connect');
  const locale = useLocale() === 'es' ? 'es' : 'en';
  const labels = {
    copy: t('copy'),
    copied: t('copied'),
    failed: t('copyFailed'),
  };

  return (
    <section id="chat" className="connect" aria-labelledby="connect-title">
      <h2 id="connect-title">{t('title')}</h2>
      <p className="connect-lead">{t('lead')}</p>

      <div className="connect-copy">
        <p>
          <span>{t('address')}</span>
          <code>{ADDRESS}</code>
        </p>
        <CopyButton text={ADDRESS} labels={labels} />
      </div>

      <div className="connect-apps">
        {APPS.map(({ id, settings, guide, steps }) => (
          <div key={id}>
            <h3>{t(`${id}.name`)}</h3>
            <ol>
              {steps.map((step) => (
                <li key={step}>
                  <span>
                    {t.rich(`${id}.${step}`, {
                      b: strong,
                      a: (chunks) => (
                        <a href={settings} target="_blank" rel="noreferrer">
                          {chunks}
                        </a>
                      ),
                    })}
                  </span>
                </li>
              ))}
            </ol>
            <p className="connect-guide">
              {t(`${id}.note`)}{' '}
              <a href={guide[locale]} target="_blank" rel="noreferrer">
                {t(`${id}.guide`)}
              </a>
            </p>
          </div>
        ))}
      </div>

      <div className="connect-copy">
        <p>
          <span>{t('try')}</span>
          <q>{t('prompt')}</q>
        </p>
        <CopyButton text={t('prompt')} labels={labels} />
      </div>
      <p className="connect-guide">{t('privacy')}</p>
    </section>
  );
};
