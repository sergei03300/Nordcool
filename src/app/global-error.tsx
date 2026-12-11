"use client";

// Last resort when a root layout itself fails. Must render its own <html> and <body>.
export default function GlobalError({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="pl">
      <body style={{ fontFamily: "system-ui, sans-serif", textAlign: "center", padding: "80px 16px", color: "#18181b" }}>
        <h1 style={{ fontSize: 24 }}>Coś poszło nie tak · Что-то пошло не так</h1>
        <p style={{ color: "#52525b" }}>Spróbuj ponownie za chwilę · Попробуйте ещё раз через минуту</p>
        <button type="button" onClick={() => retry()} style={{ marginTop: 24, padding: "8px 16px", background: "#0b5cab", color: "#fff", border: 0, borderRadius: 6 }}>
          Spróbuj ponownie · Повторить
        </button>
      </body>
    </html>
  );
}
