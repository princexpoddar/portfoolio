# Portfolio

Personal portfolio website built with React, Vite, Tailwind CSS, and React Router.

## Getting Started

### Prerequisites

- Node.js (v18 or higher recommended)
- npm

### Installation

```bash
npm install
```

### Development

Start the local development server:

```bash
npm run dev
```

### Production Build

Build for production:

```bash
npm run build
```

Preview the production build locally:

```bash
npm run preview
```

### Linting

```bash
npm run lint
```

## Project Structure

```
├── public/              # Static assets
├── src/
│   ├── components/      # Reusable UI components (Navbar, etc.)
│   ├── pages/           # Route views (Home, About, Contact, Projects)
│   ├── App.jsx          # App root component with routing
│   ├── main.jsx         # Entry point
│   ├── index.css        # Global Tailwind CSS imports
│   └── index.js         # Page exports barrel
├── index.html           # HTML template
├── vite.config.js       # Vite configuration
├── tailwind.config.js   # Tailwind CSS configuration
└── package.json         # Project dependencies and scripts
```