import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import toast from 'react-hot-toast';
import { v4 as uuidv4 } from 'uuid';
import { useLanguage } from '../contexts/LanguageContext';
import { getJson, saveItem, deleteItem } from '../lib/storage';
import { logAuditAction } from '../lib/audit';
import { IS_FIREBASE_CONFIGURED, storage as fbStorage } from '../lib/firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import BilingualForm from '../components/forms/BilingualForm';
import type { Event } from '../types/content';
import { compressImage } from '../lib/image';
import { sanitizeRichHtml } from '../lib/sanitizeHtml';
import { validateImageFile, validateOptionalExternalUrl } from '../lib/validation';
import ImageCropModal from '../components/admin/ImageCropModal';
import { PageHeader, Segmented, SearchField, EmptyState, Pagination, Spinner, FormActions, FieldLabel, fieldClass } from '../components/admin/AdminUI';
import Icon from '../components/Icon';
import { parseEventDate, hasEventPassed } from '../lib/timezone';
import { formatEventTime, shortLocation } from '../lib/format';

const blankForm = () => ({
  nameVi: '',
  nameEn: '',
  date: new Date().toISOString().split('T')[0],
  time: '5:00 PM',
  location: '',
  contentVi: '',
  contentEn: '',
  thumbnail: '',
  thumbnailFull: '',
  facebookLink: '',
  youtubeLink: '',
  driveLink: '',
});

