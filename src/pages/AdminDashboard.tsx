import { useState, useEffect } from "react";
import { useLanguage } from "../contexts/LanguageContext";
import { onAuthStateChanged, logout, type User } from "../lib/firebase";
import { startSessionTimeout, stopSessionTimeout } from "../lib/sessionTimeout";
import { logAuditAction } from "../lib/audit";
import { subscribeMessages } from "../lib/messages";
import SessionTimeoutWarning from "../components/SessionTimeoutWarning";
import Icon, { type IconName } from "../components/Icon";
import { Outlet, NavLink, Link, useLocation } from "react-router-dom";
import logo from "../assets/logo.png";
import SEO from "../components/SEO";

// The admin area has its own frame — the public header and footer are not
// shown here (App.tsx). Desktop: a left sidebar with an icon and a word for
// every section. Phone: a bottom tab bar within thumb reach, five tabs at
// most so every label stays readable; the less-used sections sit behind
// "More" (Thêm) together with "View site", the language switch and sign out.
type Tab = { to: string; end?: boolean; key: string; short: string; icon: IconName };

const tabs: Tab[] = [
  { to: "/admin", end: true, key: "admin.overview", short: "admin.tab_overview", icon: "dashboard" },
  { to: "/admin/events", key: "admin.manage_events", short: "admin.manage_events", icon: "events" },
  { to: "/admin/reflections", key: "admin.manage_reflections", short: "admin.manage_reflections", icon: "reflections" },
  { to: "/admin/messages", key: "admin.manage_messages", short: "admin.manage_messages", icon: "contact" },
  { to: "/admin/gallery", key: "admin.manage_gallery", short: "admin.manage_gallery", icon: "gallery" },
  { to: "/admin/ministries", key: "admin.manage_ministries", short: "admin.manage_ministries", icon: "ministries" },
];

// Phone tab bar: the first four tabs plus "More".
const PHONE_TABS = 4;

