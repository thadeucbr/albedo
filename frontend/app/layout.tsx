import "./globals.css";

export const metadata = {
  title: "Nazarick",
  description: "Nazarick terminal"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="min-h-screen bg-black text-white">
        {children}
      </body>
    </html>
  );
}
