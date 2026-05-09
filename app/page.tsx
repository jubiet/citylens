"use client";

import { useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useCopilotAction, useCopilotReadable, useCopilotChat } from "@copilotkit/react-core";
import { CopilotPopup } from "@copilotkit/react-ui";
import { TextMessage, Role } from "@copilotkit/runtime-client-gql";

interface ReloCard {
  id: string;
  category: string;
  title: string;
  insight: string;
  score: number;
  emoji: string;
  highlights: string[];
  originComparison: string;
  verdict: string;
  priority: "high" | "medium" | "low";
}

interface ReloBrief {
  personaSummary: string;
  originCity: string;
  destinationCity: string;
  neighborhood: string;
  stayDuration: string;
  lifeStage: string;
  overallFit: number;
  headline: string;
  topWarning: string;
  topWin: string;
  cards: ReloCard[];
  followUpQuestions: string[];
  disclaimer: string;
}

const PERSONA_THEMES: Record<string, { bg: string[]; accent: string; glow: string }> = {
  student: { bg: ["#C5CAE9", "#B3E5FC", "#E1BEE7", "#DCEDC8"], accent: "#5C6BC0", glow: "rgba(92,107,192,0.25)" },
  expat: { bg: ["#FFCCBC", "#FFE0B2", "#F8BBD0", "#FFF9C4"], accent: "#E8607A", glow: "rgba(232,96,122,0.25)" },
  family: { bg: ["#C8E6C9", "#DCEDC8", "#FFF9C4", "#B2DFDB"], accent: "#4CAF50", glow: "rgba(76,175,80,0.25)" },
  remote: { bg: ["#B3E5FC", "#B2EBF2", "#E1BEE7", "#BBDEFB"], accent: "#0097A7", glow: "rgba(0,151,167,0.25)" },
  retiree: { bg: ["#E1BEE7", "#F8BBD0", "#D1C4E9", "#FCE4EC"], accent: "#8E24AA", glow: "rgba(142,36,170,0.25)" },
  default: { bg: ["#F8BBD0", "#E1BEE7", "#B3E5FC", "#DCEDC8"], accent: "#E8607A", glow: "rgba(232,96,122,0.2)" },
};

const getTheme = (lifeStage: string) => {
  const s = lifeStage.toLowerCase();
  if (s.includes("student")) return PERSONA_THEMES.student;
  if (s.includes("expat") || s.includes("professional") || s.includes("engineer")) return PERSONA_THEMES.expat;
  if (s.includes("famil")) return PERSONA_THEMES.family;
  if (s.includes("remote")) return PERSONA_THEMES.remote;
  if (s.includes("retir")) return PERSONA_THEMES.retiree;
  return PERSONA_THEMES.default;
};

function cityHash(city: string): number[] {
  let h = 0;
  for (let i = 0; i < city.length; i++) {
    h = (h * 31 + city.charCodeAt(i)) & 0xffffffff;
  }
  const vals: number[] = [];
  for (let i = 0; i < 8; i++) {
    h = (h * 16807 + 1) & 0x7fffffff;
    vals.push((h % 100) / 100);
  }
  return vals;
}

const QUICK_STARTS = [
  { label: "Student", emoji: "🎓", theme: "student", prompt: "I'm a 22-year-old international student from Seoul moving to London for 1 year. I need affordable housing near a university, good public transit, and a social scene. Cost is my top priority." },
  { label: "Expat Pro", emoji: "💼", theme: "expat", prompt: "I'm a 31-year-old software engineer relocating from San Francisco to Berlin permanently. I'm single, no car, love food and culture, want a walkable neighborhood with a strong English-speaking expat community." },
  { label: "Family", emoji: "👨‍👩‍👧", theme: "family", prompt: "My family of 4 is permanently relocating from London to Toronto. Kids are 7 and 11. Top priorities: excellent schools, safety, parks, and a welcoming community." },
  { label: "Remote Worker", emoji: "🌍", theme: "remote", prompt: "I'm a 35-year-old remote worker moving from New York to Lisbon for 6 months. I work US hours so need great internet. I want good food, mild weather, walkability, and a moderate budget." },
  { label: "Retiree", emoji: "🌿", theme: "retiree", prompt: "My husband and I are retiring and moving from Chicago to Medellín, Colombia permanently. We're in our mid-60s and need good medical care, safety, English-friendly community, warm weather, and low cost of living." },
];

