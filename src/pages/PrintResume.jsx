import { useEffect } from "react";
import { ResumeSheet } from "../desktop/ResumeSheet";
import { person } from "../data/portfolioData";

// A bare page holding only the résumé, so printing or saving as PDF is clean.
export default function PrintResume() {
  useEffect(() => {
    document.title = `${person.name}, résumé`;
    document.fonts.ready.then(() => window.print());
  }, []);
  return (
    <main id="main" className="@container mx-auto min-h-dvh max-w-[760px] bg-white px-10 py-10 print:p-0">
      <ResumeSheet />
    </main>
  );
}
