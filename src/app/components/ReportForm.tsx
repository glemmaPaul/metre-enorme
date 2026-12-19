import React, { useRef, useState } from 'react';

export type ReportFormValues = {
  file: File;
  color: string;
  year: string;
  startMonth: string;
  endMonth: string;
};

const colorOptions = [
  { label: 'Activités physique', short: 'Jaune', value: '#ffde18' },
  { label: 'Découvrir le monde', short: 'Vert', value: '#97c065' },
  { label: 'Temps et espace', short: 'Marron', value: '#8b5e3c' },
  { label: 'Activités artistique', short: 'Violet', value: '#885ead' },
  { label: 'Apprendre et vivre ensemble', short: 'Rose', value: '#fe78bb' },
  { label: 'Langage écrit et oral', short: 'Rouge', value: '#fe0100' },
  { label: 'Structurer sa pensée', short: 'Bleu', value: '#40caf3' },
];

function currentYearMonths() {
  const year = new Date().getFullYear();
  return {
    startMonth: `${year}-01`,
    endMonth: `${year}-12`,
  };
}

function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export default function ReportForm({
  onSubmit,
  isGenerating = false,
}: {
  onSubmit: (values: ReportFormValues) => void;
  isGenerating?: boolean;
}) {
  const defaults = currentYearMonths();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [file, setFile] = useState<File | null>(null);
  const [isDragging, setIsDragging] = useState(false);
  const [color, setColor] = useState(colorOptions[0].value);
  const [year, setYear] = useState('');
  const [startMonth, setStartMonth] = useState(defaults.startMonth);
  const [endMonth, setEndMonth] = useState(defaults.endMonth);
  const [error, setError] = useState<string | null>(null);
  const [classError, setClassError] = useState<string | null>(null);

  const selectedColor = colorOptions.find(
    option => option.value.toLowerCase() === color.toLowerCase(),
  );

  function acceptFile(nextFile?: File | null) {
    if (!nextFile) return;
    const name = nextFile.name.toLowerCase();
    if (!name.endsWith('.csv') && !name.endsWith('.txt')) {
      setError('Please choose a CSV or TXT file.');
      return;
    }
    setError(null);
    setFile(nextFile);
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const nextClassError = year.trim() ? null : 'Enter the class.';
    setClassError(nextClassError);

    if (!file) {
      setError('Add a class CSV to generate the reports.');
      return;
    }
    if (nextClassError) {
      setError(null);
      return;
    }
    if (!color) {
      setError('Pick a competency color.');
      return;
    }
    if (!startMonth || !endMonth) {
      setError('Choose the reporting period.');
      return;
    }
    if (startMonth > endMonth) {
      setError('The start month must be before the end month.');
      return;
    }
    setError(null);
    onSubmit({
      file,
      color,
      year: year.trim(),
      startMonth,
      endMonth,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-8">
      <section>
        <div className="mb-3 flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-ink">CSV file</span>
          {file && (
            <button
              type="button"
              onClick={() => {
                setFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
              className="text-sm text-mist underline-offset-4 hover:text-ink hover:underline"
            >
              Remove
            </button>
          )}
        </div>

        <label
          onDragEnter={event => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragOver={event => {
            event.preventDefault();
            setIsDragging(true);
          }}
          onDragLeave={event => {
            event.preventDefault();
            setIsDragging(false);
          }}
          onDrop={event => {
            event.preventDefault();
            setIsDragging(false);
            acceptFile(event.dataTransfer.files?.[0]);
          }}
          className={`flex cursor-pointer flex-col items-center justify-center rounded-3xl border border-dashed px-6 py-10 text-center transition ${
            isDragging
              ? 'border-ink bg-white'
              : file
              ? 'border-ink/20 bg-white'
              : 'border-line bg-white/70 hover:border-ink/30 hover:bg-white'
          }`}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.txt,text/csv,text/plain"
            className="sr-only"
            onChange={event => acceptFile(event.target.files?.[0])}
          />
          <span className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-paper text-ink">
            <svg
              viewBox="0 0 24 24"
              className="h-6 w-6"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.6"
            >
              <path
                d="M12 16V5m0 0 4 4m-4-4-4 4"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <path
                d="M5 16.5V18a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-1.5"
                strokeLinecap="round"
              />
            </svg>
          </span>
          {file ? (
            <>
              <p className="text-base font-medium text-ink">{file.name}</p>
              <p className="mt-1 text-sm text-mist">
                {formatBytes(file.size)} · click or drop to replace
              </p>
            </>
          ) : (
            <>
              <p className="text-base font-medium text-ink">
                Drop the class export here
              </p>
              <p className="mt-1 text-sm text-mist">
                or click to browse · CSV or TXT
              </p>
            </>
          )}
        </label>
      </section>

      <section className="grid gap-6 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="mb-2 block text-sm font-medium text-ink">Class</span>
          <input
            value={year}
            onChange={event => {
              setYear(event.target.value);
              if (classError) setClassError(null);
            }}
            aria-invalid={Boolean(classError)}
            className={`w-full rounded-2xl border bg-white px-4 py-3 text-ink outline-none transition ${
              classError
                ? 'border-red-400 focus:border-red-500'
                : 'border-line focus:border-ink'
            }`}
          />
          {classError && (
            <span className="mt-2 block text-sm text-red-800">{classError}</span>
          )}
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-ink">From</span>
          <input
            type="month"
            value={startMonth}
            onChange={event => setStartMonth(event.target.value)}
            className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-ink outline-none transition focus:border-ink"
          />
        </label>

        <label className="block">
          <span className="mb-2 block text-sm font-medium text-ink">To</span>
          <input
            type="month"
            value={endMonth}
            onChange={event => setEndMonth(event.target.value)}
            className="w-full rounded-2xl border border-line bg-white px-4 py-3 text-ink outline-none transition focus:border-ink"
          />
        </label>
      </section>

      <section>
        <div className="mb-3 flex items-center justify-between gap-4">
          <span className="text-sm font-medium text-ink">Competency color</span>
          <span className="text-sm text-mist">
            {selectedColor ? selectedColor.label : color}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          {colorOptions.map(option => {
            const active = option.value.toLowerCase() === color.toLowerCase();
            return (
              <button
                key={option.value}
                type="button"
                onClick={() => setColor(option.value)}
                className={`flex items-center gap-3 rounded-2xl border px-3 py-3 text-left transition ${
                  active
                    ? 'border-ink bg-white shadow-sm'
                    : 'border-line bg-white/70 hover:border-ink/20 hover:bg-white'
                }`}
              >
                <span
                  className="h-7 w-7 shrink-0 rounded-full ring-1 ring-black/10"
                  style={{ backgroundColor: option.value }}
                />
                <span className="text-sm font-medium text-ink">
                  {option.short}
                </span>
              </button>
            );
          })}
          <label className="flex items-center gap-3 rounded-2xl border border-line bg-white/70 px-3 py-3">
            <input
              type="color"
              value={color}
              onChange={event => setColor(event.target.value)}
              className="h-7 w-7 cursor-pointer rounded-full border-0 bg-transparent p-0"
              aria-label="Custom color"
            />
            <span className="text-sm font-medium text-ink">Custom</span>
          </label>
        </div>
      </section>

      {error && (
        <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <button
        type="submit"
        disabled={isGenerating}
        className="flex w-full items-center justify-center rounded-full bg-ink px-6 py-4 text-sm font-medium tracking-wide text-paper transition hover:bg-stone-800 disabled:cursor-wait disabled:opacity-70"
      >
        {isGenerating ? 'Generating reports…' : 'Generate PDF reports'}
      </button>
    </form>
  );
}
