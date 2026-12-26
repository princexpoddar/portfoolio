import { projects } from "../data/portfolioData";

// Every icon on the desktop. `path` is the window's own address.
export const DESKTOP = "/desktop";
export const APPS = [
  { id: "about", path: "/desktop/about", label: "About me", size: [600, 580] },
  { id: "projects", path: "/desktop/projects", label: "Projects", size: [900, 660] },
  { id: "experience", path: "/desktop/experience", label: "Experience", size: [760, 480] },
  { id: "awards", path: "/desktop/awards", label: "Recognition", size: [560, 520] },
  { id: "toolkit", path: "/desktop/toolkit", label: "Toolkit", size: [640, 480] },
  { id: "resume", path: "/desktop/resume", label: "Résumé", size: [740, 700] },
  { id: "contact", path: "/desktop/contact", label: "Contact", size: [520, 400] },
];

export const appById = (id) => APPS.find((a) => a.id === id);
export const projectById = (id) => projects.find((p) => p.id === id) ?? null;
export const projectPath = (id) => (id ? `/desktop/work/${id}` : "/desktop/projects");

// Which window an address belongs to, and which project it points at inside Projects.
export function locate(pathname) {
  const path = pathname.replace(/\/+$/, "");
  const project = projectById(path.match(/^\/desktop\/work\/([^/]+)$/)?.[1]);
  return { app: project ? appById("projects") : APPS.find((a) => a.path === path), project: project?.id ?? null };
}

// What to look for in a project's stack when a skill's own name isn't listed there.
const ALIASES = {
  "C++": /C\+\+/,
  Python: /\b(Python|PyTorch|FastAPI)\b/,
  SQL: /PostgreSQL/,
  Transformers: /ViT/,
  "Go and Gin": /\bGin\b/,
};

export function projectsUsing(skill) {
  const pattern = ALIASES[skill] ?? new RegExp(`\\b${skill.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`);
  return projects.filter((p) => p.stack.some((s) => pattern.test(s)));
}
