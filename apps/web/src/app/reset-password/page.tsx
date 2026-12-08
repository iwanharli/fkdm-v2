import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth-layout";
import { ResetPasswordForm } from "./reset-password-form";

export const metadata: Metadata = { title: "Buat kata sandi baru | FKDM Jakarta" };

export default function ResetPasswordPage() {
  return (
    <AuthLayout
      eyebrow="Pemulihan akun"
      heading={
        <>
          Satu langkah lagi,{" "}
          <span className="font-serif font-normal text-ondel italic dark:text-emas">
            siap bertugas.
          </span>
        </>
      }
      points={[
        "Gunakan minimal 8 karakter, lebih panjang lebih aman",
        "Campur huruf besar, angka, dan simbol",
        "Semua perangkat lain akan dikeluarkan",
      ]}
    >
      <ResetPasswordForm />
    </AuthLayout>
  );
}
