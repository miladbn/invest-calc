import { useEffect, useRef, useState } from 'react';

interface Props {
  open: boolean;
  defaultName: string;
  onClose: () => void;
  onSave: (name: string) => void;
}

export function SaveDialog({ open, defaultName, onClose, onSave }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(defaultName);

  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) {
      setName(defaultName);
      d.showModal();
    } else if (!open && d.open) d.close();
  }, [open, defaultName]);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()}
      className="m-auto w-[min(92vw,420px)] rounded-3xl bg-surface p-0 text-slate-900 shadow-2xl backdrop:bg-black/50 backdrop:backdrop-blur-sm"
      dir="rtl"
    >
      <form
        className="p-6"
        onSubmit={(e) => {
          e.preventDefault();
          const n = name.trim();
          if (n) onSave(n);
        }}
      >
        <h2 className="text-lg font-bold text-slate-900">ذخیره سناریو</h2>
        <p className="mt-1 text-sm text-slate-500">تنظیمات فعلی با این نام در مرورگر ذخیره می‌شود.</p>
        <label className="mt-4 block text-sm font-medium text-slate-700" htmlFor="scenario-name">
          نام سناریو
        </label>
        <input
          id="scenario-name"
          autoFocus
          value={name}
          maxLength={60}
          onChange={(e) => setName(e.target.value)}
          className="mt-1.5 h-11 w-full rounded-xl border border-slate-200 px-3 outline-none focus:border-blue-500 focus:ring-4 focus:ring-blue-100"
        />
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100">
            انصراف
          </button>
          <button
            type="submit"
            disabled={!name.trim()}
            className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
          >
            ذخیره
          </button>
        </div>
      </form>
    </dialog>
  );
}
