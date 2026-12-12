import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../contexts/LanguageContext';
import Icon from './Icon';

type Props = {
  value: string;
  /** What is being copied, for screen readers ("BSB", "Account number"). */
  label: string;
};

// Copies one value to the clipboard and says so in place for two seconds.
// People paste bank details into their banking app, so retyping them is
// where mistakes happen.
export default function CopyButton({ value, label }: Props) {
  const { t } = useLanguage();
  const [state, setState] = useState<'idle' | 'copied' | 'failed'>('idle');
  const timer = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(timer.current), []);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setState('copied');
    } catch {
      setState('failed');
    }
    window.clearTimeout(timer.current);
    timer.current = window.setTimeout(() => setState('idle'), 2000);
  };

  return (
    <button
      type="button"
      onClick={() => void copy()}
      className="inline-flex shrink-0 items-center gap-1.5 min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-[15px] font-semibold text-brand-700 hover:bg-slate-50"
      aria-label={`${t('give.copy')}: ${label}`}
    >
      {state === 'copied' && <Icon name="check" className="h-4 w-4" />}
      <span aria-live="polite">
        {state === 'copied' ? t('give.copied') : state === 'failed' ? t('give.copy_failed') : t('give.copy')}
      </span>
    </button>
  );
}
