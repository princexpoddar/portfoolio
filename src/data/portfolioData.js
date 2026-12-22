// All site content lives here. Edit this file to update the portfolio;
// no component needs to change.

export const person = {
  name: "Prabal Poddar",
  role: "Software engineer and designer",
  intro:
    "Software engineer and designer. I build machine learning systems for satellite imagery and live video, and the backends that keep them fast.",
  availability: "Open to engineering and research roles",
  location: "Gwalior, India",
  timezone: "UTC+5:30",
  email: "prabalpoddar73@gmail.com",
  github: "https://github.com/princexpoddar",
  linkedin: "https://linkedin.com/in/prabal-poddar",
  // Set to a real URL (for example "/resume.pdf" in /public) to show a Résumé link.
  resumeUrl: null,
  education: {
    school: "ABV-IIITM Gwalior",
    programme: "Integrated B.Tech and M.Tech in Information Technology",
    years: "2024 to now",
    grade: "CGPA 9.57 / 10",
  },
  about: [
    "I study information technology at ABV-IIITM Gwalior, in the five-year integrated B.Tech and M.Tech programme. My work sits where machine learning meets systems: representation learning for satellite imagery, computer vision that runs in real time, and services that stay fast under load.",
    "I care how a system is designed as much as how it performs, for the people who use it and for the engineers who keep it running. This site is part of that. I designed and built it myself.",
  ],
};

export const projects = [
  {
    id: "saber",
    title: "SABER",
    subtitle: "Sensor-agnostic retrieval for satellite images",
    year: "2026",
    field: "Machine learning, computer vision",
    role: "Lead ML researcher and architect",
    repo: "https://github.com/princexpoddar/SABER",
    summary:
      "Finds the same ground across SAR, multispectral and panchromatic images. A DOFA vision transformer with LoRA adapters maps every sensor into one embedding space, with a flow matching bridge between them.",
    figures: [
      { value: "91.4%", label: "mAP@5 across sensors" },
      { value: "28.5 ms", label: "per retrieval query, end to end" },
      { value: "919 MB", label: "peak GPU memory" },
    ],
    stack: ["PyTorch", "DOFA ViT", "LoRA", "FAISS", "VICReg", "Conditional flow matching", "CUDA"],
    story: {
      problem:
        "Satellites see the same ground through very different sensors. SAR, multispectral and panchromatic images of one field look nothing alike, so a search built for one sensor fails on the others.",
      approach:
        "A wavelength-conditioned DOFA vision transformer with parameter-efficient LoRA adapters and projection heads. A conditional flow matching bridge in latent space carries images between sensors, trained with VICReg, soft Jaccard and listwise ranking losses.",
      architecture:
        "A multi-head embedding pipeline feeds a FAISS index. Normalising the latent space aligns the sensors without retraining the foundation model.",
      results:
        "91.37 to 91.49% mAP@5 for retrieval across sensors, 28.48 ms per query end to end, and 918.7 MB of peak GPU memory.",
    },
  },
  {
    id: "niyantran",
    title: "Niyantran",
    subtitle: "Real-time digital wellbeing platform",
    year: "2026",
    field: "Distributed systems, computer vision",
    role: "Lead systems and backend engineer",
    repo: "https://github.com/princexpoddar/Niyantran",
    summary:
      "A Go and Gin gateway passes camera frames to PyTorch workers through Redis queues, so the heavy vision work runs on the server and the phone stays responsive.",
    figures: [
      { value: "< 25 ms", label: "round trip for live telemetry" },
      { value: "< 15 ms", label: "routing in the Go gateway" },
    ],
    stack: ["Go", "Gin", "PyTorch", "React Native", "PostgreSQL", "Redis", "JWT", "Docker"],
    story: {
      problem:
        "Apps that watch focus and wellbeing in real time drain phone batteries and stall on slow backends.",
      approach:
        "Frame sampling is split from inference. Telemetry goes through a fast Go and Gin gateway, and PyTorch workers pick up the heavy vision jobs from Redis queues.",
      architecture:
        "A Go (Gin) REST gateway with JWT auth, PostgreSQL for storage, Redis for caching and job queues, and a PyTorch vision pipeline. Each part runs in its own Docker container and scales on its own.",
      results:
        "Live telemetry at under 25 ms round trip with many clients connected, and no heavy vision work left on the phone.",
    },
  },
  {
    id: "atmosedgeai",
    title: "AtmosEdgeAI",
    subtitle: "Ward-level air quality forecasting",
    year: "2026",
    field: "Spatial AI, forecasting",
    role: "Lead full-stack and ML engineer",
    repo: "https://github.com/princexpoddar/AtmosEdgeAI",
    summary:
      "XGBoost trained on 1.4M sensor records forecasts air quality 72 hours ahead at R² 0.91, with PostGIS layers, SHAP explanations and health advice in several languages.",
    figures: [
      { value: "0.91", label: "R² over a 72 hour horizon" },
      { value: "1.4M", label: "sensor records in training" },
    ],
    stack: ["FastAPI", "Python", "XGBoost", "PostGIS", "PostgreSQL", "SHAP", "Gemini API", "Docker"],
    story: {
      problem:
        "Air pollution warnings usually describe yesterday, for a whole city. They say little about a single ward, why the air is bad, or what tomorrow looks like.",
      approach:
        "CPCB ground sensors, Open-Meteo weather and NASA FIRMS fire detections are merged into PostGIS layers over space and time, then fed to a tuned gradient boosting model.",
      architecture:
        "Async FastAPI services ingest the live feeds. PostGIS answers spatial queries, XGBoost forecasts with SHAP attributions, and Gemini writes health advice in several languages.",
      results:
        "R² of 0.91 across a 72 hour forecast horizon, with risk scores and advice for each ward.",
    },
  },
  {
    id: "smart-safety-helmet",
    title: "Smart Safety Helmet",
    subtitle: "Two-wheeler safety system",
    year: "2025",
    field: "Embedded systems",
    role: "Embedded hardware and systems lead",
    repo: "https://github.com/princexpoddar/Smart-Safety-Helmet",
    summary:
      "The bike starts only when the helmet is on and the rider is sober. After a crash it sends a GPS location by SMS. Helmet and bike talk over RF 433 MHz.",
    figures: [
      { value: "< 8 s", label: "from crash to emergency SMS" },
      { value: "0", label: "false starts in prototype trials" },
    ],
    stack: ["Arduino", "C and C++", "NEO-6M GPS", "SIM900A GSM", "MQ-3 sensor", "RF 433 MHz"],
    story: {
      problem:
        "Two-wheeler deaths stay high because of unstrapped helmets, drunk riding and slow help after a crash.",
      approach:
        "Two microcontrollers work together. The helmet unit checks that it is worn and that the rider's breath is clear of alcohol, then unlocks the ignition on the bike unit, which also sends an SOS after a crash.",
      architecture:
        "Two Arduinos linked over RF 433 MHz. An MQ-3 alcohol sensor, hall effect switches and an accelerometer drive a relay that cuts the ignition, or a SIM900A that sends an SMS with NEO-6M GPS coordinates.",
      results:
        "No false ignitions and an emergency SMS within 8 seconds during prototype trials.",
    },
  },
];

