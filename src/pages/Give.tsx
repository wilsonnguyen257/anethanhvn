import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import SEO from '../components/SEO';
import CopyButton from '../components/CopyButton';
import { BANK_DETAILS } from '../lib/constants';

// This page intentionally has no "$20 / $50 / $100 → Continue" checkout flow:
// there is no payment processor wired up behind it, and a button that looks
// like it takes a donation but doesn't would be worse than not having one.
// Every action here — cash, bank transfer, or a direct call — hands off to a
// real person. Online giving can be added once a processor is provisioned.
export default function Give() {
  const { t } = useLanguage();
  const accountRows = [
    { label: t('give.account_name'), value: BANK_DETAILS.ACCOUNT_NAME, nums: false },
    { label: t('give.bsb'), value: BANK_DETAILS.BSB, nums: true },
    { label: t('give.account_number'), value: BANK_DETAILS.ACCOUNT_NUMBER, nums: true },
  ].filter((row) => row.value.trim());
  const hasBankDetails = accountRows.length > 0;
  const bankRows = [...accountRows, { label: t('give.reference_label'), value: t('give.reference_text'), nums: false }];

  return (
    <div className="bg-surface">
      <SEO title={t('give.title')} description={t('give.subtitle')} />

      <section className="pt-16 pb-2 text-center">
        <div className="container-xl">
          <h1 className="h1 !text-4xl md:!text-5xl">{t('give.title')}</h1>
          <p className="page-lede">{t('give.subtitle')}</p>
        </div>
        {/* The one page where gold leads — Ủng hộ is the Give action, so
            that's still its one job (DESIGN.md § Colors). */}
        <div className="mx-auto w-0.5 bg-accent-400 mt-10" style={{ height: '48px' }} />
      </section>

      <section className="py-12">
        <div className="container-xl max-w-4xl mx-auto grid gap-6 md:grid-cols-2 items-start">
          {/* Cash — the primary, most-used option today. Each card has one
              heading (no eyebrow repeating it) in the same style. */}
          <div className="card flex flex-col gap-4 md:col-span-2">
            <h2 className="text-xl font-semibold text-slate-900">{t('give.cash_donation_title')}</h2>
            <p className="text-slate-700">{t('give.cash_description')}</p>
            <ul className="space-y-2.5">
              {[t('give.sunday_mass'), t('give.special_occasions'), t('give.meet_committee')].map((line) => (
                <li key={line} className="flex items-start gap-2.5 text-slate-700">
                  <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="mt-1 h-4 w-4 shrink-0 text-brand-600"><path d="M5 12.5l4.5 4.5L19 7.5" /></svg>
                  {line}
                </li>
              ))}
            </ul>
          </div>

          {/* Bank transfer. Rows show only the details that are filled in
              (BANK_DETAILS); until then the card says who to ask, rather
              than showing rows of dashes that look broken. */}
          <div className="card flex flex-col gap-3">
            <h2 className="text-xl font-semibold text-slate-900">{t('give.bank_transfer_title')}</h2>
            <p className="text-slate-700">{hasBankDetails ? t('give.bank_transfer_desc') : t('give.bank_ask')}</p>
            <dl className="divide-y divide-slate-200 border-t border-b border-slate-200 mt-1">
              {bankRows.map((row) => (
                <div key={row.label} className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-x-3 gap-y-1 py-2.5">
                  <dt className="shrink-0 whitespace-nowrap text-slate-600">{row.label}</dt>
                  {/* The value never breaks (it's copied as one piece); if it and
                      the button don't fit side by side, the button drops below. */}
                  <dd className="flex flex-wrap items-center justify-between sm:justify-end gap-x-3 gap-y-2 sm:text-right">
                    <span className={`font-semibold text-slate-900 whitespace-nowrap ${row.nums ? 'nums-lining' : ''}`}>{row.value}</span>
                    <CopyButton value={row.value} label={row.label} />
                  </dd>
                </div>
              ))}
            </dl>
            <p className="text-sm text-slate-600">{t('give.reference_note')}</p>
          </div>

          {/* Questions: a call, or a message through the contact form. */}
          <div className="card flex flex-col gap-3">
            <h2 className="text-xl font-semibold text-slate-900">{t('give.contact_title')}</h2>
            <p className="text-slate-700">{t('give.contact_description')}</p>
            <div className="flex flex-wrap gap-3 mt-1">
              <a href="tel:0422-400-116" className="btn btn-give nums-lining">
                0422-400-116
              </a>
              <Link to="/contact?topic=other" className="btn btn-outline">
                {t('about.message')}
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section className="pb-20">
        <div className="container-xl max-w-2xl mx-auto text-center">
          <h2 className="text-xl font-serif font-bold text-slate-900 mb-3">{t('give.thank_you_title')}</h2>
          <p className="text-slate-600 leading-relaxed">{t('give.thank_you_message')}</p>
        </div>
      </section>
    </div>
  );
}
