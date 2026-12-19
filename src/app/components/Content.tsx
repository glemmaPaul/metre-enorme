import React from 'react';

export default function EnormeContent({ children }) {
  return (
    <main className="mx-auto w-full max-w-5xl flex-1 px-6 pb-8">
      {children}
    </main>
  );
}
