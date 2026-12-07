import { useRef, useState } from 'react';
import { buildBackup, restoreBackup } from '../lib/backup';
import { download } from '../lib/exporters';
import { IconDownload, IconUpload } from './Icons';

/** Download all saved data as a JSON file, or restore it from one. */
export function BackupPanel({ onNotify }: { onNotify: (message: string) => void }) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const exportBackup = () => {
    const backup = buildBackup(localStorage);
    const stamp = new Date().toISOString().slice(0, 10);
    download(new Blob([JSON.stringify(backup, null, 2)], { type: 'application/json' }), `investment-calc-backup-${stamp}.json`);
    onNotify('فایل پشتیبان دانلود شد');
  };

  const importBackup = async (file: File) => {
    setError('');
    if (file.size > 5 * 1024 * 1024) {
      setError('حجم فایل بیش از حد مجاز است');
      return;
    }
    const text = await file.text();
    if (!window.confirm('همه تنظیمات، سناریوها و واریزهای فعلی با محتوای این فایل جایگزین می‌شوند. ادامه می‌دهید؟')) return;
    const result = restoreBackup(localStorage, text);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    window.location.reload();
  };

  return (
    <section aria-labelledby="backup-title" className="no-print rounded-3xl border border-slate-200/80 bg-surface p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 id="backup-title" className="text-lg font-bold text-slate-900">
            پشتیبان‌گیری از داده‌ها
          </h2>
          <p className="mt-0.5 max-w-2xl text-sm leading-6 text-slate-500">
            داده‌ها فقط در همین مرورگر ذخیره می‌شوند و با پاک کردن تاریخچه مرورگر از بین می‌روند. از همه تنظیمات و سناریوها فایل
            پشتیبان بگیرید یا آن را روی دستگاه دیگری بازیابی کنید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={exportBackup}
            className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-700"
          >
            <IconDownload /> دریافت فایل پشتیبان
          </button>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-surface px-3.5 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            <IconUpload /> بازیابی از فایل
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            aria-label="انتخاب فایل پشتیبان"
            onChange={(e) => {
              const f = e.target.files?.[0];
              e.target.value = '';
              if (f) void importBackup(f);
            }}
          />
        </div>
      </div>
      {error && (
        <p role="alert" className="mt-3 rounded-xl bg-rose-50 px-3 py-2 text-sm text-rose-700">
          {error}
        </p>
      )}
    </section>
  );
}
