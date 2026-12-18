import type { Metadata } from 'next'
import localFont from 'next/font/local'
import './admin.css'

const nexaPro = localFont({
  src: [
    {
      path: '../../../public/fonts/NexaPro_Trial-Regular.otf',
      weight: '400',
      style: 'normal',
    },
    {
      path: '../../../public/fonts/NexaPro_Trial-Light.otf',
      weight: '300',
      style: 'normal',
    },
    {
      path: '../../../public/fonts/NexaPro_Trial-Bold.otf',
      weight: '700',
      style: 'normal',
    },
  ],
  variable: '--font-nexa-pro',
})

export const metadata: Metadata = {
  title: 'Perlogy Social Media Manager | Admin',
  description: 'Internal social media composer, 12-week campaign automation, and publishing dashboard for Perlogy Technologies.',
  robots: {
    index:  false,
    follow: false,
  },
}

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${nexaPro.variable} h-full`}>
      <body className="min-h-full">{children}</body>
    </html>
  )
}