const getScoreMeta = (score: number) => {
  if (score >= 8) return { label: "Excellent", color: "#4CAF50", glow: "rgba(76,175,80,0.3)" };
  if (score >= 6) return { label: "Good", color: "#E09A3A", glow: "rgba(224,154,58,0.3)" };
  return { label: "Fair", color: "#E8607A", glow: "rgba(232,96,122,0.3)" };
};

const getPriorityAccent = (priority: string) => {
  if (priority === "high") return "#E8607A";
  if (priority === "medium") return "#5C6BC0";
  return "#B0BEC5";
};

function ScoreOrb({ score }: { score: number }) {
  const meta = getScoreMeta(score);
  return (
    <motion.div
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ duration: 0.6, ease: "easeOut", delay: 0.3 }}
      className="relative flex items-center justify-center"
      style={{ width: 64, height: 64 }}
    >
      <div className="absolute inset-0 rounded-full" style={{ background: `radial-gradient(circle, ${meta.glow} 0%, transparent 70%)`, filter: "blur(8px)", transform: "scale(1.5)" }} />
      <div className="relative flex flex-col items-center justify-center rounded-full" style={{ width: 56, height: 56, background: `radial-gradient(circle at 30% 30%, white 0%, ${meta.color}30 100%)`, backdropFilter: "blur(10px)", border: `2px solid ${meta.color}40` }}>
        <span className="text-lg font-black" style={{ color: meta.color }}>{score}</span>
        <span className="text-[9px] font-semibold uppercase tracking-wider" style={{ color: meta.color }}>{meta.label}</span>
      </div>
    </motion.div>
  );
}

