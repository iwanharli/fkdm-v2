import { ApiStatus } from "./api-status";

export default function Home() {
  return (
    <main className="mx-auto max-w-xl p-8">
      <h1 className="font-heading text-2xl font-semibold">FKDM v2</h1>
      <ApiStatus />
    </main>
  );
}
