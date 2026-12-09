import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth-layout";
import { VerifyEmail } from "./verify-email";

export const metadata: Metadata = { title: "Konfirmasi email | FKDM Jakarta" };

export default function VerifyEmailPage() {
  return (
    <AuthLayout
      eyebrow="Keamanan akun"
      heading={
        <>
          Email baru,{" "}
          <span className="font-serif font-normal text-ondel italic dark:text-emas">
            tetap terhubung.
          </span>
        </>
      }
      points={[
        "Email dipakai untuk masuk dan memulihkan kata sandi",
        "Email lama mendapat pemberitahuan setelah diganti",
        "Tautan konfirmasi hanya bisa dipakai sekali",
      ]}
    >
      <VerifyEmail />
    </AuthLayout>
  );
}
