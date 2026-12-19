import { existsSync } from "fs";
import path from "path";
import { Navbar } from "@/components/Navbar";
import { Hero } from "@/components/Hero";
import { RoleHierarchy } from "@/components/RoleHierarchy";
import { ProductionWorkflow } from "@/components/ProductionWorkflow";
import { FeatureGrid } from "@/components/FeatureGrid";
import { FinalCta } from "@/components/FinalCta";
import { Footer } from "@/components/Footer";

export default function HomePage() {
  const hasCustomModel = existsSync(
    path.join(process.cwd(), "public", "models", "factory.glb")
  );

  return (
    <div className="relative min-h-screen">
      <Navbar />
      <main>
        <Hero hasCustomModel={hasCustomModel} />
        <RoleHierarchy />
        <ProductionWorkflow />
        <FeatureGrid />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
