import '@fontsource-variable/big-shoulders/opsz.css';
import '@fontsource-variable/atkinson-hyperlegible-next';
import '@fontsource/anton';
import '@fontsource-variable/archivo/wght.css';
import './globals.css';

export const metadata = {
  title: 'Spielzimmer',
  description: 'Selbst ausgedachte Spiele mit Freunden live spielen.',
  applicationName: 'Spielzimmer',
  // iPhone: als Web-App vom Home-Bildschirm im Vollbild starten, weiße Statusleiste mit dunkler Schrift
  appleWebApp: {
    capable: true,
    title: 'Spielzimmer',
    statusBarStyle: 'default',
  },
  // Raum-Codes und Punkte nicht als Telefonnummern verlinken
  formatDetection: { telephone: false, email: false, address: false },
  // Next.js setzt nur das neue mobile-web-app-capable; ältere iOS-Versionen brauchen noch dieses Tag
  other: { 'apple-mobile-web-app-capable': 'yes' },
};

export const viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  // Immer hell, auch wenn das Handy im Dunkelmodus ist: für beide Modi Weiß, und „only“ verbietet dem Browser,
  // die Seite selbst abzudunkeln (Chrome auf Android)
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#ffffff' },
  ],
  colorScheme: 'only light',
};

export default function RootLayout({ children }) {
  return (
    // Farben direkt am Element: Schon bevor das CSS geladen ist, blitzt im Dunkelmodus nichts schwarz auf
    <html lang="de" style={{ background: '#ffffff', colorScheme: 'only light' }}>
      <body>{children}</body>
    </html>
  );
}
