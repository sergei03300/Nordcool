import { SITE_NAME } from "@/lib/site";
import "../globals.css";

export const metadata = { title: `${SITE_NAME} — вход в админку`, robots: { index: false, follow: false } };

export default function AdminLoginLayout({ children }: LayoutProps<"/admin-login">) {
  return (
    <html lang="ru" className="h-full antialiased">
      <body className="flex min-h-full items-center justify-center bg-zinc-50 font-sans text-zinc-900">{children}</body>
    </html>
  );
}
