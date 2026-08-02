import "./landing.css";
import { Nav } from "@/components/landing/Nav";
import { Hero } from "@/components/landing/Hero";
import { Outcomes } from "@/components/landing/Outcomes";
import { ProblemSection } from "@/components/landing/ProblemSection";
import { AttackSection } from "@/components/landing/AttackSection";
import { HowItWorks } from "@/components/landing/HowItWorks";
import { ProofStrip } from "@/components/landing/ProofStrip";
import { FinalCta } from "@/components/landing/FinalCta";
import { Footer } from "@/components/landing/Footer";
import { VeilBends } from "@/components/landing/VeilBends";

export default function LandingPage() {
  return (
    <div className="landing-shell min-h-screen">
      <Nav />
      <main>
        <Hero />
        <Outcomes />
        <ProblemSection />
        <AttackSection />
        <HowItWorks />
        <ProofStrip />
      </main>
      {/* One continuous night block closes the page — the veil returns with
          the aurora behind both the final CTA and the footer. */}
      <div className="veil relative">
        <VeilBends />
        <FinalCta />
        <Footer />
      </div>
    </div>
  );
}
