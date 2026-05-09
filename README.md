# CityLens 🌍

**Generative relocation briefs — A tailored interface for every globetrotter.**

Built at the AI Tinkerers × Google DeepMind × CopilotKit Global Generative UI Hackathon, May 9 2026.

---

## What It Does

CityLens generates a completely different interactive dashboard for every person planning a relocation. Not a chatbot. Not a form. The AI agent decides what interface you need based on who you are, where you're from, and how long you're staying.

A student moving from Seoul to London gets different cards than a family relocating from London to Toronto. Different categories, different scoring baselines, different visual atmosphere. Same app. Different interfaces for generative UI.

---

## Why It's Generative UI (Not A Chatbot)

Most "AI apps" return text. CityLens returns structure. The agent calls `generateRelocationBrief` with typed parameters that define which card categories exist, what scores mean relative to the user's origin city, and what follow-up questions to surface. The interface is the output.

---

## The Stack

| Layer | Technology |
|---|---|
| Agentic frontend | CopilotKit (`useCopilotAction`, `useCopilotReadable`, `useCopilotChat`) |
| Agent-UI protocol | AG-UI (via CopilotKit) |
| UI spec | Modeled on Google A2UI catalog patterns |
| AI reasoning | Google Gemini (`GoogleGenerativeAIAdapter`) |
| Frontend | Next.js 16, React, Tailwind CSS |
| Animations | Framer Motion |
| Data layer (next step) | MCP via Manufact |

---

## Generative UI Features

- **Structural differentiation** — card categories change per persona, not just content
- **Origin city baseline** — scores calibrated to where you're FROM, not absolute city quality
- **Feedback loop** — follow-up questions auto-send to agent and regenerate cards
- **Visual atmosphere** — full page gradient shifts per persona using city-name hash algorithm
- **Glass card interactions** — expand on click, Framer Motion animations
- **Auto-trigger** — click a persona preset and the agent generates instantly via `useCopilotChat.appendMessage`

---

## Personas

- 🎓 Student
- 💼 Expat Professional
- 👨‍👩‍👧 Relocating Family
- 🌍 Remote Worker
- 🌿 Retiree

---

## Running Locally

```bash
npm install
# Add GOOGLE_GENERATIVE_AI_API_KEY to .env.local
npm run dev
```

Open `http://localhost:3000`

---

## What's Next

- Connect real neighborhood data via MCP servers (school ratings, transit APIs, crime stats)
- A2UI full implementation for cross-platform component portability
- Comparison mode — same persona, two neighborhoods side by side
- LangChain multi-step reasoning chain for deeper persona detection

---

## Built With

- [CopilotKit](https://copilotkit.ai) — agentic frontend SDK
- [Google Gemini](https://ai.google.dev) — reasoning model
- [AG-UI Protocol](https://ag-ui.com) — agent-UI connection layer
- [Manufact](https://manufact.dev) — MCP infrastructure (next step)
- [Framer Motion](https://framer.com/motion) — animations
- [Next.js](https://nextjs.org) — framework
