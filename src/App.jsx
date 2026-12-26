import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes, useParams } from "react-router-dom";
import Site from "./Site";

// The scrolling version of the site, for anyone who prefers a plain page.
const Home = lazy(() => import("./pages/Home"));
const CaseStudy = lazy(() => import("./pages/CaseStudy"));
const PrintResume = lazy(() => import("./pages/PrintResume"));

// Addresses from when the desktop was the home page, and the room had its own.
const OldProject = () => <Navigate to={`/desktop/work/${useParams().id}`} replace />;
const OldRoom = () => <Navigate to={`/${useParams().spot ?? ""}`} replace />;

export default function App() {
  return (
    <BrowserRouter>
      <a
        href="#main"
        className="sr-only z-50 rounded-lg bg-ink px-4 py-2 text-sm font-medium text-paper focus:not-sr-only focus:fixed focus:left-4 focus:top-4"
      >
        Skip to content
      </a>
      <Suspense fallback={null}>
        <Routes>
          <Route path="/simple" element={<Home />} />
          <Route path="/simple/work/:id" element={<CaseStudy />} />
          <Route path="/resume/print" element={<PrintResume />} />
          <Route path="/projects" element={<Navigate to="/desktop/projects" replace />} />
          <Route path="/work/:id" element={<OldProject />} />
          <Route path="/room/:spot?" element={<OldRoom />} />
          <Route path="/stack" element={<Navigate to="/toolkit" replace />} />
          <Route path="*" element={<Site />} />
        </Routes>
      </Suspense>
    </BrowserRouter>
  );
}
