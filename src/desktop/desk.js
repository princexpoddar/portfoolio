import { createContext, useContext } from "react";

// What a window's content can do to the desktop around it.
export const DeskContext = createContext(null);
export const useDesk = () => useContext(DeskContext);