export default function Home() {
  const [brief, setBrief] = useState<ReloBrief | null>(null);
  const [expandedCard, setExpandedCard] = useState<string | null>(null);
  const [activeTheme, setActiveTheme] = useState<string>("default");
  const { appendMessage } = useCopilotChat();

  const theme = brief ? getTheme(brief.lifeStage) : PERSONA_THEMES[activeTheme] || PERSONA_THEMES.default;

  const cityBlobs = useMemo(() => {
    if (!brief) return null;
    return { dest: cityHash(brief.destinationCity), orig: cityHash(brief.originCity) };
  }, [brief?.destinationCity, brief?.originCity]);

  useCopilotReadable({
    description: "Current relocation brief. Use for follow-up refinements and card regeneration.",
    value: brief,
  });

  useCopilotAction({
    name: "generateRelocationBrief",
    description: `Generate a deeply personalized city relocation brief.
VALIDATION: If no destination city, origin city, or persona info, ask in text. Do NOT call this action.
If the city is fictional or misspelled, ask to clarify. Only call when you have: destination, origin, life stage, and one priority.
CARD RULES:
1. Categories MUST differ by life stage:
   - Student: Affordability, Student Community, Transit, Nightlife/Social, Safety at Night, Internet/Cafes, Part-time Work
   - Professional/Expat: Expat Community, Coworking/Cafes, Nightlife, Dating Scene, Career Networking, Transit, Cost vs Salary
   - Family: School Quality, Family Safety, Parks/Playgrounds, Pediatric Healthcare, Family Activities, Commute, Community Feel
   - Remote Worker: Internet Reliability, Coworking Spaces, Time Zone Practicality, Cafe Culture, Cost of Living, Visa Friendliness
   - Retiree: Healthcare Quality, Safety, Cost of Living, English Friendliness, Senior Community, Climate, Walkability
2. ALWAYS reference origin city in originComparison.
3. Under 6 months: furnished housing, sublets, visa rules. Skip schools.
4. Permanent: visa/residency, long-term housing, language barrier.
5. Score relative to persona needs and origin baseline.
6. Headline punchy like a magazine cover.`,
    parameters: [
      { name: "personaSummary", type: "string" },
      { name: "originCity", type: "string" },
      { name: "destinationCity", type: "string" },
      { name: "neighborhood", type: "string" },
      { name: "stayDuration", type: "string" },
      { name: "lifeStage", type: "string" },
      { name: "overallFit", type: "number" },
      { name: "headline", type: "string" },
      { name: "topWarning", type: "string" },
      { name: "topWin", type: "string" },
      { name: "cards", type: "object[]", attributes: [
        { name: "id", type: "string" },
        { name: "category", type: "string" },
        { name: "title", type: "string" },
        { name: "insight", type: "string" },
        { name: "score", type: "number" },
        { name: "emoji", type: "string" },
        { name: "highlights", type: "string[]" },
        { name: "originComparison", type: "string" },
        { name: "verdict", type: "string" },
        { name: "priority", type: "string" },
      ] },
      { name: "followUpQuestions", type: "string[]" },
      { name: "disclaimer", type: "string" },
    ],
    handler: ({ personaSummary, originCity, destinationCity, neighborhood, stayDuration, lifeStage, overallFit, headline, topWarning, topWin, cards, followUpQuestions, disclaimer }) => {
      setBrief({
        personaSummary, originCity, destinationCity, neighborhood, stayDuration, lifeStage, headline, topWarning, topWin,
        followUpQuestions: followUpQuestions || [],
        disclaimer: disclaimer || "AI estimates — verify locally.",
        overallFit: Math.min(10, Math.max(1, Math.round(overallFit))),
        cards: cards.map((c: any) => ({
          ...c,
          score: Math.min(10, Math.max(1, Math.round(c.score))),
          highlights: (c.highlights || []).slice(0, 3),
          priority: ["high", "medium", "low"].includes(c.priority) ? c.priority : "medium",
          originComparison: c.originComparison || "",
          verdict: c.verdict || "",
        })),
      });
    },
    render: ({ status }) =>
      status === "inProgress" ? (
        <div className="p-3 rounded-2xl text-sm backdrop-blur-md" style={{ background: "rgba(255,255,255,0.5)", color: theme.accent }}>
          🌍 Generating your personalized brief...
        </div>
      ) : (
        <div className="p-3 rounded-2xl text-sm backdrop-blur-md" style={{ background: "rgba(255,255,255,0.5)", color: "#4CAF50" }}>
          ✅ Brief ready — explore below
        </div>
      ),
  });

  useCopilotAction({
    name: "regenerateCard",
    description: "Regenerate a single card with updated context",
    parameters: [
      { name: "cardId", type: "string" },
      { name: "updatedCard", type: "object", attributes: [
        { name: "id", type: "string" },
        { name: "category", type: "string" },
        { name: "title", type: "string" },
        { name: "insight", type: "string" },
        { name: "score", type: "number" },
        { name: "emoji", type: "string" },
        { name: "highlights", type: "string[]" },
        { name: "originComparison", type: "string" },
        { name: "verdict", type: "string" },
        { name: "priority", type: "string" },
      ] },
    ],
    handler: ({ cardId, updatedCard }) => {
      setBrief((prev) => {
        if (!prev) return prev;
        return { ...prev, cards: prev.cards.map((c) => c.id === cardId ? { ...updatedCard, score: Math.min(10, Math.max(1, Math.round(updatedCard.score))), priority: ["high", "medium", "low"].includes(updatedCard.priority) ? updatedCard.priority : "medium" } : c) };
      });
    },
  });

  const handlePresetClick = (preset: (typeof QUICK_STARTS)[0]) => {
    setActiveTheme(preset.theme);
    setBrief(null);
    setExpandedCard(null);
    appendMessage(new TextMessage({ content: preset.prompt, role: Role.User }));
  };

  const handleFollowUp = (q: string) => {
    appendMessage(new TextMessage({ content: q, role: Role.User }));
  };
  return (
    <main className="relative min-h-screen overflow-hidden" style={{ fontFamily: "'DM Sans', system-ui, sans-serif" }}>

      {/* Animated gradient mesh background */}
      <div className="fixed inset-0 -z-10">
        <div className="absolute inset-0" style={{ background: `linear-gradient(135deg, ${theme.bg[0]}90, ${theme.bg[1]}70, ${theme.bg[2]}60, ${theme.bg[3]}80)`, transition: "background 1.5s ease" }} />
        <motion.div
          animate={{ x: [0, 30, -20, 0], y: [0, -40, 20, 0] }}
          transition={{ duration: 20, repeat: Infinity, ease: "easeInOut" }}
          className="absolute rounded-full"
          style={{ width: 500, height: 500, top: "-10%", left: "-10%", background: `radial-gradient(circle, ${theme.bg[0]}80 0%, transparent 70%)`, filter: "blur(60px)" }}
        />
        <motion.div
          animate={{ x: [0, -30, 40, 0], y: [0, 30, -30, 0] }}
          transition={{ duration: 25, repeat: Infinity, ease: "easeInOut" }}
          className="absolute rounded-full"
          style={{ width: 600, height: 600, bottom: "-15%", right: "-10%", background: `radial-gradient(circle, ${theme.bg[2]}70 0%, transparent 70%)`, filter: "blur(80px)" }}
        />
        <motion.div
          animate={{ x: [0, 20, -10, 0], y: [0, -20, 30, 0] }}
          transition={{ duration: 18, repeat: Infinity, ease: "easeInOut" }}
          className="absolute rounded-full"
          style={{ width: 400, height: 400, top: "40%", left: "50%", background: `radial-gradient(circle, ${theme.bg[3]}50 0%, transparent 70%)`, filter: "blur(70px)" }}
        />
        {cityBlobs && (
          <>
            <div className="absolute opacity-[0.18]" style={{
              width: 300 + cityBlobs.dest[0] * 200, height: 200 + cityBlobs.dest[1] * 200,
              top: `${cityBlobs.dest[2] * 60}%`, left: `${cityBlobs.dest[3] * 60}%`,
              background: `radial-gradient(ellipse, ${theme.accent} 0%, transparent 70%)`,
              filter: "blur(40px)",
              borderRadius: `${50 + cityBlobs.dest[4] * 30}% ${50 + cityBlobs.dest[5] * 30}% ${50 + cityBlobs.dest[6] * 30}% ${50 + cityBlobs.dest[7] * 30}%`,
            }} />
            <div className="absolute opacity-[0.14]" style={{
              width: 250 + cityBlobs.orig[0] * 150, height: 250 + cityBlobs.orig[1] * 150,
              bottom: `${cityBlobs.orig[2] * 40}%`, right: `${cityBlobs.orig[3] * 40}%`,
              background: `radial-gradient(ellipse, ${theme.bg[1]} 0%, transparent 70%)`,
              filter: "blur(50px)",
              borderRadius: `${40 + cityBlobs.orig[4] * 40}% ${40 + cityBlobs.orig[5] * 40}% ${40 + cityBlobs.orig[6] * 40}% ${40 + cityBlobs.orig[7] * 40}%`,
            }} />
          </>
        )}
      </div>

      <div className="relative max-w-3xl mx-auto p-6 md:p-10">

        {/* Header */}
        <motion.div initial={{ opacity: 0, y: -12 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }} className="mb-10">
          <div className="flex items-center gap-3 mb-2">
            <span className="text-3xl">🌍</span>
            <h1 className="text-4xl font-black tracking-tight" style={{ color: "#1a1118", letterSpacing: "-0.03em" }}>CityLens</h1>
            <span className="text-[10px] font-bold px-2 py-1 rounded-full backdrop-blur-md" style={{ background: "rgba(255,255,255,0.6)", color: theme.accent, border: `1px solid ${theme.accent}30` }}>BETA</span>
          </div>
          <p className="text-sm" style={{ color: "#6B6275" }}>Generative relocation briefs — personalized to who you are, where you{"'"}re from, and how long you{"'"}re staying.</p>
        </motion.div>

        {/* Persona selectors */}
        <AnimatePresence>
          {!brief && (
            <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.4, delay: 0.1 }} className="mb-8">
              <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#9E8FA6" }}>Pick a persona or type your own in chat</p>
              <div className="flex flex-wrap gap-2">
                {QUICK_STARTS.map((preset, i) => (
                  <motion.button
                    key={preset.label}
                    initial={{ opacity: 0, y: 10 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.15 + i * 0.05 }}
                    whileHover={{ scale: 1.04, boxShadow: `0 8px 24px ${PERSONA_THEMES[preset.theme].glow}` }}
                    whileTap={{ scale: 0.97 }}
                    onClick={() => handlePresetClick(preset)}
                    className="flex items-center gap-2 px-5 py-3 rounded-2xl text-sm font-semibold backdrop-blur-lg transition-all"
                    style={{
                      background: activeTheme === preset.theme ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.5)",
                      border: `1px solid ${activeTheme === preset.theme ? PERSONA_THEMES[preset.theme].accent + "50" : "rgba(255,255,255,0.4)"}`,
                      color: activeTheme === preset.theme ? PERSONA_THEMES[preset.theme].accent : "#5A4E62",
                      boxShadow: "0 2px 8px rgba(0,0,0,0.04)",
                    }}
                  >
                    <span>{preset.emoji}</span>
                    {preset.label}
                  </motion.button>
                ))}
              </div>
              <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="mt-8 p-14 rounded-3xl text-center backdrop-blur-xl" style={{ background: "rgba(255,255,255,0.4)", border: "1px solid rgba(255,255,255,0.5)", boxShadow: "0 4px 30px rgba(0,0,0,0.04)" }}>
                <div className="text-5xl mb-4">📍</div>
                <h2 className="text-xl font-bold mb-2" style={{ color: "#1a1118" }}>Where are you moving?</h2>
                <p className="text-sm max-w-md mx-auto leading-relaxed" style={{ color: "#8A7D92" }}>Click a persona above to instantly generate your brief, or open the chat to describe your move in your own words.</p>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Brief */}
        <AnimatePresence mode="wait">
          {brief && (
            <motion.div key="brief" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5 }}>

              {/* Hero card */}
              <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.5 }}
                className="relative overflow-hidden rounded-3xl p-7 mb-4 backdrop-blur-xl"
                style={{ background: `linear-gradient(135deg, ${theme.accent}20, rgba(255,255,255,0.6), ${theme.bg[0]}40)`, border: "1px solid rgba(255,255,255,0.5)", boxShadow: `0 16px 48px ${theme.glow}` }}>
                <div className="relative">
                  {/* Journey line */}
                  <div className="flex items-center gap-3 mb-5">
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md" style={{ background: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.7)" }}>
                      <span className="text-sm">{brief.originCity}</span>
                    </div>
                    <div className="flex-1 flex items-center">
                      <motion.div initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 0.8, delay: 0.3 }} className="h-px" style={{ background: `linear-gradient(90deg, ${theme.accent}60, ${theme.accent}20)` }} />
                    </div>
                    <div className="px-3 py-1 rounded-full text-xs font-semibold backdrop-blur-md" style={{ background: `${theme.accent}15`, color: theme.accent, border: `1px solid ${theme.accent}30` }}>
                      {brief.stayDuration}
                    </div>
                    <div className="flex-1 flex items-center">
                      <motion.div initial={{ width: 0 }} animate={{ width: "100%" }} transition={{ duration: 0.8, delay: 0.5 }} className="h-px" style={{ background: `linear-gradient(90deg, ${theme.accent}20, ${theme.accent}60)` }} />
                    </div>
                    <div className="flex items-center gap-2 px-3 py-1.5 rounded-full backdrop-blur-md" style={{ background: "rgba(255,255,255,0.6)", border: "1px solid rgba(255,255,255,0.7)" }}>
                      <span className="text-sm font-semibold">{brief.destinationCity}</span>
                    </div>
                  </div>

                  <div className="flex items-start justify-between mb-4">
                    <div className="flex-1 pr-4">
                      <p className="text-[10px] font-bold uppercase tracking-widest mb-1" style={{ color: theme.accent }}>{brief.neighborhood}</p>
                      <h2 className="text-2xl font-black tracking-tight mb-3" style={{ color: "#1a1118", letterSpacing: "-0.02em" }}>
                        {'"'}{brief.headline}{'"'}
                      </h2>
                    </div>
                    <ScoreOrb score={brief.overallFit} />
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div className="rounded-2xl px-4 py-3 backdrop-blur-md" style={{ background: "rgba(232,96,122,0.08)", border: "1px solid rgba(232,96,122,0.15)" }}>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#E8607A" }}>⚠️ Watch out</p>
                      <p className="text-xs leading-relaxed" style={{ color: "#5A4E62" }}>{brief.topWarning}</p>
                    </div>
                    <div className="rounded-2xl px-4 py-3 backdrop-blur-md" style={{ background: "rgba(76,175,80,0.08)", border: "1px solid rgba(76,175,80,0.15)" }}>
                      <p className="text-[10px] font-bold uppercase tracking-wider mb-1" style={{ color: "#4CAF50" }}>✨ Best part</p>
                      <p className="text-xs leading-relaxed" style={{ color: "#5A4E62" }}>{brief.topWin}</p>
                    </div>
                  </div>
                </div>
              </motion.div>

              {/* Persona + follow-ups */}
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="text-xs mb-2 px-1" style={{ color: "#9E8FA6" }}>
                Brief for: <span style={{ color: "#5A4E62" }}>{brief.personaSummary}</span>
              </motion.p>

              {brief.followUpQuestions && brief.followUpQuestions.length > 0 && (
                <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.25 }} className="flex flex-wrap gap-2 mb-6 px-1">
                  {brief.followUpQuestions.map((q, i) => (
                    <motion.button key={i} whileHover={{ scale: 1.02 }} whileTap={{ scale: 0.98 }} onClick={() => handleFollowUp(q)}
                      className="text-xs px-4 py-2 rounded-2xl backdrop-blur-md transition-all"
                      style={{ background: "rgba(255,255,255,0.5)", border: `1px solid ${theme.accent}25`, color: "#5A4E62" }}>
                      💬 {q}
                    </motion.button>
                  ))}
                </motion.div>
              )}

              {/* Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6" role="list">
                {brief.cards.map((card, index) => {
                  const meta = getScoreMeta(card.score);
                  const accent = getPriorityAccent(card.priority);
                  const isExpanded = expandedCard === card.id;
                  return (
                    <motion.div key={card.id} role="listitem"
                      initial={{ opacity: 0, y: 24 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.4, delay: 0.15 + index * 0.07 }}
                      layout
                      onClick={() => setExpandedCard(isExpanded ? null : card.id)}
                      whileHover={{ y: -3, boxShadow: `0 12px 32px ${theme.glow}, 0 0 20px ${theme.glow}` }}
                      whileTap={{ scale: 0.99 }}
                      className="rounded-3xl overflow-hidden cursor-pointer backdrop-blur-xl"
                      style={{ background: "rgba(255,255,255,0.55)", border: "1px solid rgba(255,255,255,0.6)", borderTop: `3px solid ${accent}`, boxShadow: "0 4px 16px rgba(0,0,0,0.04)" }}>
                      <div className="p-5">
                        <div className="flex justify-between items-start mb-3">
                          <div>
                            <span className="text-xl">{card.emoji}</span>
                            <p className="text-[10px] font-bold uppercase tracking-wider mt-1" style={{ color: "#9E8FA6" }}>{card.category}</p>
                            <h3 className="font-bold text-base mt-0.5" style={{ color: "#1a1118" }}>{card.title}</h3>
                          </div>
                          <div className="flex flex-col items-center justify-center rounded-2xl px-3 py-2 flex-shrink-0"
                            style={{ background: `radial-gradient(circle at 30% 30%, white 0%, ${meta.color}15 100%)`, border: `1px solid ${meta.color}25`, minWidth: 56, boxShadow: `0 4px 12px ${meta.glow}` }}>
                            <span className="text-xl font-black" style={{ color: meta.color }}>{card.score}</span>
                            <span className="text-[9px] font-bold uppercase" style={{ color: meta.color }}>{meta.label}</span>
                          </div>
                        </div>
                        <p className="text-sm leading-relaxed mb-3" style={{ color: "#5A4E62" }}>{card.insight}</p>

                        <AnimatePresence>
                          {isExpanded && (
                            <motion.div initial={{ opacity: 0, height: 0 }} animate={{ opacity: 1, height: "auto" }} exit={{ opacity: 0, height: 0 }} transition={{ duration: 0.25 }}>
                              <ul className="space-y-2 mb-3">
                                {card.highlights.map((h, i) => (
                                  <motion.li key={i} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }}
                                    className="flex items-start gap-2 text-xs" style={{ color: "#6B6275" }}>
                                    <span className="mt-1.5 rounded-full flex-shrink-0" style={{ width: 5, height: 5, background: accent }} />
                                    {h}
                                  </motion.li>
                                ))}
                              </ul>
                              {card.originComparison && (
                                <div className="rounded-2xl px-4 py-3 mb-3 text-xs leading-relaxed backdrop-blur-md"
                                  style={{ background: `${theme.accent}08`, border: `1px solid ${theme.accent}15`, borderLeft: `3px solid ${theme.accent}`, color: "#5A4E62" }}>
                                  🏙 {card.originComparison}
                                </div>
                              )}
                              <p className="text-xs italic" style={{ color: "#9E8FA6" }}>{card.verdict}</p>
                            </motion.div>
                          )}
                        </AnimatePresence>

                        <div className="flex items-center justify-between mt-3 pt-3" style={{ borderTop: "1px solid rgba(0,0,0,0.05)" }}>
                          <span className="text-xs font-semibold flex items-center gap-1" style={{ color: theme.accent }}>
                            {isExpanded ? "↑ Less" : "↓ Expand"}
                          </span>
                          {card.priority === "high" && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full" style={{ background: `${accent}15`, color: accent, border: `1px solid ${accent}25` }}>
                              Top priority
                            </span>
                          )}
                        </div>
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Overall fit */}
              <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.6 }}
                className="rounded-3xl p-6 mb-4 backdrop-blur-xl"
                style={{ background: "linear-gradient(135deg, rgba(76,175,80,0.08), rgba(255,255,255,0.5))", border: "1px solid rgba(76,175,80,0.15)", boxShadow: "0 4px 20px rgba(76,175,80,0.1)" }}>
                <p className="text-[10px] font-bold uppercase tracking-widest mb-3" style={{ color: "#4CAF50" }}>Overall Fit For You</p>
                <div className="flex items-center gap-4">
                  <ScoreOrb score={brief.overallFit} />
                  <p className="text-sm leading-relaxed" style={{ color: "#5A4E62" }}>{brief.personaSummary}</p>
                </div>
              </motion.div>

              {/* Disclaimer */}
              <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.7 }} className="text-[10px] mb-6 px-1" style={{ color: "#B0A6B8" }}>
                ⚠️ {brief.disclaimer}
              </motion.p>

              {/* Reset */}
              <motion.button initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.8 }}
                whileHover={{ x: -2 }}
                onClick={() => { setBrief(null); setExpandedCard(null); setActiveTheme("default"); }}
                className="text-sm font-medium px-4 py-2 rounded-2xl backdrop-blur-md"
                style={{ background: "rgba(255,255,255,0.4)", color: "#8A7D92", border: "1px solid rgba(255,255,255,0.5)" }}>
                ← New brief
              </motion.button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <CopilotPopup
        clickOutsideToClose={true}
        defaultOpen={false}
        labels={{
          title: "CityLens AI",
          initial: "Describe your move — where from, where to, how long, what matters — and I'll generate your personalized brief.",
        }}
      />
    </main>
  );
}