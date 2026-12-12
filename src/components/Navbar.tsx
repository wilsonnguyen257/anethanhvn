import { useEffect, useState } from "react";
import { NavLink, Link, useLocation } from "react-router-dom";
import { useLanguage } from "../contexts/LanguageContext";
import { IS_FIREBASE_CONFIGURED, onAuthStateChanged, logout, type User } from "../lib/firebase";
import { CHURCH_INFO } from "../lib/constants";
import Icon, { type IconName } from "./Icon";
import logo from "../assets/logo.png";

// Primary nav. Giờ lễ is answered by the homepage hero (this Sunday's date,
// time and place), not a separate nav item. Every item carries an icon in the
// phone menu so it can be found by shape as well as by word.
const links: { to: string; key: string; icon: IconName }[] = [
  { to: "/about", key: "nav.about", icon: "about" },
  { to: "/events", key: "nav.events", icon: "events" },
  { to: "/reflections", key: "nav.reflections", icon: "reflections" },
  { to: "/ministries", key: "nav.ministries", icon: "ministries" },
  { to: "/gallery", key: "nav.gallery", icon: "gallery" },
  { to: "/contact", key: "nav.contact", icon: "contact" },
];

export default function Navbar() {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const location = useLocation();

  useEffect(() => {
    if (!IS_FIREBASE_CONFIGURED) return;
    const unsub = onAuthStateChanged((u) => setUser(u));
    return () => {
      try {
        if (unsub && typeof unsub === 'function') {
          unsub();
        }
      } catch {
        /* noop */
      }
    };
  }, []);

  // Close the phone menu whenever the page changes (back button included),
  // and let Escape close it too.
  useEffect(() => { setOpen(false); }, [location.pathname]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [open]);

  // Desktop: the current page gets a tinted pill — a status indicator, the
  // one place besides chips where DESIGN.md allows rounded-full.
  const desktopItem = (to: string, label: string) => (
    <NavLink
      key={to}
      to={to}
      className={({ isActive }) =>
        `inline-flex items-center min-h-11 rounded-full px-3.5 text-base font-semibold whitespace-nowrap transition-colors duration-200 ${
          isActive
            ? "bg-brand-50 text-brand-700"
            : "text-slate-800 hover:bg-slate-100 hover:text-slate-900"
        }`
      }
    >
      {label}
    </NavLink>
  );

  // Desktop: two labelled segments, the current one marked — readable at a
  // glance without knowing what "VI | EN" means.
  const languageToggle = (
    <div role="group" aria-label={t('nav.language')} className="inline-flex rounded-xl border border-slate-300 p-0.5">
      {(['vi', 'en'] as const).map((lang) => (
        <button
          key={lang}
          type="button"
          lang={lang}
          aria-pressed={language === lang}
          onClick={() => setLanguage(lang)}
          className={`min-h-10 rounded-[10px] px-3 text-[15px] font-semibold whitespace-nowrap transition-colors duration-200 ${
            language === lang ? "bg-brand-600 text-white" : "text-slate-800 hover:text-brand-600"
          }`}
        >
          {lang === 'vi' ? 'Tiếng Việt' : 'English'}
        </button>
      ))}
    </div>
  );

  // Phones: one button that names the *other* language in that language —
  // "English" on the Vietnamese site, "Tiếng Việt" on the English one — so
  // switching is a single tap from any page, without opening the menu.
  const other = language === 'vi' ? 'en' : 'vi';
  const languageSwitch = (
    <button
      type="button"
      lang={other}
      onClick={() => setLanguage(other)}
      className="inline-flex items-center min-h-11 rounded-xl border border-slate-300 px-3 text-[15px] font-semibold text-slate-900 hover:border-brand-600 hover:text-brand-600 transition-colors duration-200"
    >
      {other === 'vi' ? 'Tiếng Việt' : 'English'}
    </button>
  );

  const mobileItem = (to: string, label: string, icon: IconName, end = false) => (
    <li key={to}>
      <NavLink
        to={to}
        end={end}
        className={({ isActive }) =>
          `flex items-center gap-4 min-h-14 rounded-xl px-3 text-lg font-semibold transition-colors duration-200 ${
            isActive ? "bg-brand-50 text-brand-700" : "text-slate-900 hover:bg-slate-100"
          }`
        }
      >
        <Icon name={icon} className="w-6 h-6 shrink-0 text-brand-600" />
        <span className="flex-1">{label}</span>
        <Icon name="chevron" className="w-5 h-5 shrink-0 text-slate-500" />
      </NavLink>
    </li>
  );

  return (
    // Nothing is sticky — the header scrolls away with the page. A flat white
    // bar on the warm paper; no transparency or blur.
    <header className="border-b border-slate-200 bg-white">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-50 focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:font-semibold focus:text-brand-600 focus:ring-2 focus:ring-brand-600"
      >
        {t('common.skip_to_content')}
      </a>
      {/* Signed in: a thin bar above the public header with the way into
          the admin area and Sign out. It keeps these two out of the main
          menu, which has no room for them on a laptop (labels wrapped onto
          two lines), and keeps the menu exactly as visitors see it. */}
      {IS_FIREBASE_CONFIGURED && user && (
        <div className="bg-brand-700 text-white">
          <div className="container-xl flex min-h-11 items-center gap-2 text-[15px]">
            <span className="hidden sm:inline truncate text-white/90">
              {t('nav.signed_in_as')} <span className="font-semibold text-white">{user.email}</span>
            </span>
            <Link
              to="/admin"
              className="inline-flex items-center gap-2 min-h-11 rounded-lg px-2 font-semibold whitespace-nowrap hover:underline underline-offset-4 sm:ml-auto"
            >
              <Icon name="dashboard" className="w-5 h-5 max-[359px]:hidden" />
              {t('nav.admin')}
            </Link>
            <button
              type="button"
              onClick={() => void logout()}
              className="ml-auto sm:ml-0 inline-flex items-center gap-2 min-h-11 rounded-lg px-2 font-semibold whitespace-nowrap hover:underline underline-offset-4"
            >
              <Icon name="logout" className="w-5 h-5 max-[359px]:hidden" />
              {t('nav.sign_out')}
            </button>
          </div>
        </div>
      )}
      <div className="container-xl flex h-[72px] items-center gap-2">
        <Link to="/" className="flex items-center gap-2.5 h-full min-w-0 mr-auto">
          <img src={logo} alt="" className="h-10 w-10 shrink-0 rounded-full object-cover" />
          <span className="hidden min-[400px]:inline font-serif font-bold text-slate-900 text-xl whitespace-nowrap" aria-hidden="true">Anê Thành</span>
          <span className="sr-only">{t('nav.logo_alt')}</span>
        </Link>

        <nav aria-label={t('nav.menu')} className="hidden shrink-0 items-center gap-1 xl:flex">
          {links.map((link) => desktopItem(link.to, t(link.key)))}

          <div className="ml-3 pl-4 border-l border-slate-200">{languageToggle}</div>

          {/* Give — the one accent (gold) button on the site, and only ever this one. */}
          <NavLink to="/give" className="btn-give ml-3 inline-flex items-center min-h-11 rounded-xl px-5 text-base font-semibold whitespace-nowrap">
            {t('nav.give')}
          </NavLink>
        </nav>

        {/* Below xl: the language switch and a labelled Menu button. A word
            beside the icon, because "three lines" isn't obvious to everyone. */}
        <div className="flex items-center gap-2 xl:hidden">
          {languageSwitch}
          <button
            type="button"
            className="inline-flex items-center gap-2 min-h-11 rounded-xl border border-slate-300 px-3 text-[15px] font-semibold text-slate-900 hover:border-brand-600 transition-colors duration-200"
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? t('nav.close_menu') : t('nav.open_menu')}
            aria-expanded={open}
            aria-controls="mobile-menu"
          >
            <Icon name={open ? 'close' : 'menu'} className="w-6 h-6" />
            <span aria-hidden="true">{open ? t('nav.close') : t('nav.menu')}</span>
          </button>
        </div>
      </div>

      {open && (
        <div id="mobile-menu" className="xl:hidden border-t border-slate-200 bg-white animate-fade">
          <nav aria-label={t('nav.menu')} className="container-xl py-3">
            <ul className="space-y-1">
              {mobileItem('/', t('nav.home'), 'home', true)}
              {links.map((l) => mobileItem(l.to, t(l.key), l.icon))}
            </ul>

            {/* The two things people most often come to do, as full-width buttons. */}
            <div className="mt-4 pt-4 border-t border-slate-200 grid gap-3 sm:grid-cols-2">
              <NavLink to="/give" className="btn btn-give w-full">
                <Icon name="give" className="w-5 h-5" />
                {t('nav.give')}
              </NavLink>
              <a href={`tel:${CHURCH_INFO.PHONE}`} className="btn btn-outline w-full">
                <Icon name="phone" className="w-5 h-5" />
                {t('home.call')} <span className="nums-lining whitespace-nowrap">{CHURCH_INFO.PHONE_DISPLAY}</span>
              </a>
            </div>

          </nav>
        </div>
      )}
    </header>
  );
}
