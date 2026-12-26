# Prabal Poddar, portfolio

Live at https://prabal-poddar.vercel.app

Personal site of Prabal Poddar, software engineer and designer, built as a 3D room you can walk around. Things in the room open the pages: the armchair has a letter about me, the cork board has experience, the printer prints the résumé, and the computer on the desk is a working desktop with the projects on it.

- `/` is the room. `/about`, `/experience`, `/toolkit`, `/awards`, `/resume`, `/contact`, `/archery`, `/window` and `/clock` go straight to a thing in it.
- `/desktop` is the computer. Every window has its own address, such as `/desktop/projects`. On phones it becomes a home screen with full-screen pages.
- `/simple` is the same content as a plain scrolling page.
- `/resume/print` is a printable résumé built from the site's own data.

## The room

You see it through your own eyes. Drag to look, walk with W A S D or click the floor, and press E to use what's in front of you. The Contents button (or M) opens a notebook with every page and a floor plan. The cube button shows the whole room from above.

- Using the computer flies the camera into the screen, and the desktop takes over from there. "Leave the desk", Esc or the browser's Back gets you up again. The room stops drawing while the desktop is open.
- The target by the wall is an archery game: five arrows, hold to draw, let go to shoot. A weak pull drops short, and holding too long gets shaky.
- The alarm clock runs on Gwalior time, and so do the sun, the sky and the light in the room. The slider at the window or the clock moves them.
- The record player, the lamps, the fire and the cat are there to be played with.

Bounced light is baked in the browser with three's `LightProbeGrid` whenever the light changes. `src/room/effects.js` adds the shade in corners, the reflection in the floor, shadows that soften with distance, light through the curtains and leaves, and noise in every surface. If a computer can't keep up, the room is drawn at a lower resolution first, then without the shade and reflection. Every sound is made with Web Audio, so there are no audio files. Sound starts after the first click, and the button at the top mutes it.

Furniture models and surface textures are CC0, listed in [public/room/CREDITS.md](public/room/CREDITS.md). The rest is modelled in code. The live site loads those files from jsDelivr's copy of this repo, with its own copy as the backup. After changing anything in `public/room`, push it and update the commit in `MIRROR` in `src/room/assets.js`.

## The desktop

Windows drag, resize and snap to the screen edges; the Arrange button does the same without dragging. Ctrl K searches, F6 moves between windows. The wallpaper is a small 3D studio lit by the same clock.

There is a paper ball and a bin to throw it in. Open windows are solid, so it bounces off them, and a basket off a window counts double.

## Stack

- React 19 and React Router 7, built with Vite 7
- Tailwind CSS 4, with design tokens in `src/index.css`
- three.js for the room and the studio, loaded lazily in its own chunk
- Geist for text, Newsreader for headlines, Caveat for handwriting (Google Fonts)

## Editing content

The intro, projects, experience, recognition and toolkit come from `src/data/portfolioData.js`. The project demos have their own text in `src/desktop/demos.jsx`.

- To use your own résumé file, put the PDF in `public/` and set `person.resumeUrl` to its path, for example `"/resume.pdf"`.
- Each project's `figures` are the numbers shown on the home page and its case study. The first one is drawn in the accent colour.

## Design system

| Role | Value |
| --- | --- |
| Paper, the page | `#f2f3ef` |
| Sheet, raised cards | `#fbfbf9` |
| Ink, primary text | `#14181c` |
| Secondary and muted text | `#4a525a`, `#626a72` |
| Orange, the accent | `#e5481c` (as text: `#b93a12`) |
| Night, the contact band | `#101315` |

Rich colour stays in the studio and the icons. In the interface, orange is the only accent.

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
├── desktop/
│   ├── Desktop.jsx          # Icons, windows, addresses, shortcuts
│   ├── Window.jsx           # Drag, resize, snap, minimise
│   ├── windows.js           # Window state
│   ├── Sky.jsx, daylight.js # Time of day: sky, light, slider
│   ├── PaperToss.jsx        # The paper ball and the bin
│   ├── apps.js              # The list of icons and their addresses
│   ├── Icons.jsx            # Hand-drawn SVG icons
│   ├── AppContent.jsx       # What each window shows
│   ├── demos.jsx            # Project demos
│   ├── Dock.jsx, Search.jsx, Phone.jsx, ResumeSheet.jsx
├── Site.jsx                 # The room, the desktop, and the hand-over between them
├── room/
│   ├── Room.jsx             # The page: buttons, tags, score, addresses
│   ├── Notebook.jsx         # Contents and the floor plan
│   ├── papers.jsx           # Letter, cards, certificate, printout, postcard
│   ├── places.js            # What each thing is called and its address
│   ├── world.js             # Camera, walking, clicks and keys, the frame loop
│   ├── house.js             # The room, its objects and how each one moves
│   ├── bounce.js, surface.js # Bounced light, materials, colour
│   ├── outside.js           # Hills, fort, trees, sky, birds and fireflies
│   ├── assets.js            # Loads the models and textures in public/room
│   ├── cat.js, character.js, paths.js, archery.js, sound.js
├── components/              # Studio, and the sections of the simple view
│   ├── Nav.jsx              # Sticky navigation, active section, phone menu
│   ├── Hero.jsx             # Intro and the studio
│   ├── Studio.jsx           # Camera, shadows and pointer input for the studio
│   ├── Work.jsx             # Lead project, project rows, figures
│   ├── Experience.jsx       # Experience and recognition
│   ├── About.jsx            # Bio, education, toolkit
│   └── Contact.jsx          # Contact band and footer
├── lib/studio.js            # The room, its objects and lights
├── lib/terrain.js           # Generated ground for the SABER demo
├── hooks/useActiveSection.js
├── pages/                   # Simple view (Home, CaseStudy), PrintResume
├── data/portfolioData.js    # All content
├── App.jsx                  # Routes and redirects from the old pages
└── index.css                # Tokens, base styles, accent line, entrance
```

`scripts/reflections.html` makes the picture that metal and glass in the room reflect. It only needs running again if that light changes.

## Deployment

The site is a single-page app, so every path has to serve `index.html`. `vercel.json` and `public/_redirects` already do that for Vercel and Netlify. Cloudflare Pages does it on its own.

- Build command: `npm run build`
- Output directory: `dist`

## License

MIT © [Prabal Poddar](https://github.com/princexpoddar)
