import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth-layout";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Masuk | FKDM Jakarta" };

export default function LoginPage() {
  return (
    <AuthLayout
      eyebrow="Portal Pelapor & Petugas"
      heading={
        <>
          Selamat datang kembali,{" "}
          <span className="font-serif font-normal text-ondel italic dark:text-emas">
            penjaga Jakarta.
          </span>
        </>
      }
      points={[
        "Kirim laporan lengkap dengan lokasi dan foto",
        "Pantau tindak lanjut setiap laporan",
        "Satu akun untuk pelapor dan petugas",
      ]}
    >
      <LoginForm />
    </AuthLayout>
  );
}
