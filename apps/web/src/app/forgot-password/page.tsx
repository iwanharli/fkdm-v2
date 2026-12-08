import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth-layout";
import { ForgotPasswordForm } from "./forgot-password-form";

export const metadata: Metadata = { title: "Lupa kata sandi | FKDM Jakarta" };

export default function ForgotPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Pemulihan akun"
      heading={
        <>
          Lupa kata sandi?{" "}
          <span className="font-serif font-normal text-ondel italic dark:text-emas">Tenang.</span>
        </>
      }
      points={[
        "Masukkan ID Anggota atau email akun Anda",
        "Kami kirim tautan ke email yang terdaftar",
        "Tautan berlaku 60 menit dan sekali pakai",
      ]}
    >
      <ForgotPasswordForm />
    </AuthLayout>
  );
}