export default function AdminDashboard() {
  const { t, language, setLanguage } = useLanguage();
  const [user, setUser] = useState<User | null>(null);
  const [showTimeoutWarning, setShowTimeoutWarning] = useState(false);
  const [pendingCount, setPendingCount] = useState(0);
  const [moreOpen, setMoreOpen] = useState(false);
  const location = useLocation();

  // Track auth state and session timeout
  useEffect(() => {
    const unsub = onAuthStateChanged((u) => {
      setUser(u);
      if (u) {
        // User logged in - start session timeout tracking
        startSessionTimeout({
          onWarning: () => setShowTimeoutWarning(true),
          onTimeout: () => {
            void logAuditAction('auth.logout', { reason: 'session_timeout' });
          }
        });
      } else {
        // User logged out - stop tracking
        stopSessionTimeout();
      }
    });

    return () => {
      unsub();
      stopSessionTimeout();
    };
  }, []);

  // Unanswered messages, shown as a count next to "Messages" so nobody has
  // to open the page to find out whether someone is waiting for a reply.
  useEffect(() => {
    const unsub = subscribeMessages(
      (list) => setPendingCount(list.filter((m) => m.status === 'pending').length),
      () => setPendingCount(0)
    );
    return unsub;
  }, []);

  // Close the "More" sheet on navigation and on Escape.
  useEffect(() => { setMoreOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!moreOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMoreOpen(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [moreOpen]);

  const other = language === 'vi' ? 'en' : 'vi';
  const otherLabel = other === 'vi' ? 'Tiếng Việt' : 'English';

  const badge = (to: string, className = '') =>
    to === '/admin/messages' && pendingCount > 0 ? (
      <span className={`inline-flex min-w-6 h-6 items-center justify-center rounded-full bg-red-600 px-1.5 text-[13px] font-bold leading-none text-white tabular-nums ${className}`}>
        {pendingCount}
        <span className="sr-only"> {t('admin.messages_pending')}</span>
      </span>
    ) : null;

  const navClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-3 min-h-12 rounded-xl px-3 text-base font-semibold transition-colors duration-200 ${
      isActive ? "bg-brand-50 text-brand-700" : "text-slate-800 hover:bg-slate-100 hover:text-brand-700"
    }`;

  const phoneTabs = tabs.slice(0, PHONE_TABS);
  const moreTabs = tabs.slice(PHONE_TABS);
  const inMore = moreTabs.some((tab) => location.pathname.startsWith(tab.to));

  const tabClass = ({ isActive }: { isActive: boolean }) =>
    `relative flex flex-1 flex-col items-center justify-center gap-1 min-w-0 h-16 px-0.5 text-[13px] font-semibold leading-tight tracking-tight transition-colors duration-200 ${
      isActive ? "text-brand-700" : "text-slate-700"
    }`;

  const sideAction = "flex items-center gap-3 w-full min-h-12 rounded-xl px-3 text-base font-semibold text-slate-800 hover:bg-slate-100 hover:text-brand-700 transition-colors duration-200";

  return (
    <div className="min-h-screen bg-surface">
      <SEO title="Admin" noindex />
      <a
        href="#admin-content"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-brand-600 focus:ring-2 focus:ring-brand-600"
      >
        {t('common.skip_to_content')}
      </a>
      {showTimeoutWarning && (
        <SessionTimeoutWarning onDismiss={() => setShowTimeoutWarning(false)} />
      )}

      <div className="md:flex">
        {/* Sidebar — desktop */}
        <aside className="hidden md:flex md:flex-col md:w-64 md:shrink-0 md:sticky md:top-0 md:h-screen md:overflow-y-auto bg-white border-r border-slate-200 p-4">
          <Link to="/admin" className="flex items-center gap-3 px-2 py-2 mb-4 rounded-xl">
            <img src={logo} alt="" className="h-10 w-10 rounded-full object-cover" />
            <span className="min-w-0">
              <span className="block font-serif font-bold text-base text-slate-900 leading-tight">Anê Thành</span>
              <span className="block text-sm text-slate-700">{t('admin.dashboard')}</span>
            </span>
          </Link>

          <nav aria-label={t('admin.dashboard')} className="flex flex-col gap-1">
            {tabs.map((tab) => (
              <NavLink key={tab.to} to={tab.to} end={tab.end} className={navClass}>
                <Icon name={tab.icon} className="w-6 h-6 shrink-0" />
                <span className="flex-1 min-w-0">{t(tab.key)}</span>
                {badge(tab.to)}
              </NavLink>
            ))}
          </nav>

          <div className="flex-1" />

          <div className="flex flex-col gap-1 pt-4 border-t border-slate-200">
            <Link to="/" className={sideAction}>
              <Icon name="site" className="w-6 h-6 shrink-0" />
              {t('admin.view_site')}
            </Link>
            <button type="button" lang={other} onClick={() => setLanguage(other)} className={sideAction}>
              <span aria-hidden="true" className="w-6 text-center text-[13px] font-bold tracking-wide">{other.toUpperCase()}</span>
              {otherLabel}
            </button>
            {user && (
              <div className="mt-2 px-3 pt-3 border-t border-slate-200">
                <p className="text-sm text-slate-700">{language === 'vi' ? 'Đăng nhập với' : 'Signed in as'}</p>
                <p className="text-sm font-semibold text-slate-900 truncate" title={user.email || ''}>{user.email}</p>
              </div>
            )}
            <button
              type="button"
              onClick={() => void logout()}
              className="btn btn-outline btn-sm mt-3 w-full"
            >
              <Icon name="logout" className="w-5 h-5" />
              {t('admin.logout')}
            </button>
          </div>
        </aside>

        {/* Header — phone */}
        <header className="md:hidden flex items-center justify-between gap-3 bg-white border-b border-slate-200 px-4 h-16">
          <Link to="/admin" className="flex items-center gap-2.5 min-w-0">
            <img src={logo} alt="" className="h-9 w-9 rounded-full object-cover" />
            <span className="min-w-0">
              <span className="block font-serif font-bold text-base text-slate-900 leading-tight">Anê Thành</span>
              <span className="block text-[13px] text-slate-700 leading-tight">{t('admin.dashboard')}</span>
            </span>
          </Link>
          <Link to="/" className="inline-flex items-center gap-1.5 min-h-11 rounded-xl border border-slate-300 px-3 text-[15px] font-semibold text-slate-900 hover:border-brand-600 hover:text-brand-600">
            <Icon name="site" className="w-5 h-5" />
            {t('admin.view_site')}
          </Link>
        </header>

        <div id="admin-content" tabIndex={-1} className="flex-1 min-w-0 pb-24 md:pb-0 focus:outline-none">
          <Outlet />
        </div>
      </div>

      {/* "More" sheet — phone */}
      {moreOpen && (
        <div className="md:hidden fixed inset-0 z-40" role="dialog" aria-modal="true" aria-label={t('admin.more')}>
          <button type="button" aria-label={t('nav.close')} className="absolute inset-0 bg-slate-900/40" onClick={() => setMoreOpen(false)} />
          <div className="absolute inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] rounded-t-2xl border-t border-slate-200 bg-white p-4 pb-5">
            <nav aria-label={t('admin.more')} className="flex flex-col gap-1">
              {moreTabs.map((tab) => (
                <NavLink key={tab.to} to={tab.to} end={tab.end} className={navClass}>
                  <Icon name={tab.icon} className="w-6 h-6 shrink-0" />
                  <span className="flex-1">{t(tab.key)}</span>
                  <Icon name="chevron" className="w-5 h-5 text-slate-500" />
                </NavLink>
              ))}
              <button type="button" lang={other} onClick={() => setLanguage(other)} className={sideAction}>
                <span aria-hidden="true" className="w-6 text-center text-[13px] font-bold tracking-wide">{other.toUpperCase()}</span>
                {otherLabel}
              </button>
            </nav>
            {user && (
              <p className="mt-3 px-3 text-sm text-slate-700 truncate">
                {language === 'vi' ? 'Đăng nhập với' : 'Signed in as'} <span className="font-semibold text-slate-900">{user.email}</span>
              </p>
            )}
            <button type="button" onClick={() => void logout()} className="btn btn-outline mt-3 w-full">
              <Icon name="logout" className="w-5 h-5" />
              {t('admin.logout')}
            </button>
          </div>
        </div>
      )}

      {/* Bottom tab bar — phone */}
      <nav aria-label={t('admin.dashboard')} className="md:hidden fixed bottom-0 inset-x-0 z-50 flex bg-white border-t border-slate-200 pb-[env(safe-area-inset-bottom)]">
        {phoneTabs.map((tab) => (
          <NavLink key={tab.to} to={tab.to} end={tab.end} className={tabClass}>
            {({ isActive }) => (
              <>
                {isActive && <span aria-hidden="true" className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-brand-600" />}
                <span className="relative">
                  <Icon name={tab.icon} className="w-6 h-6" />
                  {badge(tab.to, 'absolute -top-2 -right-3.5 !min-w-5 !h-5 ring-2 ring-white')}
                </span>
                <span className="whitespace-nowrap">{t(tab.short)}</span>
              </>
            )}
          </NavLink>
        ))}
        <button
          type="button"
          aria-expanded={moreOpen}
          onClick={() => setMoreOpen((v) => !v)}
          className={tabClass({ isActive: moreOpen || inMore })}
        >
          {(moreOpen || inMore) && <span aria-hidden="true" className="absolute top-0 inset-x-3 h-[3px] rounded-b-full bg-brand-600" />}
          <Icon name={moreOpen ? 'close' : 'more'} className="w-6 h-6" />
          <span>{t('admin.more')}</span>
        </button>
      </nav>
    </div>
  );
}