export const experience = [
  {
    dates: "2026 to now",
    role: "Open source contributor",
    org: "CNCF HAMi and Apicurio Registry",
    text:
      "Fixed GPU and NPU allocation in HAMi's Kubernetes scheduler and validated Ascend 910C support. Improved Prometheus metrics, and added REST v3 filtering and pagination to Apicurio Registry.",
    stack: "Go, Kubernetes, Prometheus, REST",
  },
  {
    dates: "Jan to Jul 2025",
    role: "Software development intern",
    org: "Nani's Bilona Ghee",
    text:
      "Built a WhatsApp ordering system with Razorpay payments and webhooks, plus onboarding and JWT auth. Manual order handling dropped by 25% and responses got 15% faster.",
    stack: "Node.js, Express, MongoDB, WhatsApp Business API",
  },
];

export const recognition = [
  { title: "Software lead, Hacksagon 2026", detail: "IEEE Student Branch, a national hackathon with 900+ participants" },
  { title: "National finalist, Bharatiya Antariksh Hackathon 2026", detail: "ISRO, satellite imagery and remote sensing" },
  { title: "First place overall, Devkriti 2025", detail: "AASF, ticket booking with real-time seat locks" },
  { title: "National finalist, HACKWISE 2025", detail: "IIM Indore" },
  { title: "Winner, RoboMaze at Infotsav", detail: "An ESP32 robot that solves a maze on its own" },
];

export const toolkit = [
  { group: "Languages", items: ["C++", "Python", "Go", "Java", "JavaScript", "SQL"] },
  { group: "ML and vision", items: ["PyTorch", "Transformers", "LoRA", "FAISS", "XGBoost"] },
  { group: "Backend", items: ["FastAPI", "Go and Gin", "Node.js", "Docker", "Kubernetes"] },
  { group: "Data and interface", items: ["PostgreSQL", "PostGIS", "Redis", "MongoDB", "React", "three.js"] },
];
