import { useState, useEffect, useRef } from 'react';
import { v4 as uuidv4 } from 'uuid';
import { useLanguage } from '../contexts/LanguageContext';
import { subscribeJson, saveItem, saveJson, deleteItem } from '../lib/storage';
import { logAuditAction } from '../lib/audit';
import toast from 'react-hot-toast';
import Icon from '../components/Icon';
import { PageHeader, EmptyState, FieldLabel, Spinner, fieldClass } from '../components/admin/AdminUI';

export type RosterMember = {
  id: string;
  name: string;
  role: string;
  photoUrl?: string;
  visible: boolean;
  order: number;
};

export default function AdminMinistries() {
  const { t, language } = useLanguage();
  const vi = language === 'vi';
  const [roster, setRoster] = useState<RosterMember[]>([]);
  const [formData, setFormData] = useState({ name: '', role: '', photoUrl: '' });
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const nameInput = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const unsub = subscribeJson<RosterMember[]>('roster', (data) => {
      setRoster((data || []).slice().sort((a, b) => a.order - b.order));
    });
    return unsub;
  }, []);

  const resetForm = () => {
    setFormData({ name: '', role: '', photoUrl: '' });
    setEditingId(null);
  };

  const startAdd = () => {
    resetForm();
    document.getElementById('person-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInput.current?.focus({ preventScroll: true });
  };

  const startEdit = (member: RosterMember) => {
    setEditingId(member.id);
    setFormData({ name: member.name, role: member.role, photoUrl: member.photoUrl || '' });
    document.getElementById('person-form')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    nameInput.current?.focus({ preventScroll: true });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.role.trim()) return;
    setIsSubmitting(true);
    try {
      const existing = editingId ? roster.find((m) => m.id === editingId) : undefined;
      const member: RosterMember = existing
        ? {
            ...existing,
            name: formData.name.trim(),
            role: formData.role.trim(),
            photoUrl: formData.photoUrl.trim() || undefined,
          }
        : {
            id: uuidv4(),
            name: formData.name.trim(),
            role: formData.role.trim(),
            photoUrl: formData.photoUrl.trim() || undefined,
            visible: true,
            // roster.length collides with an existing order value once any
            // member has been deleted (e.g. 3 members order 0/1/2, delete the
            // middle one, length is back to 2 but the survivors are 0/2) — use
            // one past the current max instead so order stays unique.
            order: roster.length ? Math.max(...roster.map((m) => m.order)) + 1 : 0,
          };
      await saveItem('roster', member);
      await logAuditAction(existing ? 'roster.update' : 'roster.create', { name: member.name });
      resetForm();
      toast.success(existing
        ? (vi ? `Đã lưu thông tin của ${member.name}.` : `Saved ${member.name}.`)
        : (vi ? `Đã thêm ${member.name}.` : `Added ${member.name}.`));
    } catch {
      toast.error(vi ? 'Lỗi khi lưu.' : 'Error saving.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleVisible = async (member: RosterMember) => {
    setBusyId(member.id);
    try {
      await saveItem('roster', { ...member, visible: !member.visible });
      toast.success(member.visible
        ? (vi ? `${member.name} đã được ẩn khỏi trang web.` : `${member.name} is now hidden from the website.`)
        : (vi ? `${member.name} đã hiện trên trang web.` : `${member.name} now shows on the website.`));
    } catch {
      toast.error(vi ? 'Lỗi khi lưu.' : 'Error saving.');
    } finally {
      setBusyId(null);
    }
  };

  const move = async (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= roster.length) return;
    const updated = roster.slice();
    const a = updated[index];
    const b = updated[target];
    updated[index] = { ...b, order: a.order };
    updated[target] = { ...a, order: b.order };
    // Write both swapped members in one batch (saveJson) instead of two
    // sequential saveItem calls — if the second write failed after the
    // first succeeded, both members would end up sharing one `order` value
    // and the roster's sort order would silently become undefined.
    setBusyId(a.id);
    try {
      await saveJson('roster', updated);
    } catch {
      toast.error(vi ? 'Lỗi khi lưu.' : 'Error saving.');
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (member: RosterMember) => {
    if (!confirm(vi
      ? `Xóa ${member.name} khỏi Ban mục vụ?\n\nViệc này không thể hoàn tác. Nếu chỉ muốn tạm thời không hiện, hãy bấm “Ẩn”.`
      : `Remove ${member.name} from the council?\n\nThis cannot be undone. To keep them but stop showing them, press “Hide”.`)) return;
    setBusyId(member.id);
    try {
      await deleteItem('roster', member.id);
      await logAuditAction('roster.delete', { id: member.id });
      if (editingId === member.id) resetForm();
      toast.success(vi ? `Đã xóa ${member.name}.` : `Removed ${member.name}.`);
    } catch {
      toast.error(vi ? 'Lỗi khi xóa.' : 'Error deleting.');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="container-xl py-6 md:py-8">
      <PageHeader
        title={t('nav.ministries')}
        description={vi
          ? 'Những người hiện trên trang Ban mục vụ, theo thứ tự này. Dùng “Lên” và “Xuống” để đổi thứ tự.'
          : 'The people shown on the Parish Council page, in this order. Use “Up” and “Down” to change the order.'}
        actions={
          <button type="button" onClick={startAdd} className="btn btn-primary">
            <Icon name="plus" className="w-5 h-5" />
            {t('admin.add_person')}
          </button>
        }
      />

      <div className="max-w-4xl">
        {roster.length === 0 ? (
          <EmptyState
            icon="ministries"
            title={t('admin.no_roster')}
            description={vi ? 'Thêm người đầu tiên bằng mẫu bên dưới.' : 'Add the first person with the form below.'}
          />
        ) : (
          <ol className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
            {roster.map((member, index) => (
              <li key={member.id} className={`border-t border-slate-200 first:border-t-0 px-4 py-4 ${editingId === member.id ? 'bg-brand-50' : ''}`}>
                <div className="flex flex-col gap-3 md:flex-row md:items-center">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="w-6 shrink-0 text-right text-[15px] font-semibold text-slate-700 tabular-nums">{index + 1}.</span>
                    <span className="w-12 h-12 rounded-full bg-slate-100 border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center text-sm font-bold text-slate-700">
                      {member.photoUrl ? <img src={member.photoUrl} alt="" className="w-full h-full object-cover" /> : member.name.slice(0, 2).toUpperCase()}
                    </span>
                    <div className="min-w-0">
                      <p className="text-base font-semibold text-slate-900">{member.name}</p>
                      <p className="text-[15px] text-slate-700">{member.role}</p>
                      {member.visible ? (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-green-50 px-2.5 py-0.5 text-[13px] font-semibold text-green-800">
                          <Icon name="eye" className="w-4 h-4" /> {vi ? 'Đang hiện trên trang' : 'Shown on the website'}
                        </span>
                      ) : (
                        <span className="mt-1 inline-flex items-center gap-1 rounded-full bg-slate-200 px-2.5 py-0.5 text-[13px] font-semibold text-slate-800">
                          <Icon name="eyeOff" className="w-4 h-4" /> {vi ? 'Đang ẩn' : 'Hidden'}
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 md:flex md:shrink-0">
                    <button type="button" onClick={() => void move(index, -1)} disabled={index === 0 || busyId !== null} className="btn btn-outline btn-sm !px-3">
                      <Icon name="up" className="w-5 h-5" />{t('admin.move_up')}
                    </button>
                    <button type="button" onClick={() => void move(index, 1)} disabled={index === roster.length - 1 || busyId !== null} className="btn btn-outline btn-sm !px-3">
                      <Icon name="down" className="w-5 h-5" />{t('admin.move_down')}
                    </button>
                    <button type="button" onClick={() => startEdit(member)} className="btn btn-outline btn-sm !px-3">
                      <Icon name="edit" className="w-5 h-5" />{vi ? 'Sửa' : 'Edit'}
                    </button>
                    <button type="button" onClick={() => void toggleVisible(member)} disabled={busyId === member.id} className="btn btn-outline btn-sm !px-3">
                      <Icon name={member.visible ? 'eyeOff' : 'eye'} className="w-5 h-5" />
                      {member.visible ? (vi ? 'Ẩn' : 'Hide') : (vi ? 'Hiện' : 'Show')}
                    </button>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        )}

        <section id="person-form" className="card mt-6 scroll-mt-6">
          <h2 className="text-xl font-semibold text-slate-900">
            {editingId ? (vi ? 'Sửa thông tin' : 'Edit details') : t('admin.add_person')}
          </h2>
          <p className="mt-1 mb-5 text-[15px] text-slate-700">
            {editingId
              ? (vi ? 'Sửa tên, vai trò hoặc ảnh rồi bấm “Lưu thay đổi”. Muốn bỏ người này khỏi trang web, hãy dùng “Ẩn” hoặc “Xóa khỏi danh sách”.' : 'Change the name, role or photo, then press “Save changes”. To take this person off the website, use “Hide” or “Remove from the list”.')
              : (vi ? 'Người mới được thêm vào cuối danh sách và hiện trên trang ngay.' : 'New people are added at the end of the list and show on the website straight away.')}
          </p>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <div className="grid gap-5 md:grid-cols-2">
              <div>
                <FieldLabel htmlFor="ministry-name" required requiredLabel={vi ? 'bắt buộc' : 'required'}>{t('admin.full_name')}</FieldLabel>
                <input id="ministry-name"
                  ref={nameInput}
                  type="text"
                  placeholder={vi ? 'Ví dụ: Ông Giuse Trần Văn A' : 'e.g. Mr Joseph Tran'}
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className={fieldClass}
                  required
                />
              </div>
              <div>
                <FieldLabel htmlFor="ministry-role" required requiredLabel={vi ? 'bắt buộc' : 'required'}>{t('admin.role')}</FieldLabel>
                <input id="ministry-role"
                  type="text"
                  placeholder={vi ? 'Ví dụ: Chủ tịch HĐMV' : 'e.g. Council chair'}
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className={fieldClass}
                  required
                />
              </div>
            </div>
            <div>
              <FieldLabel htmlFor="ministry-photo">{vi ? 'Đường dẫn ảnh (không bắt buộc)' : 'Photo link (optional)'}</FieldLabel>
              <input id="ministry-photo"
                type="url"
                inputMode="url"
                placeholder="https://..."
                value={formData.photoUrl}
                onChange={(e) => setFormData({ ...formData, photoUrl: e.target.value })}
                className={fieldClass}
              />
            </div>
            <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
              {/* Removing someone lives here, behind "Edit", rather than on
                  every row — one step further away from an accidental tap. */}
              {editingId && (() => {
                const member = roster.find((m) => m.id === editingId);
                return member ? (
                  <button type="button" onClick={() => void handleDelete(member)} disabled={busyId === member.id} className="btn btn-danger sm:mr-auto">
                    <Icon name="trash" className="w-5 h-5" />
                    {vi ? 'Xóa khỏi danh sách' : 'Remove from the list'}
                  </button>
                ) : null;
              })()}
              {editingId && (
                <button type="button" onClick={resetForm} className="btn btn-outline">{t('admin.cancel')}</button>
              )}
              <button type="submit" disabled={isSubmitting} className="btn btn-primary">
                {isSubmitting ? <Spinner /> : <Icon name={editingId ? 'check' : 'plus'} className="w-5 h-5" />}
                {editingId ? (vi ? 'Lưu thay đổi' : 'Save changes') : t('admin.add_person')}
              </button>
            </div>
          </form>
        </section>
      </div>
    </div>
  );
}
