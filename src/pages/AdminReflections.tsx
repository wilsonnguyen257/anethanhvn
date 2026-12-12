import { useState, useEffect, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { v4 as uuidv4 } from 'uuid';
import { useLanguage } from '../contexts/LanguageContext';
import { subscribeJson, saveItem, deleteItem } from '../lib/storage';
import { logAuditAction } from '../lib/audit';
import { IS_FIREBASE_CONFIGURED, storage as fbStorage } from '../lib/firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import BilingualForm from '../components/forms/BilingualForm';
import type { Reflection } from '../types/content';
import toast from 'react-hot-toast';
import { compressImage } from '../lib/image';
import { sanitizeRichHtml } from '../lib/sanitizeHtml';
import { validateImageFile, validateOptionalExternalUrl } from '../lib/validation';
import ImageCropModal from '../components/admin/ImageCropModal';
import { PageHeader, Segmented, SearchField, EmptyState, Pagination, Spinner, FormActions, FieldLabel, fieldClass } from '../components/admin/AdminUI';
import Icon from '../components/Icon';
import { parseEventDate } from '../lib/timezone';

const blankForm = () => ({
  titleVi: '',
  titleEn: '',
  contentVi: '',
  contentEn: '',
  author: '',
  thumbnail: '',
  thumbnailFull: '',
  facebookLink: '',
  youtubeLink: '',
  driveLink: '',
  date: new Date().toISOString().split('T')[0],
});

export default function AdminReflections() {
  const { language } = useLanguage();
  const [reflections, setReflections] = useState<Reflection[]>([]);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<'active' | 'draft' | 'archive'>('active');
  const retentionDays = 90;
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [publishingId, setPublishingId] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [pendingImageFile, setPendingImageFile] = useState<File | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [formData, setFormData] = useState(blankForm);
  // The list is the page; the form opens on "Write" or "Edit" and closes
  // again after saving. formBaseline remembers what the form held when it
  // opened, so closing it with unsaved changes asks first.
  const [formOpen, setFormOpen] = useState(false);
  const formBaseline = useRef(JSON.stringify(blankForm()));
  const isDirty = JSON.stringify(formData) !== formBaseline.current;

  // Management State
  const [searchTerm, setSearchTerm] = useState('');
  const [sortConfig, setSortConfig] = useState<{ key: 'date' | 'title', direction: 'asc' | 'desc' }>({ key: 'date', direction: 'desc' });
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Load reflections
  useEffect(() => {
    const unsubscribe = subscribeJson<Reflection[]>('reflections', (data) => {
      setReflections(data || []);
    });
    return unsubscribe;
  }, []);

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

  // /admin/reflections?new=1 (the dashboard's quick action) opens an empty form.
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

  // Edit reflection
  const handleEdit = (r: Reflection) => {
    const loaded = {
      titleVi: r.title.vi,
      titleEn: r.title.en,
      contentVi: r.content.vi,
      contentEn: r.content.en,
      author: r.author,
      thumbnail: r.thumbnail || '',
      thumbnailFull: r.thumbnailFull || '',
      facebookLink: r.facebookLink || '',
      youtubeLink: r.youtubeLink || '',
      driveLink: r.driveLink || '',
      date: r.date,
    };
    setFormData(loaded);
    formBaseline.current = JSON.stringify(loaded);
    setEditingId(r.id);
    setFormOpen(true);
    window.scrollTo({ top: 0 });
  };

  // Upload thumbnail image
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
      const filename = `reflections/${uuidv4()}-${compressedFile.name}`;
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
    // Validate required fields to prevent blank reflections
    if (!formData.titleVi.trim() || !formData.contentVi.trim() || !formData.author.trim()) {
      toast.error(language === 'vi' ? 'Vui lòng điền Tiêu đề, Nội dung và Tác giả.' : 'Please fill in Title, Content, and Author.');
      return;
    }

    // English is optional at entry time, but the public site reads title.en /
    // content.en directly — fall back to the Vietnamese text so a reflection
    // never renders blank when the English tab is left empty.
    const titleEn = formData.titleEn.trim() || formData.titleVi;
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

    const existingStatus = editingId ? reflections.find(r => r.id === editingId)?.status : undefined;
    const nextStatus: Reflection['status'] =
      mode === 'publish' ? 'published' : mode === 'draft' ? 'draft' : existingStatus === 'draft' ? 'draft' : 'published';

    const reflection: Reflection = editingId
      ? {
          ...reflections.find(r => r.id === editingId)!,
          status: nextStatus,
          title: { vi: formData.titleVi, en: titleEn },
          content: { vi: sanitizedContentVi, en: sanitizedContentEn },
          author: formData.author,
          thumbnail: formData.thumbnail,
          thumbnailFull: formData.thumbnailFull,
          facebookLink: facebook.normalized,
          youtubeLink: youtube.normalized,
          driveLink: drive.normalized,
          date: formData.date,
          updatedAt: new Date().toISOString(),
        }
      : {
          id: uuidv4(),
          title: { vi: formData.titleVi, en: titleEn },
          content: { vi: sanitizedContentVi, en: sanitizedContentEn },
          author: formData.author,
          thumbnail: formData.thumbnail,
          thumbnailFull: formData.thumbnailFull,
          facebookLink: facebook.normalized,
          youtubeLink: youtube.normalized,
          driveLink: drive.normalized,
          date: formData.date,
          status: nextStatus,
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        };

    const updated = editingId
      ? reflections.map(r => r.id === editingId ? reflection : r)
      : [...reflections, reflection];

    setIsSubmitting(true);
    try {
      await Promise.all([
        saveItem('reflections', reflection),
        logAuditAction(editingId ? 'reflection.update' : 'reflection.create', { id: reflection.id })
      ]);

      setReflections(updated);
      resetForm();
      setFormOpen(false);
      window.scrollTo({ top: 0 });
      setActiveTab(nextStatus === 'draft' ? 'draft' : 'active');
      setCurrentPage(1);
      toast.success(nextStatus === 'draft'
        ? (language === 'vi' ? 'Đã lưu nháp. Bấm “Xem trước” để xem trước khi đăng.' : 'Draft saved. Press “Preview” to check it before publishing.')
        : (language === 'vi' ? 'Đã lưu thành công!' : 'Saved successfully!'));
    } catch (error) {
      console.error('Save error:', error);
      toast.error(language === 'vi' ? 'Lỗi khi lưu.' : 'Error saving.');
      // Revert/Reload would happen via subscription or next fetch
    } finally {
      setIsSubmitting(false);
    }
  };

  // Delete reflection
  const handleDelete = async (id: string) => {
    if (!confirm(language === 'vi' ? 'Chuyển bài này vào lưu trữ?\n\nBài sẽ không còn hiện trên trang web. Quý vị có thể khôi phục trong 90 ngày.' : 'Move this post to the archive?\n\nIt will no longer show on the website. You can restore it within 90 days.')) return;
    setDeletingId(id);
    try {
      const updated: Reflection[] = reflections.map(r => r.id === id ? { ...r, status: 'deleted' as const, archivedFrom: r.status === 'draft' ? 'draft' as const : 'published' as const, deletedAt: new Date().toISOString() } : r);
      const item = updated.find(r => r.id === id);
      if (!item) return;
      
      await Promise.all([
        saveItem('reflections', item),
        logAuditAction('reflection.delete', { id })
      ]);
      
      setReflections(updated);
      toast.success(language === 'vi' ? 'Đã lưu trữ bài viết!' : 'Reflection archived!');
    } catch (error) {
      console.error('Delete error:', error);
      toast.error(language === 'vi' ? 'Lỗi khi lưu trữ.' : 'Error archiving.');
    } finally {
      setDeletingId(null);
    }
  };

  const handleRestore = async (id: string) => {
    setRestoringId(id);
    const updated: Reflection[] = reflections.map(r => r.id === id ? { ...r, status: r.archivedFrom === 'draft' ? 'draft' as const : 'published' as const, archivedFrom: undefined, deletedAt: undefined } : r);
    const item = updated.find(r => r.id === id);
    if (!item) return;

    try {
      await Promise.all([
        saveItem('reflections', item),
        logAuditAction('reflection.update', { id })
      ]);
      setReflections(updated);
      toast.success(language === 'vi' ? 'Đã khôi phục bài viết!' : 'Reflection restored!');
    } catch (error) {
      console.error('Restore error:', error);
      toast.error(language === 'vi' ? 'Lỗi khi khôi phục.' : 'Error restoring.');
    } finally {
      setRestoringId(null);
    }
  };

  // Puts a draft on the website.
  const handlePublish = async (id: string) => {
    setPublishingId(id);
    const updated: Reflection[] = reflections.map(r => r.id === id ? { ...r, status: 'published' as const } : r);
    const item = updated.find(r => r.id === id);
    if (!item) {
      setPublishingId(null);
      return;
    }
    try {
      await Promise.all([
        saveItem('reflections', item),
        logAuditAction('reflection.update', { id }),
      ]);
      setReflections(updated);
      toast.success(language === 'vi' ? 'Đã đăng lên trang web!' : 'Published on the website!');
    } catch (err) {
      console.error('Publish error:', err);
      toast.error(language === 'vi' ? 'Lỗi khi đăng. Vui lòng thử lại.' : 'Error publishing. Please try again.');
    } finally {
      setPublishingId(null);
    }
  };

  const handlePermanentDelete = async (id: string) => {
    if (!confirm(language === 'vi' ? 'Xóa vĩnh viễn bài này?\n\nViệc này không thể hoàn tác.' : 'Delete this post forever?\n\nThis cannot be undone.')) return;
    setDeletingId(id);
    try {
      const item = reflections.find(r => r.id === id);
      const updated = reflections.filter(r => r.id !== id);
      await Promise.all([
        deleteItem('reflections', id),
        logAuditAction('reflection.delete', { id }),
        (async () => {
          if (item?.thumbnail && IS_FIREBASE_CONFIGURED && fbStorage) {
            try {
              const fileRef = ref(fbStorage, item.thumbnail);
              await deleteObject(fileRef);
            } catch {
              void 0;
            }
          }
        })(),
        (async () => {
          if (item?.thumbnailFull && item.thumbnailFull !== item.thumbnail && IS_FIREBASE_CONFIGURED && fbStorage) {
            try {
              const fileRef = ref(fbStorage, item.thumbnailFull);
              await deleteObject(fileRef);
            } catch {
              void 0;
            }
          }
        })()
      ]);
      setReflections(updated);
      toast.success(language === 'vi' ? 'Đã xóa vĩnh viễn!' : 'Permanently deleted!');
    } catch (error) {
      console.error('Permanent delete error:', error);
      toast.error(language === 'vi' ? 'Lỗi khi xóa vĩnh viễn.' : 'Error permanently deleting.');
    } finally {
      setDeletingId(null);
    }
  };

  // Filter and Sort
  const filteredReflections = reflections
    .filter(r => {
      if (activeTab === 'active' && (r.status === 'deleted' || r.status === 'draft')) return false;
      if (activeTab === 'draft' && r.status !== 'draft') return false;
      if (activeTab === 'archive' && r.status !== 'deleted') return false;
      const searchLower = searchTerm.toLowerCase();
      return (
        r.title.vi.toLowerCase().includes(searchLower) ||
        r.title.en.toLowerCase().includes(searchLower) ||
        r.author.toLowerCase().includes(searchLower)
      );
    })
    .sort((a, b) => {
      if (sortConfig.key === 'date') {
        return sortConfig.direction === 'asc' 
          ? a.date.localeCompare(b.date)
          : b.date.localeCompare(a.date);
      } else {
        const titleA = a.title.vi || a.title.en;
        const titleB = b.title.vi || b.title.en;
        return sortConfig.direction === 'asc'
          ? titleA.localeCompare(titleB)
          : titleB.localeCompare(titleA);
      }
    });

  // Pagination
  const totalPages = Math.ceil(filteredReflections.length / itemsPerPage);
  const paginatedReflections = filteredReflections.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const vi = language === 'vi';
  const locale = vi ? 'vi-VN' : 'en-AU';
  // Written out in full ("Chủ Nhật, 7 tháng 12, 2026"), not as 2026-12-07.
  const formatDate = (d: string) =>
    d ? parseEventDate(d).toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) : '';
  const daysLeft = (r: Reflection) =>
    r.deletedAt ? Math.max(0, retentionDays - Math.floor((Date.now() - new Date(r.deletedAt).getTime()) / (1000 * 60 * 60 * 24))) : retentionDays;
  const draftCount = reflections.filter((r) => r.status === 'draft').length;
  const archiveCount = reflections.filter((r) => r.status === 'deleted').length;
  const activeCount = reflections.length - draftCount - archiveCount;
  const postTitle = (r: Reflection) => r.title?.vi || r.title?.en || (vi ? 'Bài chưa có tiêu đề' : 'Untitled post');

  const rowActions = (r: Reflection) =>
    activeTab === 'draft' ? (
      <>
        <Link to={`/reflections/${r.id}`} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm">
          <Icon name="eye" className="w-5 h-5" />
          {vi ? 'Xem trước' : 'Preview'}
        </Link>
        <button type="button" onClick={() => handlePublish(r.id)} disabled={publishingId === r.id} className="btn btn-primary btn-sm">
          {publishingId === r.id ? <Spinner /> : <Icon name="check" className="w-5 h-5" />}
          {vi ? 'Đăng' : 'Publish'}
        </button>
        <button type="button" onClick={() => handleEdit(r)} className="btn btn-outline btn-sm">
          <Icon name="edit" className="w-5 h-5" />
          {vi ? 'Sửa' : 'Edit'}
        </button>
        <button type="button" onClick={() => handleDelete(r.id)} disabled={deletingId === r.id} className="btn btn-danger btn-sm">
          {deletingId === r.id ? <Spinner /> : <Icon name="archive" className="w-5 h-5" />}
          {vi ? 'Lưu trữ' : 'Archive'}
        </button>
      </>
    ) : activeTab === 'active' ? (
      <>
        <button type="button" onClick={() => handleEdit(r)} className="btn btn-outline btn-sm">
          <Icon name="edit" className="w-5 h-5" />
          {vi ? 'Sửa' : 'Edit'}
        </button>
        <button type="button" onClick={() => handleDelete(r.id)} disabled={deletingId === r.id} className="btn btn-danger btn-sm">
          {deletingId === r.id ? <Spinner /> : <Icon name="archive" className="w-5 h-5" />}
          {vi ? 'Lưu trữ' : 'Archive'}
        </button>
      </>
    ) : (
      <>
        <button type="button" onClick={() => handleRestore(r.id)} disabled={restoringId === r.id} className="btn btn-outline btn-sm">
          {restoringId === r.id ? <Spinner /> : <Icon name="restore" className="w-5 h-5" />}
          {vi ? 'Khôi phục' : 'Restore'}
        </button>
        <button type="button" onClick={() => handlePermanentDelete(r.id)} disabled={deletingId === r.id} className="btn btn-danger btn-sm">
          {deletingId === r.id ? <Spinner /> : <Icon name="trash" className="w-5 h-5" />}
          {vi ? 'Xóa vĩnh viễn' : 'Delete forever'}
        </button>
      </>
    );

  const archiveChip = (r: Reflection) =>
    activeTab === 'archive' ? (
      <span className="inline-flex items-center rounded-full bg-slate-200 px-2.5 py-0.5 text-[13px] font-semibold text-slate-800">
        {vi ? `Còn ${daysLeft(r)} ngày trước khi xóa` : `${daysLeft(r)} days until deleted`}
      </span>
    ) : activeTab === 'draft' ? (
      <span className="inline-flex items-center rounded-full bg-brand-50 px-2.5 py-0.5 text-[13px] font-semibold text-brand-700">
        {vi ? 'Bản nháp · chưa hiện trên trang' : 'Draft · not on the website'}
      </span>
    ) : null;

  const thumb = (r: Reflection, size: string) =>
    r.thumbnail ? (
      <img src={r.thumbnail} alt="" className={`${size} shrink-0 rounded-lg object-cover bg-slate-100`} />
    ) : (
      <span className={`${size} shrink-0 rounded-lg bg-slate-100 text-slate-500 flex items-center justify-center`}>
        <Icon name="reflections" className="w-6 h-6" />
      </span>
    );

  const editingPublished = !!editingId && reflections.find((r) => r.id === editingId)?.status !== 'draft';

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
          {vi ? 'Quay lại danh sách bài viết' : 'Back to posts'}
        </button>
        <PageHeader
          title={editingId ? (vi ? 'Sửa bài viết' : 'Edit post') : (vi ? 'Viết bài mới' : 'Write a new post')}
          description={vi
            ? 'Cần có tiêu đề, ngày, tác giả và nội dung. Hình ảnh và liên kết có thể để trống.'
            : 'Title, date, author and text are needed. Picture and links can be left empty.'}
        />

        <div className="max-w-3xl flex flex-col gap-6">
          {/* 1. Title, date and author */}
          <section className="card flex flex-col gap-6">
            <BilingualForm
              title={vi ? 'Tiêu đề' : 'Title'}
              required
              type="input"
              value={{ vi: formData.titleVi, en: formData.titleEn }}
              onChange={(v) => setFormData({ ...formData, titleVi: v.vi, titleEn: v.en })}
              placeholder={{
                vi: 'Ví dụ: Chúa Nhật II Mùa Vọng',
                en: 'e.g. Reflection for the 2nd Sunday of Advent',
              }}
            />
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <FieldLabel htmlFor="reflection-date" required requiredLabel={vi ? 'bắt buộc' : 'required'}>
                  {vi ? 'Ngày' : 'Date'}
                </FieldLabel>
                <input
                  id="reflection-date"
                  type="date"
                  value={formData.date}
                  onChange={(e) => setFormData({ ...formData, date: e.target.value })}
                  className={fieldClass}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="reflection-author" required requiredLabel={vi ? 'bắt buộc' : 'required'}>
                  {vi ? 'Tác giả' : 'Author'}
                </FieldLabel>
                <input
                  id="reflection-author"
                  placeholder={vi ? 'Ví dụ: Lm. Giuse Nguyễn' : 'e.g. Fr Joseph Nguyen'}
                  value={formData.author}
                  onChange={(e) => setFormData({ ...formData, author: e.target.value })}
                  className={fieldClass}
                  required
                />
              </div>
            </div>
          </section>

          {/* 2. The text */}
          <section className="card flex flex-col gap-3">
            <BilingualForm
              title={vi ? 'Nội dung' : 'Text'}
              required
              type="editor"
              value={{ vi: formData.contentVi, en: formData.contentEn }}
              onChange={(v) => setFormData({ ...formData, contentVi: v.vi, contentEn: v.en })}
              placeholder={{
                vi: 'Nhập nội dung bài viết...',
                en: 'Enter the text...',
              }}
            />
            <p className="text-[15px] text-slate-700">
              {vi
                ? 'Phần tiếng Anh không bắt buộc — nếu để trống, trang tiếng Anh sẽ dùng bài tiếng Việt.'
                : 'English is optional — if empty, the English site shows the Vietnamese text.'}
            </p>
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
                aspect={16 / 9} // Reflection card: h-40 fixed height, ~2.0-2.2 measured column ratio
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
                {vi ? 'Không bắt buộc. Dán đường dẫn tới bài Facebook, video YouTube hoặc tệp Google Drive.' : 'Optional. Paste a link to a Facebook post, a YouTube video or a Google Drive file.'}
              </p>
            </div>
            <div>
              <FieldLabel htmlFor="reflection-facebook">Facebook</FieldLabel>
              <input id="reflection-facebook" type="url" inputMode="url" placeholder="https://facebook.com/..." value={formData.facebookLink}
                onChange={(e) => setFormData({ ...formData, facebookLink: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <FieldLabel htmlFor="reflection-youtube">YouTube</FieldLabel>
              <input id="reflection-youtube" type="url" inputMode="url" placeholder="https://youtube.com/..." value={formData.youtubeLink}
                onChange={(e) => setFormData({ ...formData, youtubeLink: e.target.value })} className={fieldClass} />
            </div>
            <div>
              <FieldLabel htmlFor="reflection-drive">Google Drive</FieldLabel>
              <input id="reflection-drive" type="url" inputMode="url" placeholder="https://drive.google.com/..." value={formData.driveLink}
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
                    : <><span className="sm:hidden">{vi ? 'Đăng' : 'Publish'}</span><span className="hidden sm:inline">{(vi ? 'Đăng bài' : 'Publish post')}</span></>}
          </button>
        </FormActions>
      </div>
    );
  }

  // ---- List view -------------------------------------------------------
  return (
    <div className="container-xl py-6 md:py-8">
      <PageHeader
        title={vi ? 'Lời Chúa' : 'Gospel'}
        description={vi
          ? 'Bài suy niệm ở đây hiện trên trang Lời Chúa của trang web.'
          : 'Posts here appear on the website’s Gospel page.'}
        actions={
          <button type="button" onClick={openNew} className="btn btn-primary">
            <Icon name="plus" className="w-5 h-5" />
            {vi ? 'Viết bài mới' : 'Write a post'}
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
            label={vi ? 'Tìm bài viết' : 'Search posts'}
            placeholder={vi ? 'Tìm theo tiêu đề, tác giả...' : 'Search by title, author...'}
            value={searchTerm}
            onChange={(v) => { setSearchTerm(v); setCurrentPage(1); }}
          />
          <select
            aria-label={vi ? 'Sắp xếp' : 'Sort'}
            value={`${sortConfig.key}-${sortConfig.direction}`}
            onChange={(e) => {
              const [key, direction] = e.target.value.split('-');
              setSortConfig({ key: key as 'date' | 'title', direction: direction as 'asc' | 'desc' });
            }}
            className="min-h-12 rounded-xl border border-slate-300 bg-white px-4 text-base cursor-pointer focus:ring-2 focus:ring-brand-600 focus:border-brand-600 w-full sm:w-auto"
          >
            <option value="date-desc">{vi ? 'Ngày: mới nhất trước' : 'Date: newest first'}</option>
            <option value="date-asc">{vi ? 'Ngày: cũ nhất trước' : 'Date: oldest first'}</option>
            <option value="title-asc">{vi ? 'Tiêu đề: A → Z' : 'Title: A → Z'}</option>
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
            ? `Bài lưu trữ không hiện trên trang web. Chúng được giữ ${retentionDays} ngày rồi tự xóa — bấm “Khôi phục” để đưa lại lên trang.`
            : `Archived posts are hidden from the website. They are kept for ${retentionDays} days, then deleted — press “Restore” to put one back.`}
        </p>
      )}

      {paginatedReflections.length === 0 ? (
        searchTerm ? (
          <EmptyState
            icon="search"
            title={vi ? 'Không tìm thấy bài nào' : 'No posts found'}
            description={vi ? `Không có bài nào khớp với “${searchTerm}”.` : `Nothing matches “${searchTerm}”.`}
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
            icon="reflections"
            title={vi ? 'Chưa có bài nào' : 'No posts yet'}
            description={vi ? 'Bài đầu tiên quý vị viết sẽ hiện trên trang Lời Chúa ngay.' : 'The first post you write appears on the Gospel page straight away.'}
            action={
              <button type="button" onClick={openNew} className="btn btn-primary">
                <Icon name="plus" className="w-5 h-5" />
                {vi ? 'Viết bài mới' : 'Write a post'}
              </button>
            }
          />
        )
      ) : (
        <>
          {/* Cards — phone and tablet */}
          <ul className="lg:hidden flex flex-col gap-3">
            {paginatedReflections.map((r) => (
              <li key={r.id} className="rounded-2xl border border-slate-200 bg-white p-4">
                <div className="flex gap-3">
                  {thumb(r, 'w-16 h-16')}
                  <div className="min-w-0 flex-1">
                    <p className="text-lg font-semibold text-slate-900 leading-snug">{postTitle(r)}</p>
                    <p className="mt-1 text-[15px] text-slate-800">{formatDate(r.date)}</p>
                    {r.author && <p className="text-[15px] text-slate-700">{r.author}</p>}
                    {archiveChip(r) && <div className="mt-2">{archiveChip(r)}</div>}
                  </div>
                </div>
                <div className="mt-4 grid grid-cols-2 gap-2">{rowActions(r)}</div>
              </li>
            ))}
          </ul>

          {/* Table — desktop */}
          <div className="hidden lg:block overflow-hidden rounded-2xl border border-slate-200 bg-white">
            <table className="w-full text-left">
              <thead className="bg-slate-100 border-b border-slate-200">
                <tr>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800">{vi ? 'Bài viết' : 'Post'}</th>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800">{vi ? 'Ngày' : 'Date'}</th>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800">{vi ? 'Tác giả' : 'Author'}</th>
                  <th scope="col" className="px-5 py-3 text-[15px] font-semibold text-slate-800 text-right">
                    <span className="sr-only">{vi ? 'Thao tác' : 'Actions'}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {paginatedReflections.map((r) => (
                  <tr key={r.id} className="border-t border-slate-200 first:border-t-0 align-middle">
                    <td className="px-5 py-4">
                      <div className="flex items-center gap-4">
                        {thumb(r, 'w-14 h-14')}
                        <div className="min-w-0">
                          <p className="text-base font-semibold text-slate-900">{postTitle(r)}</p>
                          {r.title?.en && r.title?.vi && r.title.en !== r.title.vi && (
                            <p className="text-[15px] text-slate-700">{r.title.en}</p>
                          )}
                          <div className="mt-1.5 flex flex-wrap items-center gap-2 empty:hidden">
                            {archiveChip(r)}
                            {r.facebookLink && <span className="text-[13px] font-semibold text-slate-700">Facebook</span>}
                            {r.youtubeLink && <span className="text-[13px] font-semibold text-slate-700">YouTube</span>}
                            {r.driveLink && <span className="text-[13px] font-semibold text-slate-700">Drive</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-5 py-4 text-base text-slate-800 whitespace-nowrap">{formatDate(r.date)}</td>
                    <td className="px-5 py-4 text-base text-slate-800">{r.author}</td>
                    <td className="px-5 py-4">
                      <div className="flex justify-end gap-2 whitespace-nowrap">{rowActions(r)}</div>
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
              ? `Đang xem ${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filteredReflections.length)} trong ${filteredReflections.length} bài`
              : `Showing ${(currentPage - 1) * itemsPerPage + 1}–${Math.min(currentPage * itemsPerPage, filteredReflections.length)} of ${filteredReflections.length} posts`}
          />
        </>
      )}
    </div>
  );
}
