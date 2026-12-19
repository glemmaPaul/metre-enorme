import * as React from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <>
      <Helmet>
        <title>Page not found</title>
        <meta name="description" content="Page not found" />
      </Helmet>
      <main className="text-center">
        <h1 className="font-display text-4xl text-ink">Page not found</h1>
        <Link
          to="/"
          className="mt-6 inline-flex rounded-full bg-ink px-5 py-3 text-sm font-medium text-paper"
        >
          Back
        </Link>
      </main>
    </>
  );
}
