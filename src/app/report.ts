import axios from 'axios';
import { ReportFormValues } from 'app/components/ReportForm';

export const colorOptions = [
  { label: 'Activités physique', short: 'Jaune', value: '#ffde18' },
  { label: 'Découvrir le monde', short: 'Vert', value: '#97c065' },
  { label: 'Temps et espace', short: 'Marron', value: '#8b5e3c' },
  { label: 'Activités artistique', short: 'Violet', value: '#885ead' },
  { label: 'Apprendre et vivre ensemble', short: 'Rose', value: '#fe78bb' },
  { label: 'Langage écrit et oral', short: 'Rouge', value: '#fe0100' },
  { label: 'Structurer sa pensée', short: 'Bleu', value: '#40caf3' },
];

export const generatePDFLambda =
  process.env.REACT_APP_LAMBDA_URL ||
  'https://mi3xolp4ghx656xcieu24wfde40myzue.lambda-url.eu-west-3.on.aws/';

export function currentYearMonths() {
  const year = new Date().getFullYear();
  return {
    startMonth: `${year}-01`,
    endMonth: `${year}-12`,
  };
}

export function formatBytes(bytes: number) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function lastDayOfMonth(monthValue: string) {
  const [year, month] = monthValue.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return `${monthValue}-${String(lastDay).padStart(2, '0')}`;
}

export async function fileToBase64(file: File) {
  const text = await file.text();
  return btoa(unescape(encodeURIComponent(text)));
}

export function isClassExport(file: File) {
  const name = file.name.toLowerCase();
  return name.endsWith('.csv') || name.endsWith('.txt');
}

export type ClassExportPeek = {
  category: string;
  students: string[];
  competencyCount: number;
};

function splitCsvLine(line: string) {
  const cells: string[] = [];
  let current = '';
  let quoted = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];
    if (char === '"') {
      if (quoted && line[i + 1] === '"') {
        current += '"';
        i += 1;
      } else {
        quoted = !quoted;
      }
    } else if (char === ',' && !quoted) {
      cells.push(current.trim());
      current = '';
    } else {
      current += char;
    }
  }

  cells.push(current.trim());
  return cells;
}

export function peekClassExport(text: string): ClassExportPeek {
  const rows = text
    .replace(/^\uFEFF/, '')
    .split(/\r?\n/)
    .filter(line => line.trim());

  if (!rows.length) {
    return { category: '', students: [], competencyCount: 0 };
  }

  const headers = splitCsvLine(rows[0]);
  return {
    category: headers[0] || '',
    students: headers.slice(3).filter(Boolean),
    competencyCount: Math.max(0, rows.length - 1),
  };
}

export function monthLabel(monthValue: string) {
  const [year, month] = monthValue.split('-').map(Number);
  const date = new Date(year, month - 1, 1);
  return date.toLocaleDateString('en-GB', { month: 'long', year: 'numeric' });
}

export function monthsBetween(startMonth: string, endMonth: string) {
  const months: string[] = [];
  const [startYear, start] = startMonth.split('-').map(Number);
  const [endYear, end] = endMonth.split('-').map(Number);
  let year = startYear;
  let month = start;

  while (year < endYear || (year === endYear && month <= end)) {
    months.push(`${year}-${String(month).padStart(2, '0')}`);
    month += 1;
    if (month > 12) {
      month = 1;
      year += 1;
    }
  }

  return months;
}

export async function generateReportPdf(values: ReportFormValues) {
  const csv = await fileToBase64(values.file);
  const response = await axios.post(generatePDFLambda, {
    csv,
    year: values.year,
    start_date: `${values.startMonth}-01`,
    end_date: lastDayOfMonth(values.endMonth),
    color: values.color,
  });

  const url = response.data?.url;
  if (!url) {
    throw new Error('The PDF service did not return a download link.');
  }

  return url as string;
}

export function reportErrorMessage(error: any) {
  return (
    error?.response?.data?.error ||
    error?.message ||
    'Could not generate the PDF.'
  );
}
