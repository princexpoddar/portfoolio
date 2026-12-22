# Prabal Poddar, portfolio

Personal site of Prabal Poddar, software engineer and designer. One scrolling page (work, experience, recognition, about, contact) plus a case study page for each project at `/work/:id`.

The hero is a 3D block of terrain rendered in three.js. The same ground is coloured four ways, as four satellite sensors would see it: optical, SAR, multispectral and ViT patch tokens. An orange scan line sweeps between them. Hover moves the line and a horizontal drag turns the block. It is the idea behind SABER, cross-sensor retrieval, drawn as one object.

## Stack

- React 19 and React Router 7, built with Vite 7
- Tailwind CSS 4, with design tokens in `src/index.css`
- three.js for the hero, loaded lazily in its own chunk
- Geist for text, Newsreader for headlines (Google Fonts)

## Editing content

Everything on the site comes from `src/data/portfolioData.js`: the intro, projects and their case studies, experience, recognition and the toolkit. Components never need to change for a content edit.

- To show a Résumé link, put the PDF in `public/` and set `person.resumeUrl` to its path, for example `"/resume.pdf"`.
- Each project's `figures` are the numbers shown on the home page and its case study. The first one is drawn in the accent colour.

## Design system

| Role | Value |
| --- | --- |
| Paper, the page | `#f2f3ef` |
| Sheet, raised cards | `#fbfbf9` |
| Ink, primary text | `#14181c` |
| Secondary and muted text | `#4a525a`, `#626a72` |
| Orange, the scan line | `#e5481c` (as text: `#b93a12`) |
| Night, the contact band | `#101315` |

Rich colour appears only inside the terrain. Everywhere else the orange scan line is the one signature: it marks the current section in the navigation and runs under a link or project row on hover.

## Development

```bash
npm install
npm run dev      # http://localhost:5173
npm run lint
npm run build    # outputs dist/
npm run preview
```

## Structure

```
src/
├── components/
│   ├── Nav.jsx              # Sticky navigation, active section, phone menu
│   ├── Hero.jsx             # Intro and the terrain figure
│   ├── TerrainSpecimen.jsx  # three.js scene, sweep timeline, pointer input
│   ├── Work.jsx             # Lead project, project rows, figures
│   ├── Experience.jsx       # Experience and recognition
│   ├── About.jsx            # Bio, education, toolkit
│   └── Contact.jsx          # Contact band and footer
├── lib/terrain.js           # Height field, patch features, GLSL shaders
├── hooks/useActiveSection.js
├── pages/                   # Home.jsx, CaseStudy.jsx
├── data/portfolioData.js    # All content
├── App.jsx                  # Routes and redirects from the old pages
└── index.css                # Tokens, base styles, scan line, entrance
```

## Deployment

The site is a single-page app, so every path has to serve `index.html`. `vercel.json` and `public/_redirects` already do that for Vercel and Netlify. Cloudflare Pages does it on its own.

- Build command: `npm run build`
- Output directory: `dist`

## License

MIT © [Prabal Poddar](https://github.com/princexpoddar)
