import type { ReactNode } from 'react';
import Icon, { type IconName } from '../Icon';

// Small building blocks shared by the admin pages, so every page has the
// same header, the same filter tabs, the same search box and the same empty
// state. See DESIGN.md § Admin.

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between mb-6">
      <div className="min-w-0">
        <h1 className="font-serif text-[28px] leading-tight font-bold text-slate-900 md:text-3xl">{title}</h1>
        {description && <p className="mt-1.5 text-base text-slate-700">{description}</p>}
      </div>
      {actions && <div className="flex flex-col gap-2 sm:flex-row sm:shrink-0">{actions}</div>}
    </div>
  );
}

// Two or three mutually exclusive views of one list (e.g. Active / Archive).
// Drawn as one segmented control, not as separate primary buttons, so it
// reads as a filter and not as an action.
export function Segmented<T extends string>({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: T;
  options: { value: T; label: string; count?: number }[];
  onChange: (value: T) => void;
}) {
  // Three labels side by side don't fit a phone, so there each count sits
  // under its label instead of beside it.
  const stack = options.length >= 3;
  return (
    <div role="group" aria-label={label} className="inline-flex w-full sm:w-auto rounded-xl border border-slate-300 bg-slate-100 p-1">
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`flex-1 sm:flex-none inline-flex items-center justify-center whitespace-nowrap min-h-11 rounded-[10px] text-[15px] font-semibold transition-colors duration-200 ${
              stack ? 'flex-col gap-1 px-2 py-1.5 sm:flex-row sm:gap-2 sm:px-4 sm:py-0' : 'gap-2 px-4'
            } ${
              active ? 'bg-white text-brand-700 shadow-[0_1px_2px_rgba(28,26,23,0.12)]' : 'text-slate-700 hover:text-brand-700'
            }`}
          >
            {opt.label}
            {typeof opt.count === 'number' && (
              <span className={`rounded-full px-2 py-0.5 text-[13px] leading-none tabular-nums ${active ? 'bg-brand-50 text-brand-700' : 'bg-slate-200 text-slate-800'}`}>
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

export function SearchField({
  value,
  onChange,
  label,
  placeholder,
}: {
  value: string;
  onChange: (value: string) => void;
  label: string;
  placeholder?: string;
}) {
  return (
    <div className="relative w-full sm:w-72">
      <Icon name="search" className="w-5 h-5 text-slate-600 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
      <input
        type="search"
        aria-label={label}
        placeholder={placeholder || label}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="w-full min-h-12 rounded-xl border border-slate-300 bg-white pl-11 pr-4 text-base focus:ring-2 focus:ring-brand-600 focus:border-brand-600"
      />
    </div>
  );
}

export function EmptyState({ icon, title, description, action }: { icon: IconName; title: string; description?: string; action?: ReactNode }) {
  return (
    <div className="rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      <span className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
        <Icon name={icon} className="w-7 h-7" />
      </span>
      <p className="text-lg font-semibold text-slate-900">{title}</p>
      {description && <p className="mt-1 text-base text-slate-700 max-w-md mx-auto">{description}</p>}
      {action && <div className="mt-5 flex justify-center">{action}</div>}
    </div>
  );
}

export function Pagination({
  page,
  totalPages,
  onChange,
  summary,
  prevLabel,
  nextLabel,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
  summary?: string;
  prevLabel: string;
  nextLabel: string;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between mt-4">
      {summary && <p className="text-[15px] text-slate-700">{summary}</p>}
      <div className="flex items-center gap-2">
        <button type="button" onClick={() => onChange(Math.max(1, page - 1))} disabled={page === 1} className="btn btn-outline btn-sm flex-1 sm:flex-none">
          {prevLabel}
        </button>
        <span className="px-3 text-[15px] font-semibold text-slate-800 tabular-nums">{page} / {totalPages}</span>
        <button type="button" onClick={() => onChange(Math.min(totalPages, page + 1))} disabled={page === totalPages} className="btn btn-outline btn-sm flex-1 sm:flex-none">
          {nextLabel}
        </button>
      </div>
    </div>
  );
}

export function Spinner({ className = 'h-5 w-5' }: { className?: string }) {
  return (
    <svg aria-hidden="true" className={`animate-spin ${className}`} fill="none" viewBox="0 0 24 24">
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
    </svg>
  );
}

// The save / cancel bar under a long form: Cancel first, Save last (the
// last child fills the width on a phone). It stays in view while the form
// scrolls — above the phone tab bar, at the bottom of the window on desktop
// — so the save button never has to be hunted for.
export function FormActions({ children }: { children: ReactNode }) {
  return (
    <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] md:bottom-0 z-30 mt-6 -mx-4 sm:-mx-6 lg:-mx-8 border-t border-slate-200 bg-white px-4 py-3 sm:px-6 lg:px-8">
      <div className="max-w-3xl flex flex-wrap gap-2 sm:gap-3 justify-end [&>*]:whitespace-nowrap max-sm:[&>*]:!px-4 [&>*:last-child]:flex-1 sm:[&>*:last-child]:flex-none">{children}</div>
    </div>
  );
}

// Field label. Required fields get a visible word, not only a red star.
export function FieldLabel({ htmlFor, children, required, requiredLabel }: { htmlFor?: string; children: ReactNode; required?: boolean; requiredLabel?: string }) {
  return (
    <label htmlFor={htmlFor} className="block text-base font-semibold text-slate-900 mb-2">
      {children}
      {required && <span className="ml-1.5 text-[13px] font-semibold text-red-700">({requiredLabel || '*'})</span>}
    </label>
  );
}

export const fieldClass =
  'w-full min-h-12 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-base text-slate-900 focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-colors';
