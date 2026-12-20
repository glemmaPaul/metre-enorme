import React, { useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import ReportForm, { ReportFormValues } from 'app/components/ReportForm';
import { generateReportPdf, reportErrorMessage } from 'app/report';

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
      const url = await generateReportPdf(values);
      window.open(url, '_blank');
      setNotice({
        tone: 'success',
        text: 'Reports are ready. The PDF opened in a new tab.',
      });
    } catch (error: any) {
      setNotice({
        tone: 'error',
        text: reportErrorMessage(error),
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

        <Link
          to="/studio"
          className="mt-6 block text-center text-sm text-mist underline-offset-4 hover:text-ink hover:underline"
        >
          Open Studio
        </Link>
      </div>
    </>
  );
}
