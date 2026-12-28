import CompareTray from "@/components/CompareTray";
import RequestBasket from "@/components/RequestBasket";
import { prisma } from "@/lib/prisma";
import { getPublishedCakes } from "@/lib/public-cakes";
import { getSiteSettings } from "@/lib/site-settings";
import Header from "@/components/Header";
import Footer from "@/components/Footer";

export default async function SiteLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [cakes, occasions, sizes, flavors] = await Promise.all([
    // error.tsx cannot catch errors thrown by the layout beside it, so a failed
    // read here must never take down pages that don't need the catalogue.
    getPublishedCakes().catch((error) => {
      console.error("Could not load cakes for the request form:", error);
      return [];
    }),
    prisma.occasion.findMany({where:{active:true},select:{id:true,name:true},orderBy:{name:"asc"}}).catch(()=>[]),
    prisma.cakeSize.findMany({where:{active:true},select:{name:true},orderBy:{name:"asc"}}).catch(()=>[]),
    prisma.cakeFlavor.findMany({where:{active:true},select:{name:true},orderBy:{name:"asc"}}).catch(()=>[]),
    // Not used here: the footer reads the same per-request result. Starting it
    // now avoids a second wait after the queries above. It never throws.
    getSiteSettings(),
  ]);
  return (
    <div className="flex min-h-dvh w-full flex-col">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[60] focus:rounded-full focus:bg-tarto-ink focus:px-5 focus:py-3 focus:text-sm focus:font-bold focus:text-white"
      >
        Skip to content
      </a>
      <Header />
      <main id="main" tabIndex={-1} className="w-full flex-1 outline-none">
        {children}
      </main>
      <Footer />
      <CompareTray />
      <RequestBasket cakes={cakes.map(c=>({name:c.name}))} occasions={occasions} sizes={sizes.map(s=>s.name)} flavors={flavors.map(f=>f.name)} />
    </div>
  );
}
