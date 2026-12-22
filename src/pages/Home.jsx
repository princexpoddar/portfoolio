import { useEffect } from "react";
import { Nav } from "../components/Nav";
import { Hero } from "../components/Hero";
import { Work } from "../components/Work";
import { Experience } from "../components/Experience";
import { About } from "../components/About";
import { Contact } from "../components/Contact";
import { person } from "../data/portfolioData";
import { useActiveSection } from "../hooks/useActiveSection";

const SECTIONS = ["work", "experience", "about", "contact"];

export default function Home() {
  const active = useActiveSection(SECTIONS);

  useEffect(() => {
    document.title = `${person.name}, ${person.role.toLowerCase()}`;
    // Arriving from another page with a section in the address, like /#work
    const id = window.location.hash.slice(1);
    if (!id) return;
    const el = document.getElementById(id);
    if (el) requestAnimationFrame(() => el.scrollIntoView({ behavior: "instant" }));
  }, []);

  return (
    <>
      <Nav active={active} />
      <main id="main">
        <Hero />
        <Work />
        <Experience />
        <About />
      </main>
      <Contact />
    </>
  );
}
