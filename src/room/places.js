import { APPS } from "../desktop/apps";

// Every place in the room: what it's called, what you do there, and its address.
export const SECTIONS = ["projects", "about", "experience", "toolkit", "awards", "resume", "contact"].map((id) => [id, APPS.find((a) => a.id === id).label]);
export const THINGS = [
  ["archery", "Archery"],
  ["window", "The window"],
  ["clock", "The clock"],
];
export const TITLES = Object.fromEntries([...SECTIONS, ...THINGS]);
export const ACTS = ["cat", "lamp", "record", "fire"];
export const HINTS = {
  projects: ["Projects", "Use the computer"],
  about: ["About me", "Read the letter"],
  toolkit: ["Toolkit", "Look through the books"],
  awards: ["Recognition", "See the trophies"],
  experience: ["Experience", "Read the board"],
  resume: ["Résumé", "Print it"],
  contact: ["Contact", "Pick up the phone"],
  window: ["Window", "Open it"],
  clock: ["Clock", "Check the time"],
  archery: ["Archery", "Pick up the bow"],
  record: ["Record player", "Play a record"],
  cat: ["Cat", "Say hello"],
  lamp: ["Lamps", "Switch them"],
  fire: ["Fireplace", "Light or put out"],
};
export const pathOf = (id) => (!id ? "/" : id === "projects" ? "/desktop/projects" : `/${id}`);
