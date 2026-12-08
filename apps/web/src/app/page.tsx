import { About } from "@/components/landing/about";
import { CallToAction } from "@/components/landing/call-to-action";
import { Categories } from "@/components/landing/categories";
import { Coverage } from "@/components/landing/coverage";
import { Flow } from "@/components/landing/flow";
import { Hero } from "@/components/landing/hero";
import { HowTo } from "@/components/landing/how-to";
import { ScrollToTop } from "@/components/landing/scroll-to-top";
import { ScrollOnArrive, SectionLink } from "@/components/landing/section-link";
import { SiteFooter } from "@/components/landing/site-footer";
import { SiteHeader } from "@/components/landing/site-header";
import { Vision } from "@/components/landing/vision";

export default function Home() {
  return (
    <div className="theme-scope">
      <SectionLink
        id="tentang"
        className="sr-only z-[60] rounded-full bg-emas px-4 py-2 font-bold text-malam focus:not-sr-only focus:fixed focus:top-4 focus:left-4"
      >
        Lewati ke konten
      </SectionLink>
      <SiteHeader />
      <main>
        <Hero />
        <About />
        <Flow />
        <HowTo />
        <Categories />
        <Coverage />
        <Vision />
        <CallToAction />
      </main>
      <SiteFooter />
      <ScrollToTop />
      <ScrollOnArrive />
    </div>
  );
}
