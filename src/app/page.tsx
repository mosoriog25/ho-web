import Header from "@/components/Header";
import Hero from "@/components/Hero";
import WhatNeeds from "@/components/WhatNeeds";
import Services from "@/components/Services";
import HowItWorks from "@/components/HowItWorks";
import TechReview from "@/components/home/TechReview";
import Work from "@/components/Work";
import About from "@/components/About";
import Faq from "@/components/Faq";
import Contact from "@/components/Contact";
import Footer from "@/components/Footer";
import MobileCTA from "@/components/MobileCTA";
import { HomeMotion } from "@/components/home/motion";

export default function Home() {
  return (
    <div className="ho-site">
      <noscript>
        <style>{"[data-reveal],[data-line]{opacity:1!important;transform:none!important;clip-path:none!important}"}</style>
      </noscript>
      <a href="#contenido" className="skip-link">Saltar al contenido</a>
      <HomeMotion>
        <Header />
        <main id="contenido">
          <Hero />
          <WhatNeeds />
          <Services />
          <HowItWorks />
          <TechReview />
          <Work />
          <About />
          <Faq />
          <Contact />
        </main>
        <Footer />
        <MobileCTA />
      </HomeMotion>
    </div>
  );
}
