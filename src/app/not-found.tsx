import Link from "next/link";
import { Icon } from "@/components/Icon";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center px-6 text-center">
      <Icon name="ball" className="mb-5 h-12 w-12 text-zinc-300 dark:text-zinc-600" />
      <h1 className="text-2xl font-bold">ไม่พบหน้านี้</h1>
      <p className="mt-2 text-zinc-600 dark:text-zinc-400">
        ลิงก์อาจพิมพ์ผิด หรือทีมนี้ไม่ได้อยู่ในพรีเมียร์ลีกหรือลาลีกาฤดูกาลนี้
      </p>
      <Link href="/" className="mt-6 inline-flex items-center gap-1.5 rounded-full bg-pitch px-5 py-2.5 font-semibold text-white hover:brightness-110">
        <Icon name="arrowLeft" />
        กลับหน้าข่าว
      </Link>
    </main>
  );
}
