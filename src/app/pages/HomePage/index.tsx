import React, { useState } from 'react';
import axios from 'axios';
import { Helmet } from 'react-helmet-async';
import ReportForm, { ReportFormValues } from 'app/components/ReportForm';

const generatePDFLambda =
  process.env.REACT_APP_LAMBDA_URL ||
  'https://mi3xolp4ghx656xcieu24wfde40myzue.lambda-url.eu-west-3.on.aws/';

function lastDayOfMonth(monthValue: string) {
  const [year, month] = monthValue.split('-').map(Number);
  const lastDay = new Date(year, month, 0).getDate();
  return `${monthValue}-${String(lastDay).padStart(2, '0')}`;
}

async function fileToBase64(file: File) {
  const text = await file.text();
  return btoa(unescape(encodeURIComponent(text)));
}

export function HomePage() {
  const [isGenerating, setIsGenerating] = useState(false);
  const [notice, setNotice] = useState<{
    tone: 'error' | 'success';
    text: string;
  } | null>(null);

  async function generateReports(values: ReportFormValues) {
    setIsGenerating(true);
    setNotice(null);

    try {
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

      window.open(url, '_blank');
      setNotice({
        tone: 'success',
        text: 'Reports are ready. The PDF opened in a new tab.',
      });
    } catch (error: any) {
      const errorMessage =
        error?.response?.data?.error ||
        error?.message ||
        'Could not generate the PDF.';
      setNotice({
        tone: 'error',
        text: errorMessage,
      });
    } finally {
      setIsGenerating(false);
    }
  }

  return (
    <>
      <Helmet>
        <title>Kanjer · PDF reports</title>
        <meta
          name="description"
          content="Upload a class CSV and generate competency PDF reports."
        />
      </Helmet>
      <div className="w-full max-w-xl">
        <div className="rounded-[2rem] border border-white/70 bg-white/80 p-6 shadow-card backdrop-blur sm:p-8">
          <ReportForm onSubmit={generateReports} isGenerating={isGenerating} />
        </div>

        {notice && (
          <p
            className={`mt-5 rounded-2xl px-4 py-3 text-sm ${
              notice.tone === 'error'
                ? 'bg-red-50 text-red-800'
                : 'bg-emerald-50 text-emerald-800'
            }`}
          >
            {notice.text}
          </p>
        )}
      </div>
    </>
  );
}