export default function AdminEvents() {
  const { t, language } = useLanguage();
  const [events, setEvents] = useState<Event[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'draft' | 'archive'>('active');
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const retentionDays = 90;
  
  // Management State
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: 'date' | 'name', direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 20;

  const [formData, setFormData] = useState(blankForm);
  // The list is the page; the form opens on "Add event" or "Edit" and
  // closes again after saving. formBaseline remembers what the form held
  // when it opened, so closing it with unsaved changes asks first.
  const [formOpen, setFormOpen] = useState(false);
  const formBaseline = useRef(JSON.stringify(blankForm()));
  const isDirty = JSON.stringify(formData) !== formBaseline.current;

  // Load events
  useEffect(() => {
    loadEvents();
  }, []);

  const loadEvents = async () => {
    const data = await getJson<Event[]>('events');
    setEvents(data || []);
  };

  // Reset form
  const resetForm = () => {
    const blank = blankForm();
    setFormData(blank);
    formBaseline.current = JSON.stringify(blank);
    setEditingId(null);
  };

  const openNew = () => {
    resetForm();
    setFormOpen(true);
    window.scrollTo({ top: 0 });
  };

  const closeForm = () => {
    if (isDirty && !confirm(language === 'vi' ? 'Bỏ các thay đổi chưa lưu?' : 'Discard unsaved changes?')) return;
    resetForm();
    setFormOpen(false);
    window.scrollTo({ top: 0 });
  };

  // /admin/events?new=1 (the dashboard's quick action) opens an empty form.
  const [searchParams, setSearchParams] = useSearchParams();
  useEffect(() => {
    if (searchParams.get('new') !== '1') return;
    openNew();
    setSearchParams({}, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  // Leaving the page (reload, close tab) with unsaved changes asks first.
  useEffect(() => {
    if (!formOpen || !isDirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [formOpen, isDirty]);

  // Edit event
  const handleEdit = (e: Event) => {
    const loaded = {
      nameVi: e.name?.vi || '',
      nameEn: e.name?.en || '',
      date: e.date || new Date().toISOString().split('T')[0],
      time: e.time || '5:00 PM',
      location: e.location || '',
      contentVi: e.content?.vi || '',
      contentEn: e.content?.en || '',
      thumbnail: e.thumbnail || '',
      thumbnailFull: e.thumbnailFull || '',
      facebookLink: e.facebookLink || '',
      youtubeLink: e.youtubeLink || '',
      driveLink: e.driveLink || '',
    };
    setFormData(loaded);
    formBaseline.current = JSON.stringify(loaded);
    setEditingId(e.id);
    setFormOpen(true);
    window.scrollTo({ top: 0 });
  };

  // Upload image
  const handleImageUpload = async (file: File) => {
    if (!IS_FIREBASE_CONFIGURED || !fbStorage) return '';

    const fileError = validateImageFile(file);
    if (fileError) {
      toast.error(fileError);
      return '';
    }
    
    setUploading(true);
    try {
      const compressedFile = await compressImage(file);
      const filename = `events/${uuidv4()}-${compressedFile.name}`;
      const storageRef = ref(fbStorage, filename);
      await uploadBytes(storageRef, compressedFile);
      const url = await getDownloadURL(storageRef);
      return url;
    } catch {
      toast.error('Upload failed');
      return '';
    } finally {
      setUploading(false);
    }
  };

  // Save (create or update)
  // mode: 'publish' puts it on the website, 'draft' keeps it hidden,
  // 'keep' saves an edit without changing whether it is published.
  const handleSave = async (mode: 'publish' | 'draft' | 'keep' = 'keep') => {
    // Validate required fields to prevent blank events
    if (!formData.nameVi.trim() || !formData.date || !formData.time || !formData.location.trim()) {
      toast.error(language === 'vi' ? 'Vui lòng điền đầy đủ Tên, Ngày, Giờ và Địa điểm.' : 'Please fill in Name, Date, Time, and Location.');
      return;
    }

    // English is optional at entry time, but the public site reads name.en /
    // content.en directly — fall back to the Vietnamese text so an event
    // never renders blank when the English tab is left empty.
    const nameEn = formData.nameEn.trim() || formData.nameVi;
    const contentEnRaw = formData.contentEn.trim() || formData.contentVi;

    const sanitizedContentVi = sanitizeRichHtml(formData.contentVi);
    const sanitizedContentEn = sanitizeRichHtml(contentEnRaw);
    const facebook = validateOptionalExternalUrl(formData.facebookLink, 'facebook');
    const youtube = validateOptionalExternalUrl(formData.youtubeLink, 'youtube');
    const drive = validateOptionalExternalUrl(formData.driveLink, 'drive');

    const linkError = facebook.error || youtube.error || drive.error;
    if (linkError) {
      toast.error(linkError);
      return;
    }

    const existingStatus = editingId ? events.find(e => e.id === editingId)?.status : undefined;
    const nextStatus: Event['status'] =
      mode === 'publish' ? 'published' : mode === 'draft' ? 'draft' : existingStatus === 'draft' ? 'draft' : 'published';

    const event: Event = editingId
      ? {
          ...events.find(e => e.id === editingId)!,
          status: nextStatus,
          name: { vi: formData.nameVi, en: nameEn },
          date: formData.date,
          time: formData.time,
          location: formData.location,
          content: { vi: sanitizedContentVi, en: sanitizedContentEn },
          thumbnail: formData.thumbnail,
          thumbnailFull: formData.thumbnailFull,
          facebookLink: facebook.normalized,
          youtubeLink: youtube.normalized,
          driveLink: drive.normalized,
        }
      : {
          id: uuidv4(),
          name: { vi: formData.nameVi, en: nameEn },
          date: formData.date,
          time: formData.time,
          location: formData.location,
          content: { vi: sanitizedContentVi, en: sanitizedContentEn },
          thumbnail: formData.thumbnail,
          thumbnailFull: formData.thumbnailFull,
          facebookLink: facebook.normalized,
          youtubeLink: youtube.normalized,
          driveLink: drive.normalized,
          status: nextStatus,
        };

    const updated = editingId
      ? events.map(e => e.id === editingId ? event : e)
      : [...events, event];

    setIsSubmitting(true);
    try {
      await Promise.all([
        saveItem('events', event),
        logAuditAction(editingId ? 'event.update' : 'event.create', { id: event.id })
      ]);
      
      setEvents(updated);
      resetForm();
      setFormOpen(false);
      window.scrollTo({ top: 0 });
      setActiveTab(nextStatus === 'draft' ? 'draft' : 'active');
      setCurrentPage(1);
      toast.success(nextStatus === 'draft'
        ? (language === 'vi' ? 'Đã lưu nháp. Bấm “Xem trước” để xem trước khi đăng.' : 'Draft saved. Press “Preview” to check it before publishing.')
        : (language === 'vi' ? 'Đã lưu thành công!' : 'Saved successfully!'));
    } catch (err) {
      console.error('Save error:', err);
      toast.error(language === 'vi' ? 'Lỗi khi lưu. Vui lòng thử lại.' : 'Error saving. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete event
  const handleDelete = async (id: string) => {
    // Immediate UI update for better UX
    if (!confirm(language === 'vi' ? 'Chuyển sự kiện này vào lưu trữ?\n\nSự kiện sẽ không còn hiện trên trang web. Quý vị có thể khôi phục trong 90 ngày.' : 'Move this event to the archive?\n\nIt will no longer show on the website. You can restore it within 90 days.')) return;
    
    setDeletingId(id);
    
    // Optimistically update the UI
    const originalEvents = [...events];
    const updated: Event[] = events.map(e => e.id === id ? { ...e, status: 'deleted' as const, archivedFrom: e.status === 'draft' ? 'draft' as const : 'published' as const, deletedAt: new Date().toISOString() } : e);
    const eventToUpdate = updated.find(e => e.id === id);
    if (!eventToUpdate) return;

    setEvents(updated);

    // Perform the actual save in the background
    try {
      // Don't await the toast, just show it immediately
      toast.success(language === 'vi' ? 'Đã lưu trữ sự kiện!' : 'Event archived!');
      
      await Promise.all([
        saveItem('events', eventToUpdate),
        logAuditAction('event.delete', { id }),
      ]);
    } catch (err) {
      console.error('Delete error:', err);
      // Revert UI on error
      setEvents(originalEvents);
      toast.error(language === 'vi' ? 'Lỗi khi lưu trữ.' : 'Error archiving.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestore = async (id: string) => {
    setRestoringId(id);
    const updated: Event[] = events.map(e => e.id === id ? { ...e, status: e.archivedFrom === 'draft' ? 'draft' as const : 'published' as const, archivedFrom: undefined, deletedAt: undefined } : e);
    const eventToUpdate = updated.find(e => e.id === id);
    if (!eventToUpdate) return;

    try {
      await Promise.all([
        saveItem('events', eventToUpdate),
        logAuditAction('event.update', { id })
      ]);
      setEvents(updated);
      toast.success(language === 'vi' ? 'Đã khôi phục sự kiện!' : 'Event restored!');
    } catch (err) {
      console.error('Restore error:', err);
      toast.error(language === 'vi' ? 'Lỗi khi khôi phục.' : 'Error restoring.');
    } finally {
      setRestoringId(null);
    }
  };

  // Puts a draft on the website.
  const handlePublish = async (id: string) => {
    setPublishingId(id);
    const updated: Event[] = events.map(e => e.id === id ? { ...e, status: 'published' as const } : e);
    const item = updated.find(e => e.id === id);
    if (!item) {
      setPublishingId(null);
      return;
    }
    try {
      await Promise.all([
        saveItem('events', item),
        logAuditAction('event.update', { id }),
      ]);
      setEvents(updated);
      toast.success(language === 'vi' ? 'Đã đăng lên trang web!' : 'Published on the website!');
    } catch (err) {
      console.error('Publish error:', err);
      toast.error(language === 'vi' ? 'Lỗi khi đăng. Vui lòng thử lại.' : 'Error publishing. Please try again.');
    } finally {
      setPublishingId(null);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    // Immediate UI update for better UX
    if (!confirm(language === 'vi' ? 'Xóa vĩnh viễn sự kiện này?\n\nViệc này không thể hoàn tác.' : 'Delete this event forever?\n\nThis cannot be undone.')) return;
    
    setDeletingId(id);
    
    // Optimistically update the UI
    const originalEvents = [...events];
    const updated = events.filter(e => e.id !== id);
    setEvents(updated);

    const event = originalEvents.find(e => e.id === id);

    // Perform the actual save in the background
    try {
      // Don't await the toast, just show it immediately
      toast.success(language === 'vi' ? 'Đã xóa vĩnh viễn!' : 'Permanently deleted!');
      
      await Promise.all([
        deleteItem('events', id),
        logAuditAction('event.delete', { id }),
        (async () => {
          if (event?.thumbnail && IS_FIREBASE_CONFIGURED && fbStorage) {
            try {
              const fileRef = ref(fbStorage, event.thumbnail);
              await deleteObject(fileRef);
            } catch {
              void 0;
            }
          }
        })(),
        (async () => {
          if (event?.thumbnailFull && event.thumbnailFull !== event.thumbnail && IS_FIREBASE_CONFIGURED && fbStorage) {
            try {
              const fileRef = ref(fbStorage, event.thumbnailFull);
              await deleteObject(fileRef);
            } catch {
              void 0;
            }
          }
        })()
      ]);
    } catch (err) {
      console.error('Permanent delete error:', err);
      // Revert UI on error
      setEvents(originalEvents);
      toast.error(language === 'vi' ? 'Lỗi khi xóa vĩnh viễn.' : 'Error permanently deleting.');
    } finally {
      setDeletingId(null);
    }
  };

  // --- Management Logic ---

  // Filter and Sort
  const filteredEvents = events
    .filter(e => {
      if (activeTab === 'active' && (e.status === 'deleted' || e.status === 'draft')) return false;
      if (activeTab === 'draft' && e.status !== 'draft') return false;
      if (activeTab === 'archive' && e.status !== 'deleted') return false;
      
      if (!searchTerm) return true;
      const searchLower = searchTerm.toLowerCase();
      
      // Safe access properties to prevent crashes
      const nameVi = e.name?.vi?.toLowerCase() || '';
      const nameEn = e.name?.en?.toLowerCase() || '';
      const location = e.location?.toLowerCase() || '';
      const date = e.date || '';

      return (
        nameVi.includes(searchLower) ||
        nameEn.includes(searchLower) ||
        location.includes(searchLower) ||
        date.includes(searchLower)
      );
    })
    .sort((a, b) => {
      if (sortConfig.key === 'date') {
        return sortConfig.direction === 'asc' 
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date);
      } else {
        const nameA = a.name?.vi || a.name?.en || '';
        const nameB = b.name?.vi || b.name?.en || '';
        return sortConfig.direction === 'asc'
          ? nameA.localeCompare(nameB)
          : nameB.localeCompare(nameA);
      }
    });

  // Pagination
  const totalPages = Math.ceil(filteredEvents.length / itemsPerPage);
  const paginatedEvents = filteredEvents.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const vi = language === 'vi';
  const locale = vi ? 'vi-VN' : 'en-AU';
  // Written out in full ("Thứ Hai, 1 tháng 3, 2027"), not as 2027-03-01.
  const formatDate = (d: string) =>
    d ? parseEventDate(d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const daysLeft = (e: Event) =>
    e.deletedAt ? Math.max(0, retentionDays - Math.floor((Date.now() - new Date(e.deletedAt).getTime()) / (1000 * 60 * 60 * 24))) : retentionDays;
  const draftCount = events.filter((e) => e.status === 'draft').length;
  const archiveCount = events.filter((e) => e.status === 'deleted').length;
  const activeCount = events.length - draftCount - archiveCount;
  const eventName = (e: Event) => e.name?.vi || e.name?.en || (vi ? 'Sự kiện chưa có tên' : 'Unnamed event');

  const rowActions = (e: Event) =>
    activeTab === 'draft' ? (
      <>
        <Link to={`/events/${e.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
          <Icon name="eye" className="w-5 h-5" />
          {vi ? 'Xem trước' : 'Preview'}
        </Link>
        <button type="button" onClick={() => handlePublish(e.id)} disabled={publishingId === e.id} className="btn btn-primary btn-sm">
          {publishingId === e.id ? <Spinner /> : <Icon name="check" className="w-5 h-5" />}
          {vi ? 'Đăng' : 'Publish'}
        </button>
        <button type="button" onClick={() => handleEdit(e)} className="btn btn-outline btn-sm">
          <Icon name="edit" className="w-5 h-5" />
          {vi ? 'Sửa' : 'Edit'}
        </button>
        <button type="button" onClick={() => handleDelete(e.id)} disabled={deletingId === e.id} className="btn btn-danger btn-sm">
          {deletingId === e.id ? <Spinner /> : <Icon name="archive" className="w-5 h-5" />}
          {vi ? 'Lưu trữ' : 'Archive'}
        </button>
      </>
    ) : activeTab === 'active' ? (
      <>
        <button type="button" onClick={() => handleEdit(e)} className="btn btn-outline btn-sm">
          <Icon name="edit" className="w-5 h-5" />
          {vi ? 'Sửa' : 'Edit'}
        </button>
        <button type="button" onClick={() => handleDelete(e.id)} disabled={deletingId === e.id} className="btn btn-danger btn-sm">
          {deletingId === e.id ? <Spinner /> : <Icon name="archive" className="w-5 h-5" />}
          {vi ? 'Lưu trữ' : 'Archive'}
        </button>
      </>
    ) : (
      <>
        <button type="button" onClick={() => handleRestore(e.id)} disabled={restoringId === e.id} className="btn btn-outline btn-sm">
          {restoringId === e.id ? <Spinner /> : <Icon name="restore" className="w-5 h-5" />}
          {vi ? 'Khôi phục' : 'Restore'}
        </button>
        <button type="button" onClick={() => handlePermanentDelete(e.id)} disabled={deletingId === e.id} className="btn btn-danger btn-sm">
          {deletingId === e.id ? <Spinner /> : <Icon name="trash" className="w-5 h-5" />}
          {vi ? 'Xóa vĩnh viễn' : 'Delete forever'}
        </button>
      </>
    );

  const statusChip = (e: Event) =>
    activeTab === 'draft' ? (
      <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-[13px] font-semibold text-brand-700">
        {vi ? 'Bản nháp · chưa hiện trên trang' : 'Draft · not on the website'}
      </span>
    ) : activeTab === 'archive' ? (
      <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-[13px] font-semibold text-slate-800">
        {vi ? `Còn ${daysLeft(e)} ngày trước khi xóa` : `${daysLeft(e)} days until deleted`}
      </span>
    ) : hasEventPassed(e.date, e.time || '11:59 PM') ? (
      <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-[13px] font-semibold text-slate-800">
        {vi ? 'Đã qua' : 'Past'}
      </span>
    ) : (
      <span className="inline-flex items-center rounded-full bg-green-50 px-2.5 py-0.5 text-[13px] font-semibold text-green-800">
        {vi ? 'Sắp tới' : 'Upcoming'}
      </span>
    );

  const thumb = (e: Event, size: string) =>
    e.thumbnail ? (
      <img src={e.thumbnail} alt="" className={`${size} shrink-0 rounded-lg object-cover bg-slate-100`} />
    ) : (
      <span className={`${size} shrink-0 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center`}>
        <Icon name="events" className="w-6 h-6" />
      </span>
    );

  const editingPublished = !!editingId && events.find((e) => e.id === editingId)?.status !== 'draft';

  // ---- Form view -------------------------------------------------------
  if (formOpen) {
    return (
      <div className="container-xl py-6 md:py-8">
        <button
          type="button"
          onClick={closeForm}
          className="inline-flex items-center gap-2 min-h-11 -ml-1 px-1 mb-3 rounded-lg text-base font-semibold text-brand-600 hover:underline underline-offset-4"
        >
          <Icon name="back" className="w-5 h-5" />
          {vi ? 'Quay lại danh sách sự kiện' : 'Back to events'}
        </button>
        <PageHeader
          title={editingId ? (vi ? 'Sửa sự kiện' : 'Edit event') : (vi ? 'Thêm sự kiện mới' : 'Add a new event')}
          description={vi
            ? 'Cần có tên, ngày, giờ và địa điểm. Các phần khác có thể để trống.'
            : 'Name, date, time and place are needed. Everything else can be left empty.'}
        />

        <div className="max-w-3xl flex flex-col gap-6">
          {/* 1. The basics */}
          <section className="card flex flex-col gap-6">
            <BilingualForm
              title={vi ? 'Tên sự kiện' : 'Event name'}
              required
              type="input"
              value={{ vi: formData.nameVi, en: formData.nameEn }}
              onChange={(v) => setFormData({ ...formData, nameVi: v.vi, nameEn: v.en })}
              placeholder={{
                vi: 'Ví dụ: Thánh lễ Giáng Sinh',
                en: 'e.g. Christmas Mass',
              }}
            />
            <p className="-mt-3 text-[15px] text-slate-700">
              {vi
                ? 'Tên tiếng Anh không bắt buộc — nếu để trống, trang tiếng Anh sẽ dùng tên tiếng Việt.'
                : 'The English name is optional — if empty, the English site shows the Vietnamese name.'}
            </p>

            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="event-date" required requiredLabel={vi ? 'bắt buộc' : 'required'}>
                  {vi ? 'Ngày' : 'Date'}
                </FieldLabel>
                <input
                  id="event-date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className={fieldClass}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="event-time" required requiredLabel={vi ? 'bắt buộc' : 'required'}>
                  {vi ? 'Giờ' : 'Time'}
                </FieldLabel>
                <input
                  id="event-time"
                  placeholder="5:00 PM"
                  aria-describedby="event-time-hint"
                  value={formData.time}
                  onChange={(e) => setFormData({ ...formData, time: e.target.value })}
                  className={fieldClass}
                  required
                />
                <p id="event-time-hint" className="mt-1.5 text-sm text-slate-700">{vi ? 'Ví dụ: 5:00 PM hoặc 10:30 AM' : 'e.g. 5:00 PM or 10:30 AM'}</p>
              </div>
            </div>

            <div>
              <FieldLabel htmlFor="event-location" required requiredLabel={vi ? 'bắt buộc' : 'required'}>
                {vi ? 'Địa điểm' : 'Place'}
              </FieldLabel>
              <input
                id="event-location"
                placeholder={vi ? 'Ví dụ: Nhà thờ St Timothy' : 'e.g. St Timothy’s Church'}
                value={formData.location}
                onChange={(e) => setFormData({ ...formData, location: e.target.value })}
                className={fieldClass}
                required
              />
            </div>
          </section>

          {/* 2. Description */}
          <section className="card">
            <BilingualForm
              title={vi ? 'Mô tả' : 'Description'}
              type="editor"
              value={{ vi: formData.contentVi, en: formData.contentEn }}
              onChange={(v) => setFormData({ ...formData, contentVi: v.vi, contentEn: v.en })}
              placeholder={{
                vi: 'Nhập mô tả chi tiết...',
                en: 'Enter detailed description...',
              }}
            />
          </section>

          {/* 3. Picture */}
          <section className="card">
            <h3 className="text-lg font-semibold text-slate-900">{vi ? 'Hình ảnh' : 'Picture'}</h3>
            <p className="mt-1 mb-4 text-[15px] text-slate-700">
              {vi ? 'Không bắt buộc. Ảnh ngang đẹp nhất; quý vị sẽ được chọn phần ảnh hiển thị.' : 'Optional. A landscape photo works best; you can choose which part is shown.'}
            </p>
            <div className="flex flex-col gap-4 sm:flex-row sm:items-start">
              {formData.thumbnail && (
                <div className="flex flex-col gap-2 sm:w-56">
                  <img src={formData.thumbnail} alt={vi ? 'Ảnh hiện tại' : 'Current picture'} className="w-full aspect-video rounded-xl object-cover border border-slate-200" />
                  <button
                    type="button"
                    onClick={() => setFormData({ ...formData, thumbnail: '', thumbnailFull: '' })}
                    className="btn btn-danger btn-sm"
                  >
                    <Icon name="trash" className="w-5 h-5" />
                    {vi ? 'Gỡ ảnh này' : 'Remove picture'}
                  </button>
                </div>
              )}
              <label className={`flex-1 flex flex-col items-center justify-center gap-2 min-h-36 px-4 py-6 text-center border-2 border-dashed border-slate-400 rounded-xl bg-slate-50 transition-colors ${uploading ? 'opacity-60' : 'cursor-pointer hover:bg-brand-50 hover:border-brand-600'}`}>
                {uploading ? <Spinner className="h-8 w-8 text-brand-600" /> : <Icon name="upload" className="w-8 h-8 text-brand-600" />}
                <span className="text-base font-semibold text-brand-700">
                  {uploading
                    ? (vi ? 'Đang tải ảnh lên...' : 'Uploading...')
                    : formData.thumbnail
                      ? (vi ? 'Chọn ảnh khác' : 'Choose another picture')
                      : (vi ? 'Chọn ảnh từ máy' : 'Choose a picture')}
                </span>
                <span className="text-sm text-slate-700">JPG, PNG</span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => {
                    const selected = e.target.files?.[0];
                    e.target.value = '';
                    if (!selected) return;
                    const fileError = validateImageFile(selected);
                    if (fileError) {
                      toast.error(fileError);
                      return;
                    }
                    setPendingImageFile(selected);
                    setCropModalOpen(true);
                  }}
                  className="sr-only"
                  disabled={uploading}
                />
              </label>
            </div>

            {cropModalOpen && pendingImageFile && (
              <ImageCropModal
                file={pendingImageFile}
                aspect={16 / 9} // Event card: h-40 fixed height, ~1.8-2.2 measured column ratio
                onCropComplete={async (croppedFile) => {
                  setCropModalOpen(false);
                  const originalFile = pendingImageFile;
                  setPendingImageFile(null);
                  // Sequential, not Promise.all — handleImageUpload toggles the
                  // shared `uploading` flag itself; running both in parallel
                  // would flip it back to false while the second is still in
                  // flight.
                  const cardUrl = await handleImageUpload(croppedFile);
                  const heroUrl = await handleImageUpload(originalFile);
                  if (cardUrl) setFormData({ ...formData, thumbnail: cardUrl, thumbnailFull: heroUrl || cardUrl });
                }}
                onCancel={() => {
                  setCropModalOpen(false);
                  setPendingImageFile(null);
                }}
              />
            )}
          </section>

          {/* 4. Links */}
          <section className="card flex flex-col gap-5">
            <div>
              <h3 className="text-lg font-semibold text-slate-900">{vi ? 'Liên kết' : 'Links'}</h3>
              <p className="mt-1 text-[15px] text-slate-700">
                {vi ? 'Không bắt buộc. Dán đường dẫn tới bài Facebook, video YouTube hoặc album Google Drive.' : 'Optional. Paste a link to a Facebook post, a YouTube video or a Google Drive album.'}
              </p>
            </div>
            <div>
              <FieldLabel htmlFor="event-facebook">Facebook</FieldLabel>
              <input id="event-facebook" type="url" inputMode="url" placeholder="https://facebook.com/..." value={formData.facebookLink}
                onChange={(e) => setFormData({ ...formData, facebookLink: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <FieldLabel htmlFor="event-youtube">YouTube</FieldLabel>
              <input id="event-youtube" type="url" inputMode="url" placeholder="https://youtube.com/..." value={formData.youtubeLink}
                onChange={(e) => setFormData({ ...formData, youtubeLink: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <FieldLabel htmlFor="event-drive">Google Drive</FieldLabel>
              <input id="event-drive" type="url" inputMode="url" placeholder="https://drive.google.com/..." value={formData.driveLink}
                onChange={(e) => setFormData({ ...formData, driveLink: e.target.value })} className={fieldClass} />
            </div>
          </section>
        </div>

        <FormActions>
          <button type="button" onClick={closeForm} className="btn btn-outline">
            {vi ? 'Hủy' : 'Cancel'}
          </button>
          {!editingPublished && (
            <button type="button" onClick={() => handleSave('draft')} disabled={uploading || isSubmitting} className="btn btn-outline">
              {vi ? 'Lưu nháp' : 'Save draft'}
            </button>
          )}
          <button type="button" onClick={() => handleSave(editingPublished ? 'keep' : 'publish')} disabled={uploading || isSubmitting} className="btn btn-primary sm:min-w-48">
            {(uploading || isSubmitting) ? <Spinner /> : <Icon name="check" className="w-5 h-5 max-[359px]:hidden" />}
            {uploading
              ? (vi ? 'Đang tải ảnh...' : 'Uploading...')
              : isSubmitting
                ? (vi ? 'Đang lưu...' : 'Saving...')
                : editingPublished
                  ? (vi ? 'Lưu thay đổi' : 'Save changes')
                  : editingId
                    ? (vi ? 'Đăng' : 'Publish')
                    : <><span className="sm:hidden">{vi ? 'Đăng' : 'Publish'}</span><span className="hidden sm:inline">{(vi ? 'Đăng sự kiện' : 'Publish event')}</span></>}
          </button>
        </FormActions>
      </div>
    );
  }

  // ---- List view -------------------------------------------------------
  return (
    <div className="container-xl py-6 md:py-8">
      <PageHeader
        title={vi ? 'Sự kiện' : 'Events'}
        description={vi
          ? 'Sự kiện ở đây hiện trên trang Sự kiện của trang web.'
          : 'Events here appear on the website’s Events page.'}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary">
            <Icon name="plus" className="w-5 h-5" />
            {vi ? 'Thêm sự kiện' : 'Add event'}
          </button>
        }
      />

      {/* Toolbar */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center mb-4">
        <Segmented
          label={vi ? 'Hiển thị' : 'Show'}
          value={activeTab}
          onChange={(v) => { setActiveTab(v); setCurrentPage(1); }}
          options={[
            { value: 'active', label: vi ? 'Đã đăng' : 'Published', count: activeCount },
            { value: 'draft', label: vi ? 'Bản nháp' : 'Drafts', count: draftCount },
            { value: 'archive', label: vi ? 'Lưu trữ' : 'Archive', count: archiveCount },
          ]}
        />
        <div className="flex flex-col gap-3 sm:flex-row lg:ml-auto">
          <SearchField
            label={vi ? 'Tìm sự kiện' : 'Search events'}
            placeholder={vi ? 'Tìm theo tên, nơi, ngày...' : 'Search by name, place, date...'}
            value={searchTerm}
            onChange={(v) => { setSearchTerm(v); setCurrentPage(1); }}
          />
          <select
            aria-label={vi ? 'Sắp xếp' : 'Sort'}
            value={`${sortConfig.key}-${sortConfig.direction}`}
            onChange={(e) => {
              const [key, direction] = e.target.value.split('-');
              setSortConfig({ key: key as 'date' | 'name', direction: direction as 'asc' | 'desc' });
            }}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base cursor-pointer focus:ring-2 focus:ring-brand-600 focus:border-brand-600 w-full sm:w-auto"
          >
            <option value="date-desc">{vi ? 'Ngày: mới nhất trước' : 'Date: newest first'}</option>
            <option value="date-asc">{vi ? 'Ngày: cũ nhất trước' : 'Date: oldest first'}</option>
            <option value="name-asc">{vi ? 'Tên: A → Z' : 'Name: A → Z'}</option>
          </select>
        </div>
      </div>

      {activeTab === 'draft' && (
        <p className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] text-slate-800">
          {vi
            ? 'Bản nháp chỉ quản trị viên thấy. Bấm “Xem trước” để xem như trên trang web, rồi bấm “Đăng” khi đã sẵn sàng.'
            : 'Only admins can see drafts. Press “Preview” to see one as it will look on the website, then “Publish” when it is ready.'}
        </p>
      )}

      {activeTab === 'archive' && (
        <p className="mb-4 rounded-xl border border-slate-200 bg-white px-4 py-3 text-[15px] text-slate-800">
          {vi
            ? `Sự kiện lưu trữ không hiện trên trang web. Chúng được giữ ${retentionDays} ngày rồi tự xóa — bấm “Khôi phục” để đưa lại lên trang.`
            : `Archived events are hidden from the website. They are kept for ${retentionDays} days, then deleted — press “Restore” to put one back.`}
        </p>
      )}

      {paginatedEvents.length === 0 ? (
        searchTerm ? (
          <EmptyState
            icon="search"
            title={vi ? 'Không tìm thấy sự kiện nào' : 'No events found'}
            description={vi ? `Không có sự kiện nào khớp với “${searchTerm}”.` : `Nothing matches “${searchTerm}”.`}
            action={<button type="button" onClick={() => setSearchTerm('')} className="btn btn-outline">{vi ? 'Xóa tìm kiếm' : 'Clear search'}</button>}
          />
        ) : activeTab === 'draft' ? (
          <EmptyState
            icon="edit"
            title={vi ? 'Không có bản nháp nào' : 'No drafts'}
            description={vi ? 'Khi viết, bấm “Lưu nháp” để lưu lại mà chưa đăng lên trang.' : 'While writing, press “Save draft” to keep it without putting it on the website.'}
          />
        ) : activeTab === 'archive' ? (
          <EmptyState icon="archive" title={vi ? 'Lưu trữ đang trống' : 'The archive is empty'} />
        ) : (
          <EmptyState
            icon="events"
            title={vi ? 'Chưa có sự kiện nào' : 'No events yet'}
            description={vi ? 'Sự kiện đầu tiên quý vị thêm sẽ hiện trên trang web ngay.' : 'The first event you add appears on the website straight away.'}
            action={
              <button type="button" onClick={openNew} className="btn btn-primary">
                <Icon name="plus" className="w-5 h-5" />
                {vi ? 'Thêm sự kiện' : 'Add event'}
              </button>
            }
          />
        )
      ) : (
        <>
          {/* Cards — phone and tablet */}
          <ul className="lg:hidden flex flex-col gap-3">
            {paginatedEvents.map((e) => (
              <li key={e.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex gap-3">
                  {thumb(e, 'w-16 h-16')}
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold text-slate-900 leading-snug">{eventName(e)}</p>
                    <p className="mt-1 text-[15px] text-slate-800">{formatDate(e.date)} · <span className="whitespace-nowrap">{formatEventTime(e.time, language)}</span></p>
                    {e.location && <p className="text-[15px] text-slate-700">{shortLocation(e.location, t('home.venue'))}</p>}
                    <div className="mt-2">{statusChip(e)}</div>
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">{rowActions(e)}</div>
              </li>
            ))}
          </ul>

          {/* Table — desktop */}
          <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left">
              <thead className="bg-slate-100 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800">{vi ? 'Sự kiện' : 'Event'}</th>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800">{vi ? 'Ngày và giờ' : 'Date and time'}</th>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800">{vi ? 'Địa điểm' : 'Place'}</th>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800 text-right">
                    <span className="sr-only">{vi ? 'Thao tác' : 'Actions'}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedEvents.map((e) => (
                  <tr key={e.id} className="border-t border-slate-200 first:border-t-0 align-middle">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-4">
                        {thumb(e, 'w-14 h-14')}
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-slate-900">{eventName(e)}</p>
                          {e.name?.en && e.name?.vi && e.name.en !== e.name.vi && (
                            <p className="text-[15px] text-slate-700">{e.name.en}</p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            {statusChip(e)}
                            {e.facebookLink && <span className="text-[13px] font-semibold text-slate-700">Facebook</span>}
                            {e.youtubeLink && <span className="text-[13px] font-semibold text-slate-700">YouTube</span>}
                            {e.driveLink && <span className="text-[13px] font-semibold text-slate-700">Drive</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-base text-slate-800 whitespace-nowrap">
                      {formatDate(e.date)}
                      <span className="block text-[15px] text-slate-700 whitespace-nowrap">{formatEventTime(e.time, language)}</span>
                    </td>
                    <td className="px-5 py-4 text-base text-slate-800">{shortLocation(e.location, t('home.venue'))}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2 whitespace-nowrap">{rowActions(e)}</div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onChange={setCurrentPage}
            prevLabel={vi ? '← Trang trước' : '← Previous'}
            nextLabel={vi ? 'Trang sau →' : 'Next →'}
            summary={vi
              ? `Đang xem ${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filteredEvents.length)} trong ${filteredEvents.length} sự kiện`
              : `Showing ${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filteredEvents.length)} of ${filteredEvents.length} events`}
          />
        </>
      )}
    </div>
  );
}
