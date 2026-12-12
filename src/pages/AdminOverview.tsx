import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../contexts/LanguageContext';
import { subscribeJson } from '../lib/storage';
import { subscribeMessages, type ContactMessage } from '../lib/messages';
import { hasEventPassed, parseEventDate } from '../lib/timezone';
import { formatEventTime } from '../lib/format';
import type { Event } from '../types/content';
import type { RosterMember } from './AdminMinistries';
import Icon from '../components/Icon';
import { PageHeader, EmptyState } from '../components/admin/AdminUI';

type ReflectionSummary = { id: string; status?: 'draft' | 'published' | 'deleted' };

export default function AdminOverview() {
  const { t, language } = useLanguage();
  const [events, setEvents] = useState<Event[]>([]);
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [reflectionCount, setReflectionCount] = useState(0);
  const [teamCount, setTeamCount] = useState(0);
  // A failed read must not look like "nothing waiting".
  const [messagesError, setMessagesError] = useState(false);

  useEffect(() => {
    const unsubEvents = subscribeJson<Event[]>('events', (data) => setEvents(data || []), () => setEvents([]));
    const unsubMessages = subscribeMessages(
      (list) => { setMessages(list); setMessagesError(false); },
      () => { setMessages([]); setMessagesError(true); },
    );
    const unsubReflections = subscribeJson<ReflectionSummary[]>(
      'reflections',
      (data) => setReflectionCount((data || []).filter((r) => (r.status || 'published') === 'published').length),
      () => setReflectionCount(0)
    );
    const unsubRoster = subscribeJson<RosterMember[]>('roster', (data) => setTeamCount((data || []).length), () => setTeamCount(0));
    return () => { unsubEvents(); unsubMessages(); unsubReflections(); unsubRoster(); };
  }, []);

  const upcoming = events
    .filter((e) => (e.status || 'published') === 'published' && !hasEventPassed(e.date, e.time || '11:59 PM'))
    .sort((a, b) => parseEventDate(a.date).getTime() - parseEventDate(b.date).getTime());

  const pendingMessages = messages.filter((m) => m.status === 'pending');

  const vi = language === 'vi';
  const stats = [
    { label: t('admin.upcoming_events_count'), value: upcoming.length, to: '/admin/events', icon: 'events' as const },
    { label: vi ? 'Bài Lời Chúa' : 'Gospel posts', value: reflectionCount, to: '/admin/reflections', icon: 'reflections' as const },
    { label: t('admin.pending_messages_count'), value: messagesError ? '—' : pendingMessages.length, to: '/admin/messages', icon: 'contact' as const, alert: pendingMessages.length > 0 },
    { label: vi ? 'Người trong Ban mục vụ' : 'Council members', value: teamCount, to: '/admin/ministries', icon: 'ministries' as const },
  ];

  const dateLabel = (date: string) =>
    parseEventDate(date).toLocaleDateString(vi ? 'vi-VN' : 'en-AU', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div className="container-xl py-6 md:py-8">
      <PageHeader
        title={t('admin.overview')}
        description={vi ? 'Quý vị muốn làm gì hôm nay?' : 'What would you like to do today?'}
      />

      {/* The two jobs done most often, one tap away. */}
      <div className="grid gap-3 sm:grid-cols-2 mb-8">
        <Link to="/admin/events?new=1" className="card !p-5 flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
            <Icon name="plus" className="w-6 h-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold text-slate-900">{vi ? 'Thêm sự kiện' : 'Add an event'}</span>
            <span className="block text-[15px] text-slate-700">{vi ? 'Thánh lễ, sinh hoạt, thông báo' : 'Masses, gatherings, notices'}</span>
          </span>
          <Icon name="chevron" className="w-5 h-5 text-slate-500" />
        </Link>
        <Link to="/admin/reflections?new=1" className="card !p-5 flex items-center gap-4">
          <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-brand-600 text-white">
            <Icon name="plus" className="w-6 h-6" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block text-lg font-semibold text-slate-900">{vi ? 'Viết bài Lời Chúa' : 'Write a Gospel post'}</span>
            <span className="block text-[15px] text-slate-700">{vi ? 'Bài suy niệm hằng tuần' : 'The weekly reflection'}</span>
          </span>
          <Icon name="chevron" className="w-5 h-5 text-slate-500" />
        </Link>
      </div>

      <h2 className="text-xl font-semibold text-slate-900 mb-3">{vi ? 'Tóm tắt' : 'At a glance'}</h2>
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
        {stats.map((s) => (
          <Link key={s.to} to={s.to} className="card !p-4 sm:!p-5 flex flex-col gap-2">
            <span className={`flex h-10 w-10 items-center justify-center rounded-full ${s.alert ? 'bg-red-50 text-red-700' : 'bg-brand-50 text-brand-600'}`}>
              <Icon name={s.icon} className="w-5 h-5" />
            </span>
            <span className={`text-3xl font-bold leading-none tabular-nums ${s.alert ? 'text-red-700' : 'text-slate-900'}`}>{s.value}</span>
            <span className="text-[15px] leading-snug text-slate-800">{s.label}</span>
          </Link>
        ))}
      </div>

      <div className="grid gap-8 lg:grid-cols-[2fr_1fr] items-start mt-10">
        <section>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-xl font-semibold text-slate-900">{t('admin.upcoming_events_count')}</h2>
            <Link to="/admin/events" className="inline-flex items-center min-h-11 px-1 text-base font-semibold text-brand-600 hover:underline underline-offset-4">
              {vi ? 'Xem tất cả' : 'See all'}
            </Link>
          </div>
          {upcoming.length === 0 ? (
            <EmptyState
              icon="events"
              title={vi ? 'Không có sự kiện sắp tới' : 'No upcoming events'}
              action={<Link to="/admin/events?new=1" className="btn btn-primary"><Icon name="plus" className="w-5 h-5" />{vi ? 'Thêm sự kiện' : 'Add an event'}</Link>}
            />
          ) : (
            <ul className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {upcoming.slice(0, 5).map((event) => (
                <li key={event.id} className="border-t border-slate-200 first:border-t-0">
                  <Link to="/admin/events" className="flex items-center gap-4 px-4 py-3.5 hover:bg-slate-50 transition-colors">
                    <span className="flex w-16 shrink-0 flex-col items-center rounded-xl bg-brand-50 py-1.5 text-brand-700 whitespace-nowrap">
                      <span className="text-xl font-bold leading-none tabular-nums">{parseEventDate(event.date).getDate()}</span>
                      <span className="text-[13px] font-semibold">
                        {parseEventDate(event.date).toLocaleDateString(vi ? 'vi-VN' : 'en-AU', { month: 'short' })}
                      </span>
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-slate-900">{event.name[language] || event.name.vi}</span>
                      <span className="block text-[15px] text-slate-700">{dateLabel(event.date)} · <span className="whitespace-nowrap">{formatEventTime(event.time, language)}</span></span>
                    </span>
                    <Icon name="chevron" className="w-5 h-5 text-slate-500 shrink-0" />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section>
          <div className="flex items-center justify-between gap-3 mb-3">
            <h2 className="text-xl font-semibold text-slate-900">{t('admin.pending_messages_count')}</h2>
            <Link to="/admin/messages" className="inline-flex items-center min-h-11 px-1 text-base font-semibold text-brand-600 hover:underline underline-offset-4">
              {vi ? 'Xem tất cả' : 'See all'}
            </Link>
          </div>
          {messagesError ? (
            <p role="alert" className="rounded-2xl border border-red-200 bg-red-50 px-4 py-5 text-base text-red-800">
              {vi ? 'Không tải được tin nhắn. Kiểm tra kết nối mạng rồi tải lại trang.' : "Couldn't load messages. Check the internet connection, then reload the page."}
            </p>
          ) : pendingMessages.length === 0 ? (
            <p className="rounded-2xl border border-slate-200 bg-white px-4 py-5 text-base text-slate-800">
              {vi ? 'Không có tin nhắn nào đang chờ trả lời.' : 'No messages are waiting for a reply.'}
            </p>
          ) : (
            <ul className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              {pendingMessages.slice(0, 4).map((m) => (
                <li key={m.id} className="border-t border-slate-200 first:border-t-0">
                  <Link to={`/admin/messages?id=${encodeURIComponent(m.id)}`} className="flex items-start gap-3 px-4 py-3.5 hover:bg-slate-50 transition-colors">
                    <span className="w-10 h-10 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center text-sm font-bold shrink-0">
                      {m.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-slate-900 truncate">{m.name}</span>
                      <span className="block text-[15px] text-slate-700 truncate">{m.context || m.message}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
