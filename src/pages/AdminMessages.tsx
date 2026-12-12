import { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { useLanguage } from '../contexts/LanguageContext';
import { subscribeMessages, markMessageAnswered, type ContactMessage } from '../lib/messages';
import { PageHeader, Segmented, EmptyState } from '../components/admin/AdminUI';
import Icon from '../components/Icon';

// There's no outbound email sending wired into this app — "Reply" hands off
// to the volunteer's own email client via mailto:, prefilled. Marking a
// message answered is a separate, explicit action so the queue reflects
// what's actually been dealt with, not just opened.
//
// Desktop shows the list and the open message side by side. A phone shows
// one at a time: the list, then the message with a "Back" link.
export default function AdminMessages() {
  const { t, language } = useLanguage();
  const vi = language === 'vi';
  const [messages, setMessages] = useState<ContactMessage[]>([]);
  const [tab, setTab] = useState<'pending' | 'answered'>('pending');
  const [searchParams] = useSearchParams();
  const [selectedId, setSelectedId] = useState<string | null>(searchParams.get('id'));
  const [marking, setMarking] = useState(false);
  // A failed read must not look like an empty inbox.
  const [loadError, setLoadError] = useState(false);

  useEffect(() => {
    const unsub = subscribeMessages(
      (list) => { setMessages(list); setLoadError(false); },
      () => { setMessages([]); setLoadError(true); },
    );
    return unsub;
  }, []);

  const pendingCount = messages.filter((m) => m.status === 'pending').length;
  const answeredCount = messages.length - pendingCount;
  const filtered = messages.filter((m) => m.status === tab);
  // On a phone, only an explicitly opened message is shown; on desktop the
  // first one is open by default.
  const opened = filtered.find((m) => m.id === selectedId) || null;
  const selected = opened || filtered[0] || null;

  const formatDate = (iso: string) =>
    new Date(iso).toLocaleDateString(vi ? 'vi-VN' : 'en-AU', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

  const markAnswered = async (m: ContactMessage) => {
    setMarking(true);
    try {
      await markMessageAnswered(m.id);
      toast.success(vi ? 'Đã chuyển sang “Đã trả lời”.' : 'Moved to “Answered”.');
      setSelectedId(null);
    } catch {
      toast.error(vi ? 'Không lưu được. Vui lòng thử lại.' : 'Could not save. Please try again.');
    } finally {
      setMarking(false);
    }
  };

  return (
    <div className="container-xl py-6 md:py-8">
      <PageHeader
        title={t('admin.manage_messages')}
        description={vi
          ? 'Tin nhắn gửi từ trang Liên hệ. Trả lời qua email, rồi bấm “Đánh dấu đã trả lời”.'
          : 'Messages sent from the Contact page. Reply by email, then press “Mark as answered”.'}
      />

      <div className="mb-4">
        <Segmented
          label={vi ? 'Hiển thị' : 'Show'}
          value={tab}
          onChange={(v) => { setTab(v); setSelectedId(null); }}
          options={[
            { value: 'pending', label: vi ? 'Chờ trả lời' : 'Waiting', count: pendingCount },
            { value: 'answered', label: t('admin.messages_answered'), count: answeredCount },
          ]}
        />
      </div>

      {loadError ? (
        <div role="alert">
          <EmptyState
            icon="contact"
            title={vi ? 'Không tải được tin nhắn' : "Couldn't load messages"}
            description={vi ? 'Kiểm tra kết nối mạng rồi tải lại trang.' : 'Check the internet connection, then reload the page.'}
            action={
              <button type="button" className="btn btn-primary" onClick={() => window.location.reload()}>
                {vi ? 'Tải lại trang' : 'Reload page'}
              </button>
            }
          />
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon="contact"
          title={tab === 'pending'
            ? (vi ? 'Không có tin nhắn nào đang chờ' : 'No messages waiting')
            : (vi ? 'Chưa có tin nhắn nào đã trả lời' : 'No answered messages yet')}
          description={tab === 'pending' ? (vi ? 'Tin nhắn mới sẽ hiện ở đây.' : 'New messages will appear here.') : undefined}
        />
      ) : (
        <div className="lg:grid lg:grid-cols-[minmax(280px,1fr)_2fr] lg:gap-6 items-start">
          {/* List */}
          <ul className={`${opened ? 'hidden lg:block' : ''} overflow-hidden rounded-2xl border border-slate-200 bg-white`}>
            {filtered.map((m) => {
              const isSel = selected?.id === m.id;
              return (
                <li key={m.id} className="border-t border-slate-200 first:border-t-0">
                  <button
                    type="button"
                    onClick={() => { setSelectedId(m.id); window.scrollTo({ top: 0 }); }}
                    aria-current={isSel ? 'true' : undefined}
                    className={`w-full text-left flex items-start gap-3 px-4 py-3.5 transition-colors ${isSel ? 'lg:bg-brand-50' : 'hover:bg-slate-50'}`}
                  >
                    <span className="w-10 h-10 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center text-sm font-bold shrink-0">
                      {m.name.slice(0, 2).toUpperCase()}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-base font-semibold text-slate-900 truncate">{m.name}</span>
                      <span className="block text-[15px] text-slate-700 truncate">{m.context || m.message}</span>
                      <span className="block text-sm text-slate-700 mt-0.5">{formatDate(m.createdAt)}</span>
                    </span>
                    <Icon name="chevron" className="lg:hidden w-5 h-5 text-slate-500 shrink-0 mt-2.5" />
                  </button>
                </li>
              );
            })}
          </ul>

          {/* Open message */}
          {selected && (
            <article className={`${opened ? '' : 'hidden lg:block'} rounded-2xl border border-slate-200 bg-white p-5 md:p-6`}>
              {opened && (
                <button
                  type="button"
                  onClick={() => setSelectedId(null)}
                  className="lg:hidden inline-flex items-center gap-2 min-h-11 -ml-1 px-1 mb-3 rounded-lg text-base font-semibold text-brand-600"
                >
                  <Icon name="back" className="w-5 h-5" />
                  {vi ? 'Tất cả tin nhắn' : 'All messages'}
                </button>
              )}
              <div className="flex items-start gap-3 pb-4 border-b border-slate-200">
                <span className="w-12 h-12 rounded-full bg-brand-50 text-brand-700 flex items-center justify-center text-base font-bold shrink-0">
                  {selected.name.slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0">
                  <p className="text-lg font-semibold text-slate-900">{selected.name}</p>
                  <a href={`mailto:${selected.email}`} className="link text-base break-all">{selected.email}</a>
                  <p className="text-[15px] text-slate-700 mt-0.5">{formatDate(selected.createdAt)}</p>
                  {selected.context && <p className="text-[15px] text-slate-700">{vi ? 'Về:' : 'About:'} {selected.context}</p>}
                </div>
              </div>
              <p className="py-5 text-base text-slate-900 leading-relaxed whitespace-pre-wrap measure-prose">{selected.message}</p>
              <div className="flex flex-col gap-3 sm:flex-row">
                <a
                  href={`mailto:${selected.email}?subject=${encodeURIComponent('Re: ' + (selected.context || 'Anê Thành'))}`}
                  className="btn btn-primary"
                >
                  <Icon name="contact" className="w-5 h-5" />
                  {t('admin.reply_via_email')}
                </a>
                {selected.status === 'pending' && (
                  <button type="button" onClick={() => void markAnswered(selected)} disabled={marking} className="btn btn-outline">
                    <Icon name="check" className="w-5 h-5" />
                    {vi ? 'Đánh dấu đã trả lời' : 'Mark as answered'}
                  </button>
                )}
              </div>
            </article>
          )}
        </div>
      )}
    </div>
  );
}
