import Header from "@/components/Header";
import Hero from "@/components/Hero";
import WhatNeeds from "@/components/WhatNeeds";
import Services from "@/components/Services";
import Gallery from "@/components/Gallery";
import About from "@/components/About";
import Reviews from "@/components/Reviews";
import Faq from "@/components/Faq";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import MobileCTA from "@/components/MobileCTA";
import Diagonal from "@/components/Diagonal";
import { bookingEnabled } from "@/config/booking";

export default function Home() {
  return (
    <>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <Header />
      <main id="contenido">
        <Hero />
        <Diagonal from="navy-950" to="navy-900" />
        <WhatNeeds />
        <Diagonal from="navy-900" to="navy-950" flip />
        <Services />
        <Diagonal from="navy-950" to="navy-900" />
        <Gallery />
        <Diagonal from="navy-900" to="navy-950" flip />
        <About />
        <Reviews />
        {bookingEnabled && (
          <>
            <Diagonal from="navy-950" to="navy-900" />
            <Faq />
            <Diagonal from="navy-900" to="navy-950" flip />
          </>
        )}
        <Contact />
      </main>
      <Footer />
      <MobileCTA />
    </>
  );
}
