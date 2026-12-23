export const metadata = {
  title: 'FICH LAKAY AI — Analiz Match & 5 Lis Fich',
  description: 'Sistèm analiz estatistik match ak verifikasyon WIN / LOST otomatik.',
};

export default function RootLayout({ children }) {
  return (
    <html lang="ht">
      <body style={{
        margin: 0,
        padding: 0,
        backgroundColor: '#090D16',
        color: '#F8FAFC',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        minHeight: '100vh'
      }}>
        {children}
      </body>
    </html>
  );
}
