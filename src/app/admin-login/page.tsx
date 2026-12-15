import { SITE_NAME } from "@/lib/site";
import { connection } from "next/server";
import { Suspense } from "react";
import { twoFactorEnabled } from "@/lib/admin-auth";
import { LoginForm } from "./login-form";

export default function AdminLoginPage() {
  return (
    <main className="w-full max-w-sm rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
      <h1 className="mb-4 text-lg font-semibold">{SITE_NAME} · вход в админку</h1>
      <Suspense fallback={null}>
        <Form />
      </Suspense>
    </main>
  );
}

// Reads the server settings at request time (whether 2FA is on), not at build time.
async function Form() {
  await connection();
  return <LoginForm twoFactor={twoFactorEnabled()} />;
}
