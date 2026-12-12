import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';

// Shown above an event or reflection that is still a draft. Only signed-in
// admins can open a draft, so this is their preview of the real page.
export default function DraftBanner({ adminPath }: { adminPath: string }) {
  const { t } = useLanguage();
  return (
    <div role="status" className="border-b border-brand-200 bg-brand-50">
      <div className="container-xl flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:gap-4">
        <p className="text-base text-slate-900">
          <span className="font-semibold">{t('common.draft_title')}</span>{' '}
          <span className="text-slate-700">{t('common.draft_desc')}</span>
        </p>
        <Link to={adminPath} className="btn btn-outline btn-sm self-start sm:ml-auto sm:self-auto whitespace-nowrap">
          {t('common.draft_back')}
        </Link>
      </div>
    </div>
  );
}
