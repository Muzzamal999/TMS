import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'University LMS · NSCT Prep',
  description: 'University learning management portal with NSCT preparation, practice tests and progress tracking.',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
