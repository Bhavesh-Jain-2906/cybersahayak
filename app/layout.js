import './globals.css';
import { Outfit } from 'next/font/google';
import { ThemeProvider } from '@/context/ThemeContext';
import { AuthProvider } from '@/context/AuthContext';
import { ChatProvider } from '@/context/ChatContext';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['300', '400', '500', '600', '700'],
  variable: '--font-minimal-round',
  display: 'swap',
});

export const metadata = {
  title: 'Connor — AI-Powered Cybercrime Assistance Platform',
  description:
    'Conversational AI assistant providing immediate guidance, incident awareness, account recovery steps, and digital evidence preservation for cyber threats.',
  keywords: [
    'Connor',
    'cybercrime guidance',
    'UPI fraud assistance',
    'phishing awareness',
    'account recovery',
    'digital forensics',
    '1930 helpline',
  ],
};

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`dark ${outfit.variable}`}
    >
      <body className="min-h-screen w-full bg-white dark:bg-shield-950 font-sans antialiased text-slate-900 dark:text-slate-100 overflow-x-hidden">
        <ThemeProvider>
          <AuthProvider>
            <ChatProvider>
              {children}
            </ChatProvider>
          </AuthProvider>
        </ThemeProvider>
      </body>
    </html>
  );
}
