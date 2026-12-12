import { useState, useEffect, useId } from 'react';
import { useLanguage } from '../../contexts/LanguageContext';
import type { Translation } from '../../types/content';
import VisualEditor from '../VisualEditor';

interface BilingualFormProps {
  title: string;
  value: Translation;
  onChange: (value: Translation) => void;
  placeholder?: { vi: string; en: string };
  type?: 'input' | 'textarea' | 'editor';
  rows?: number;
  autoTranslate?: boolean;
  onAutoTranslate?: (from: 'vi' | 'en', to: 'vi' | 'en', text: string) => Promise<string>;
  required?: boolean;
}

export default function BilingualForm({
  title,
  value,
  onChange,
  placeholder = { vi: '', en: '' },
  type = 'input',
  rows = 4,
  autoTranslate = false,
  onAutoTranslate,
  required = false
}: BilingualFormProps) {
  const { language } = useLanguage();
  const fieldId = useId();
  const [activeTab, setActiveTab] = useState<'vi' | 'en'>('vi');
  const [isTranslating, setIsTranslating] = useState(false);

  // Auto-switch to current language on mount
  useEffect(() => {
    setActiveTab(language);
  }, [language]);

  const handleTextChange = (lang: 'vi' | 'en', text: string) => {
    onChange({ ...value, [lang]: text });
  };

  const handleAutoTranslate = async () => {
    if (!onAutoTranslate || !autoTranslate) return;
    
    const sourceLang = activeTab === 'vi' ? 'vi' : 'en';
    const targetLang = activeTab === 'vi' ? 'en' : 'vi';
    const sourceText = value[sourceLang];
    
    if (!sourceText.trim()) return;
    
    setIsTranslating(true);
    try {
      const translatedText = await onAutoTranslate(sourceLang, targetLang, sourceText);
      handleTextChange(targetLang, translatedText);
    } catch (error) {
      console.error('Translation failed:', error);
      // Could show toast notification here
    } finally {
      setIsTranslating(false);
    }
  };

  const formatText = (lang: 'vi' | 'en') => {
    const text = value[lang] || '';
    // Basic formatting: normalize spaces and punctuation
    const formatted = text
      .replace(/\s+/g, ' ')
      .replace(/\s+([.,!?])/g, '$1')
      .replace(/([.,!?])(?!\s)/g, '$1 ')
      .trim();
    handleTextChange(lang, formatted);
  };

  const vi = language === 'vi';
  const tabClass = (lang: 'vi' | 'en') =>
    `flex-1 inline-flex items-center justify-center gap-2 min-h-11 px-4 rounded-[10px] text-[15px] font-semibold transition-colors ${
      activeTab === lang
        ? 'bg-white text-brand-700 shadow-[0_1px_2px_rgba(28,26,23,0.12)]'
        : 'text-slate-700 hover:text-brand-700'
    }`;
  // A small mark on each language tab says whether that language has been
  // filled in yet, so nobody has to click across to check.
  const filledMark = (lang: 'vi' | 'en') =>
    value[lang]?.replace(/<[^>]*>/g, '').trim() ? (
      <span aria-hidden="true" className="h-2 w-2 rounded-full bg-green-600" />
    ) : (
      <span aria-hidden="true" className="h-2 w-2 rounded-full border border-slate-500" />
    );
  const filledLabel = (lang: 'vi' | 'en') =>
    value[lang]?.replace(/<[^>]*>/g, '').trim() ? '' : ` (${vi ? 'chưa có' : 'empty'})`;

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-lg font-semibold text-slate-900">
          {title}
          {required && <span className="ml-1.5 text-[13px] font-semibold text-red-700">({vi ? 'bắt buộc' : 'required'})</span>}
        </h3>
        {autoTranslate && (
          <button
            type="button"
            onClick={handleAutoTranslate}
            disabled={isTranslating || !value[activeTab]?.trim()}
            className="btn btn-outline btn-sm"
          >
            {isTranslating ? 'Translating...' : `Translate to ${activeTab === 'vi' ? 'English' : 'Vietnamese'}`}
          </button>
        )}
      </div>

      {/* Language Tabs */}
      <div role="group" aria-label={vi ? 'Ngôn ngữ' : 'Language'} className="flex gap-1 p-1 bg-slate-100 border border-slate-300 rounded-xl">
        <button
          type="button"
          aria-pressed={activeTab === 'vi'}
          onClick={() => setActiveTab('vi')}
          className={tabClass('vi')}
        >
          {filledMark('vi')}
          Tiếng Việt<span className="sr-only">{filledLabel('vi')}</span>
        </button>
        <button
          type="button"
          aria-pressed={activeTab === 'en'}
          onClick={() => setActiveTab('en')}
          className={tabClass('en')}
        >
          {filledMark('en')}
          English<span className="sr-only">{filledLabel('en')}</span>
        </button>
      </div>

      {/* Form Fields */}
      <div className="space-y-2">
        {/* The heading and the language tab already say what this field is
            and which language it is in; the label stays for screen readers. */}
        <div className="flex items-center justify-between gap-3">
          <label id={`${fieldId}-label`} htmlFor={fieldId} className="sr-only">
            {title} ({activeTab === 'vi' ? 'Tiếng Việt' : 'English'})
          </label>
          {/* Spacing tidy-up for longer plain text only: on the rich-text
              editor's HTML it would put spaces inside links ("facebook. com"). */}
          {type === 'textarea' && (
            <button
              type="button"
              onClick={() => formatText(activeTab)}
              className="ml-auto min-h-9 rounded-lg px-2 text-sm font-semibold text-brand-600 hover:bg-brand-50 transition-colors"
            >
              {vi ? 'Sửa khoảng trắng' : 'Tidy spacing'}
            </button>
          )}
        </div>
        
        {type === 'editor' ? (
          <VisualEditor
            labelledBy={`${fieldId}-label`}
            value={value[activeTab] || ''}
            onChange={(newContent) => handleTextChange(activeTab, newContent)}
          />
        ) : type === 'textarea' ? (
          <textarea
            id={fieldId}
            value={value[activeTab] || ''}
            onChange={(e) => handleTextChange(activeTab, e.target.value)}
            placeholder={placeholder[activeTab]}
            rows={rows}
            className="w-full px-4 py-3 rounded-xl border border-slate-300 bg-white text-base focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-colors resize-y"
          />
        ) : (
          <input
            id={fieldId}
            type="text"
            value={value[activeTab] || ''}
            onChange={(e) => handleTextChange(activeTab, e.target.value)}
            placeholder={placeholder[activeTab]}
            className="w-full min-h-12 px-4 py-3 rounded-xl border border-slate-300 bg-white text-base focus:ring-2 focus:ring-brand-600 focus:border-brand-600 transition-colors"
          />
        )}
        
        {/* Character count for textarea */}
        {type === 'textarea' && (
          <div className="text-sm text-slate-700 text-right">
            {value[activeTab]?.length || 0} {vi ? 'ký tự' : 'characters'}
          </div>
        )}
      </div>

      {/* Preview of other language */}
      {type !== 'editor' && value[activeTab === 'vi' ? 'en' : 'vi'] && (
        <div className="p-3 bg-slate-100 rounded-xl">
          <div className="text-sm font-semibold text-slate-700 mb-1">
            {activeTab === 'vi' ? 'English' : 'Tiếng Việt'}:
          </div>
          <div className="text-[15px] text-slate-800 truncate">
            {value[activeTab === 'vi' ? 'en' : 'vi']}
          </div>
        </div>
      )}
    </div>
  );
}
