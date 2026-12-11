import type { Metadata } from "next";
import RecordedClassesView from "@/components/RecordedClassesView";

export const metadata: Metadata = {
  title: { absolute: "রেকর্ড ক্লাস — Recorded Classes | Team IT Center" },
  description:
    "Microstock Contributor Training-এর রেকর্ড ক্লাস — অনুমোদিত ছাত্র ছাত্রীরা লগইন করে ক্লাসের টাইটেলে ক্লিক করলে ইউটিউবে ভিডিওটি খুলবে।",
  robots: { index: false, follow: false },
};

export default function RecordedClassesPage() {
  return (
    <section className="bg-bg">
      <RecordedClassesView />
    </section>
  );
}
