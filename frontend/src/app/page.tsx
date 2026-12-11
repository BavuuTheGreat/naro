import { Footer } from "@/components/common/Footer";
import { HomeBand } from "@/components/landing/HomeBand";
import { Closing } from "@/components/landing/Closing";
import { Company } from "@/components/landing/Company";
import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Platform } from "@/components/landing/Platform";
import { Products } from "@/components/landing/Products";
import { Trust } from "@/components/landing/Trust";

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Platform />
        <HomeBand />
        <Products />
        <Trust />
        <Company />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
