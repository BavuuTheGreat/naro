import { Footer } from "@/components/common/Footer";
import { Closing } from "@/components/landing/Closing";
import { Hero } from "@/components/landing/Hero";
import { Nav } from "@/components/landing/Nav";
import { Products } from "@/components/landing/Products";
import { Trust } from "@/components/landing/Trust";

export default function Home() {
  return (
    <>
      <Nav />
      <main>
        <Hero />
        <Products />
        <Trust />
        <Closing />
      </main>
      <Footer />
    </>
  );
}
