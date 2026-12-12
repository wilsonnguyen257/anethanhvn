import React, { useState, useEffect } from 'react';
import { getJson, saveItem, deleteItem } from '../lib/storage';
import { v4 as uuidv4 } from 'uuid';
import { IS_FIREBASE_CONFIGURED, storage as fbStorage } from '../lib/firebase';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';
import { useLanguage } from '../contexts/LanguageContext';
import toast from 'react-hot-toast';
import { processImageForUpload } from '../lib/image';
import { photoName } from '../lib/format';
import { validateDateInput, validateImageFile, validateRequiredText } from '../lib/validation';
import ImageCropModal from '../components/admin/ImageCropModal';
import { PageHeader, SearchField, EmptyState, Pagination, Spinner, FieldLabel, fieldClass } from '../components/admin/AdminUI';
import Icon from '../components/Icon';

type GalleryCategory = 'mass' | 'events' | 'youth';

type GalleryItem = {
  id: string;
  url: string;
  name: string;
  created: number;
  path?: string;
  thumbnailUrl?: string;
  thumbnailPath?: string;
  category?: GalleryCategory;
};

function fileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(file);
  });
}

export default function AdminGallery() {
  const { t, language } = useLanguage();
  const [images, setImages] = useState<GalleryItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [pendingFile, setPendingFile] = useState<File | null>(null);
  const [croppedThumbnail, setCroppedThumbnail] = useState<File | null>(null);
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editDate, setEditDate] = useState('');
  const [editCategory, setEditCategory] = useState<GalleryCategory | ''>('');
  const [uploadCategory, setUploadCategory] = useState<GalleryCategory | ''>('');

  const categoryOptions: { value: GalleryCategory; label: string }[] = [
    { value: 'mass', label: t('gallery.filter_mass') },
    { value: 'events', label: t('gallery.filter_events') },
    { value: 'youth', label: t('gallery.filter_youth') },
  ];

  // Management State
  const [searchTerm, setSearchTerm] = useState('');
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Load gallery metadata from Firebase Storage JSON
  useEffect(() => {
    setUploading(true);
    let active = true;
    (async () => {
      try {
        const items = await getJson<GalleryItem[]>('gallery');
        if (active) setImages(items || []);
      } catch {
        toast.error(t('admin.gallery.error_load'));
      } finally {
        if (active) setUploading(false);
      }
    })();
    return () => { active = false; };
  }, [t]);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextFile = e.target.files?.[0] || null;
    if (!nextFile) {
      setFile(null);
      return;
    }

    const fileError = validateImageFile(nextFile);
    if (fileError) {
      toast.error(fileError);
      e.target.value = '';
      setFile(null);
      return;
    }

    // Crop before uploading, matched to the grid tile's aspect ratio — see
    // ImageCropModal below. handleUpload uses the cropped file for the
    // thumbnail only; the full photo (lightbox) stays uncropped.
    setPendingFile(nextFile);
    setCropModalOpen(true);
    e.target.value = '';
  };

  const handleUpload = async () => {
    if (!file) return;

    const fileError = validateImageFile(file);
    if (fileError) {
      toast.error(fileError);
      return;
    }
    
    setUploading(true);
    
    try {
      // Normalizes the photo to a consistent format/size and produces a
      // small thumbnail alongside the full display version, so the grid
      // doesn't have to download full-size images just to show a tile.
      const { display, thumbnail } = await processImageForUpload(file, croppedThumbnail ?? undefined);
      const uid = uuidv4();
      let url = '';
      let thumbnailUrl = '';
      let path: string | undefined;
      let thumbnailPath: string | undefined;

      if (IS_FIREBASE_CONFIGURED && fbStorage) {
        // Upload to Firebase Storage and get public URLs
        path = `gallery/${uid}/${display.name}`;
        const objectRef = ref(fbStorage, path);
        await uploadBytes(objectRef, display);
        url = await getDownloadURL(objectRef);

        if (thumbnail !== display) {
          thumbnailPath = `gallery/${uid}/${thumbnail.name}`;
          const thumbRef = ref(fbStorage, thumbnailPath);
          await uploadBytes(thumbRef, thumbnail);
          thumbnailUrl = await getDownloadURL(thumbRef);
        } else {
          thumbnailUrl = url;
          thumbnailPath = path;
        }
      } else {
        // Fallback: data URLs for local/preview-only storage
        url = await fileToDataUrl(display);
        thumbnailUrl = thumbnail !== display ? await fileToDataUrl(thumbnail) : url;
      }
      const newItem: GalleryItem = {
        id: uid,
        url,
        thumbnailUrl,
        // The file's name without its extension ("Lễ Phục Sinh.jpg" → "Lễ Phục Sinh").
        name: file.name.replace(/\.[a-z0-9]{2,5}$/i, '').trim() || 'image',
        created: Date.now(),
        path,
        thumbnailPath,
        category: uploadCategory || undefined,
      };
      const updated = [...images, newItem];
      await saveItem('gallery', newItem);
      setImages(updated);
      setFile(null);
      setCroppedThumbnail(null);
      setUploadCategory('');
      toast.success(t('admin.gallery.upload_success') || 'Upload successful');
    } catch (err) {
      toast.error(t('admin.gallery.error_upload'));
      console.error('Upload error:', err);
    } finally {
      setUploading(false);
    }
  };

  const startEdit = (img: GalleryItem) => {
    setEditingId(img.id);
    setEditName(photoName(img.name));
    setEditDate(new Date(img.created).toISOString().split('T')[0]);
    setEditCategory(img.category || '');
  };

  const cancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditDate('');
    setEditCategory('');
  };

  const saveEdit = async (id: string) => {
    try {
      const itemToUpdate = images.find(img => img.id === id);
      if (!itemToUpdate) return;

      const nameError = validateRequiredText(editName, 'Image name');
      const dateError = validateDateInput(editDate);
      const validationError = nameError || dateError;
      if (validationError) {
        toast.error(validationError);
        return;
      }
      
      const newItem = {
        ...itemToUpdate,
        name: editName.trim(),
        created: new Date(`${editDate}T00:00:00`).getTime(),
        category: editCategory || undefined,
      };
      
      const updated = images.map(img => img.id === id ? newItem : img);
      await saveItem('gallery', newItem);
      setImages(updated);
      cancelEdit();
      toast.success(t('admin.gallery.update_success') || 'Update successful');
    } catch (err) {
      toast.error(t('admin.gallery.error_update'));
      console.error('Update error:', err);
    }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm(t('admin.gallery.confirm_delete'))) return;
    try {
      const image = images.find(i => i.id === id);
      if (!image) throw new Error('Image not found');
      // Try to delete from Firebase Storage if configured and path recorded
      if (IS_FIREBASE_CONFIGURED && fbStorage && image.path) {
        try {
          await deleteObject(ref(fbStorage, image.path));
        } catch (err) {
          console.warn('Failed to delete storage object; proceeding to update index', err);
        }
      }
      if (IS_FIREBASE_CONFIGURED && fbStorage && image.thumbnailPath && image.thumbnailPath !== image.path) {
        try {
          await deleteObject(ref(fbStorage, image.thumbnailPath));
        } catch (err) {
          console.warn('Failed to delete thumbnail storage object; proceeding to update index', err);
        }
      }
      const updated = images.filter(img => img.id !== id);
      await deleteItem('gallery', id);
      setImages(updated);
      toast.success(t('admin.gallery.delete_success') || 'Delete successful');
    } catch (err) {
      toast.error(t('admin.gallery.error_delete'));
      console.error('Delete error:', err);
    }
  };

  // Filter and Pagination
  const filteredImages = images.filter(img =>
    (img.name || '').toLowerCase().includes(searchTerm.toLowerCase())
  );
  
  const totalPages = Math.ceil(filteredImages.length / itemsPerPage);
  const paginatedImages = filteredImages.slice(
    (currentPage - 1) * itemsPerPage,
    currentPage * itemsPerPage
  );

  const vi = language === 'vi';
  const fmtDate = (ms: number) =>
    new Date(ms).toLocaleDateString(vi ? 'vi-VN' : 'en-AU', { day: 'numeric', month: 'long', year: 'numeric' });

  return (
    <div className="container-xl py-6 md:py-8">
      <PageHeader
        title={t('admin.manage_gallery')}
        description={vi
          ? 'Ảnh ở đây hiện trên trang Hình ảnh của trang web.'
          : 'Photos here appear on the website’s Gallery page.'}
      />

      {/* Upload: choose a photo, pick a category, upload. */}
      <section className="card mb-8">
        <h2 className="text-xl font-semibold text-slate-900">{vi ? 'Tải ảnh mới lên' : 'Upload a new photo'}</h2>
        {IS_FIREBASE_CONFIGURED ? (
          <p className="mt-1 mb-5 text-[15px] text-slate-700">
            {vi ? 'Ảnh sẽ hiện trên trang web ngay sau khi tải lên.' : 'The photo shows on the website as soon as it is uploaded.'}
          </p>
        ) : (
          <p className="mt-2 mb-5 rounded-xl border border-slate-300 bg-slate-100 px-4 py-3 text-[15px] text-slate-900">
            {t('admin.gallery.no_firebase')}
          </p>
        )}

        <div className="grid gap-5 md:grid-cols-[3fr_2fr] md:items-stretch">
          <label
            htmlFor="file-upload"
            className={`flex flex-col items-center justify-center gap-2 min-h-44 px-4 py-6 text-center border-2 border-dashed rounded-xl transition-colors ${
              uploading ? 'opacity-60' : 'cursor-pointer hover:bg-brand-50 hover:border-brand-600'
            } ${file ? 'border-brand-600 bg-brand-50' : 'border-slate-400 bg-slate-50'}`}
          >
            <Icon name={file ? 'check' : 'upload'} className="w-9 h-9 text-brand-600" />
            <span className="text-base font-semibold text-brand-700 break-all">
              {file ? file.name : (vi ? '1. Chọn ảnh từ máy' : '1. Choose a photo')}
            </span>
            <span className="text-sm text-slate-700 text-balance">
              {file
                ? (vi ? 'Bấm để chọn ảnh khác' : 'Press to choose another')
                : (vi ? 'JPG, PNG — tối đa 10MB, tự động thu nhỏ' : 'JPG, PNG — up to 10MB, resized automatically')}
            </span>
            <input
              id="file-upload"
              type="file"
              onChange={handleFileChange}
              accept="image/*"
              className="sr-only"
              disabled={uploading}
            />
          </label>

          <div className="flex flex-col gap-4 justify-end">
            <div>
              <FieldLabel htmlFor="gallery-category">{vi ? '2. Danh mục (không bắt buộc)' : '2. Category (optional)'}</FieldLabel>
              <select id="gallery-category"
                value={uploadCategory}
                onChange={(e) => setUploadCategory(e.target.value as GalleryCategory | '')}
                className={`${fieldClass} cursor-pointer`}
              >
                <option value="">{vi ? 'Không chọn' : 'None'}</option>
                {categoryOptions.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={handleUpload}
              disabled={!file || uploading}
              className="btn btn-primary w-full"
            >
              {uploading ? <Spinner /> : <Icon name="upload" className="w-5 h-5" />}
              {uploading ? t('admin.gallery.uploading') : (vi ? '3. Tải ảnh lên' : '3. Upload photo')}
            </button>
            {!file && !uploading && (
              <p className="-mt-2 text-sm text-slate-700">{vi ? 'Chọn ảnh trước, rồi bấm “Tải ảnh lên”.' : 'Choose a photo first, then press “Upload photo”.'}</p>
            )}
          </div>
        </div>
      </section>

      {cropModalOpen && pendingFile && (
        <ImageCropModal
          file={pendingFile}
          aspect={4 / 3} // Gallery grid tile: h-[200px] fixed height, ~4:3 measured column ratio
          title={t('admin.gallery.crop_title')}
          onCropComplete={(cropped) => {
            setFile(pendingFile);
            setCroppedThumbnail(cropped);
            setPendingFile(null);
            setCropModalOpen(false);
          }}
          onCancel={() => {
            setPendingFile(null);
            setCropModalOpen(false);
          }}
        />
      )}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between mb-4">
        <h2 className="text-xl font-semibold text-slate-900">
          {vi ? 'Ảnh đã đăng' : 'Published photos'}
          <span className="ml-2 rounded-full bg-slate-200 px-2.5 py-0.5 text-[15px] font-semibold text-slate-800 tabular-nums align-middle">{images.length}</span>
        </h2>
        <SearchField
          label={vi ? 'Tìm ảnh' : 'Search photos'}
          placeholder={vi ? 'Tìm theo tên ảnh...' : 'Search by photo name...'}
          value={searchTerm}
          onChange={(v) => { setSearchTerm(v); setCurrentPage(1); }}
        />
      </div>

      {paginatedImages.length === 0 ? (
        searchTerm ? (
          <EmptyState
            icon="search"
            title={vi ? 'Không tìm thấy ảnh nào' : 'No photos found'}
            action={<button type="button" onClick={() => setSearchTerm('')} className="btn btn-outline">{vi ? 'Xóa tìm kiếm' : 'Clear search'}</button>}
          />
        ) : (
          <EmptyState
            icon="gallery"
            title={vi ? 'Chưa có ảnh nào' : 'No photos yet'}
            description={vi ? 'Dùng phần “Tải ảnh mới lên” ở trên để thêm ảnh đầu tiên.' : 'Use “Upload a new photo” above to add the first one.'}
          />
        )
      ) : (
        <>
          <ul className="grid gap-4 grid-cols-1 min-[480px]:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {paginatedImages.map((img) => (
              <li key={img.id} className="overflow-hidden rounded-2xl border border-slate-200 bg-white flex flex-col">
                <img
                  src={img.thumbnailUrl || img.url}
                  alt={photoName(img.name) || t('gallery.photo')}
                  className="w-full aspect-[4/3] object-cover bg-slate-100"
                  loading="lazy"
                />
                <div className="p-4 flex flex-col gap-3 flex-1">
                  {editingId === img.id ? (
                    <>
                      <div>
                        <FieldLabel htmlFor={`gname-${img.id}`}>{t('admin.gallery.name')}</FieldLabel>
                        <input id={`gname-${img.id}`}
                          type="text"
                          value={editName}
                          onChange={(e) => setEditName(e.target.value)}
                          className={fieldClass}
                          autoFocus
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor={`gdate-${img.id}`}>{t('admin.gallery.date')}</FieldLabel>
                        <input id={`gdate-${img.id}`}
                          type="date"
                          value={editDate}
                          onChange={(e) => setEditDate(e.target.value)}
                          className={fieldClass}
                        />
                      </div>
                      <div>
                        <FieldLabel htmlFor={`gcat-${img.id}`}>{t('admin.gallery.category')}</FieldLabel>
                        <select id={`gcat-${img.id}`}
                          value={editCategory}
                          onChange={(e) => setEditCategory(e.target.value as GalleryCategory | '')}
                          className={`${fieldClass} cursor-pointer`}
                        >
                          <option value="">{vi ? 'Không chọn' : 'None'}</option>
                          {categoryOptions.map((opt) => (
                            <option key={opt.value} value={opt.value}>{opt.label}</option>
                          ))}
                        </select>
                      </div>
                      <div className="grid grid-cols-2 gap-2 mt-auto">
                        <button type="button" onClick={cancelEdit} className="btn btn-outline btn-sm">
                          {t('admin.gallery.cancel')}
                        </button>
                        <button type="button" onClick={() => saveEdit(img.id)} className="btn btn-primary btn-sm">
                          <Icon name="check" className="w-5 h-5" />
                          {t('admin.gallery.save')}
                        </button>
                      </div>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0">
                        {photoName(img.name) ? (
                          <p className="text-base font-semibold text-slate-900 truncate" title={photoName(img.name)}>{photoName(img.name)}</p>
                        ) : (
                          // Photos from the old gallery list were saved without a name.
                          <p className="text-[15px] italic text-slate-700">{t('admin.gallery.untitled')}</p>
                        )}
                        <p className="text-[15px] text-slate-700">{fmtDate(img.created)}</p>
                        {img.category && (
                          <span className="mt-1.5 inline-flex rounded-full bg-slate-200 px-2.5 py-0.5 text-sm font-semibold text-slate-800">
                            {categoryOptions.find((o) => o.value === img.category)?.label}
                          </span>
                        )}
                      </div>
                      {/* Always visible — a phone has no hover to reveal them. */}
                      <div className="grid grid-cols-2 gap-2 mt-auto">
                        <button type="button" onClick={() => startEdit(img)} className="btn btn-outline btn-sm">
                          <Icon name="edit" className="w-5 h-5" />
                          {vi ? 'Sửa' : 'Edit'}
                        </button>
                        <button type="button" onClick={() => handleDelete(img.id)} className="btn btn-danger btn-sm">
                          <Icon name="trash" className="w-5 h-5" />
                          {t('admin.gallery.delete')}
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>

          <Pagination
            page={currentPage}
            totalPages={totalPages}
            onChange={setCurrentPage}
            prevLabel={vi ? '← Trang trước' : '← Previous'}
            nextLabel={vi ? 'Trang sau →' : 'Next →'}
          />
        </>
      )}
    </div>
  );
}
