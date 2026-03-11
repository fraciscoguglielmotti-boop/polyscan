import { useState, useEffect, useCallback } from "react";

const GAMMA_API = "https://gamma-api.polymarket.com";

const formatUSD = (n) => {
  if (!n && n !== 0) return "—";
  n = parseFloat(n);
  if (n >= 1_000_000) return `$${(n / 1_000_000).toFixed(1)}M`;
  if (n >= 1_000) return `$${(n / 1_000).toFixed(0)}K`;
  return `$${n.toFixed(0)}`;
};

const formatPct = (n) => (n != null ? `${(n * 100).toFixed(1)}%` : "—");

function analyzeArbitrage(markets) {
  if (!markets || markets.length < 2) return null;
  // Cada mercado binario (SI/NO) tiene outcomePrices como array ["0.65", "0.35"]
  // Para arbitraje entre outcomes de un mismo evento multi-outcome,
  // buscamos la suma de los precios del outcome "SI" de cada mercado
  const prices = markets.map((m) => {
    const raw = m.outcomePrices;
    if (raw) {
      try {
        const arr = typeof raw === "string" ? JSON.parse(raw) : raw;
        return parseFloat(arr[0]); // precio del YES
      } catch { return 0.5; }
    }
    return parseFloat(m.bestAsk || 0.5);
  });

  const sum = prices.reduce((a, b) => a + b, 0);
  const gap = 1 - sum;
  return { sum, gap, prices, profitable: gap > 0.008 };
}

function getBadge(score) {
  if (score >= 0.04) return { label: "🔥 ARBITRAJE", color: "#f87171", bg: "rgba(248,113,113,0.12)", border: "#7f1d1d" };
  if (score >= 0.01) return { label: "⚡ VALOR", color: "#f0b429", bg: "rgba(240,180,41,0.1)", border: "#78350f" };
  return { label: "· NEUTRO", color: "#334155", bg: "transparent", border: "transparent" };
}

const CATEGORIES = ["Todos", "politics", "crypto", "sports", "finance", "tech", "world"];

const css = `
  * { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #080c10; }
  ::-webkit-scrollbar { width: 6px; height: 6px; }
  ::-webkit-scrollbar-track { background: #0a0e14; }
  ::-webkit-scrollbar-thumb { background: #1e2d3d; }
  @keyframes blink { 0%,100%{opacity:1} 50%{opacity:0.3} }
  @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
  tr:hover td { background: #0d1520 !important; }
  .trade-btn:hover { background: #e0a820 !important; }
  .filter-btn:hover { border-color: #f0b429 !important; color: #f0b429 !important; }
`;

export default function App() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [lastUpdate, setLastUpdate] = useState(null);
  const [selectedCat, setSelectedCat] = useState("Todos");
  const [sortBy, setSortBy] = useState("opportunity");
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);

  const fetchData = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const res = await fetch(
        `${GAMMA_API}/events?limit=50&active=true&closed=false&order=volume&ascending=false`
      );
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setEvents(Array.isArray(data) ? data : []);
      setLastUpdate(new Date());
    } catch (e) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  useEffect(() => {
    if (!autoRefresh) return;
    const id = setInterval(fetchData, 30000);
    return () => clearInterval(id);
  }, [autoRefresh, fetchData]);

  const enriched = events.map((evt) => {
    const markets = evt.markets || [];
    const arb = analyzeArbitrage(markets);
    const totalVolume = markets.reduce((s, m) => s + parseFloat(m.volume || 0), 0);
    const totalLiquidity = markets.reduce((s, m) => s + parseFloat(m.liquidity || 0), 0);
    const opportunityScore = arb ? Math.max(0, arb.gap) : 0;
    const tags = evt.tags || [];
    const category = tags[0]?.slug || tags[0]?.label || "other";
    return { ...evt, arb, totalVolume, totalLiquidity, opportunityScore, category };
  });

  const filtered = enriched.filter((e) =>
    selectedCat === "Todos" ? true : e.category?.toLowerCase().includes(selectedCat)
  );

  const sorted = [...filtered].sort((a, b) => {
    if (sortBy === "opportunity") return b.opportunityScore - a.opportunityScore;
    if (sortBy === "volume") return b.totalVolume - a.totalVolume;
    if (sortBy === "liquidity") return b.totalLiquidity - a.totalLiquidity;
    return 0;
  });

  const totalArb = enriched.filter((e) => e.opportunityScore > 0.008).length;
  const totalVol = enriched.reduce((s, e) => s + e.totalVolume, 0);
  const bestOpp = enriched.reduce((best, e) =>
    e.opportunityScore > (best?.opportunityScore || 0) ? e : best, null);

  return (
    <>
      <style>{css}</style>
      <div style={{ background: "#080c10", minHeight: "100vh", color: "#e2e8f0", fontFamily: "'Courier New', monospace" }}>

        {/* HEADER */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "14px 28px", borderBottom: "1px solid #1e2d3d", background: "#0a0e14" }}>
          <div style={{ display: "flex", alignItems: "center", gap: 20 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ color: "#f0b429", fontSize: 22 }}>◈</span>
              <span style={{ fontSize: 20, fontWeight: "bold", letterSpacing: 4 }}>
                POLY<span style={{ color: "#f0b429" }}>SCAN</span>
              </span>
            </div>
            <span style={{ fontSize: 11, color: "#334155", letterSpacing: 2 }}>TRADING INTELLIGENCE · POLYMARKET</span>
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
            <span style={{ width: 8, height: 8, borderRadius: "50%", background: autoRefresh ? "#4ade80" : "#475569", display: "inline-block", boxShadow: autoRefresh ? "0 0 8px #4ade80" : "none", animation: autoRefresh ? "blink 2s infinite" : "none" }} />
            <span style={{ fontSize: 11, color: "#475569" }}>
              {loading ? "ACTUALIZANDO..." : lastUpdate ? lastUpdate.toLocaleTimeString("es-AR") : "—"}
            </span>
            <button onClick={() => setAutoRefresh(v => !v)} style={{ background: "transparent", color: "#64748b", border: "1px solid #1e2d3d", padding: "5px 12px", cursor: "pointer", fontSize: 11, fontFamily: "monospace", letterSpacing: 1 }}>
              {autoRefresh ? "⏸ AUTO ON" : "▶ AUTO OFF"}
            </button>
            <button onClick={fetchData} style={{ background: "#f0b429", color: "#0a0e14", border: "none", padding: "5px 14px", cursor: "pointer", fontSize: 11, fontFamily: "monospace", fontWeight: "bold", letterSpacing: 1 }}>
              ↻ REFRESH
            </button>
          </div>
        </div>

        {/* KPIs */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", borderBottom: "1px solid #1e2d3d" }}>
          {[
            { label: "MERCADOS ACTIVOS", value: enriched.length, unit: "eventos", color: "#f0b429" },
            { label: "VOLUMEN TOTAL", value: formatUSD(totalVol), color: "#4ade80" },
            { label: "OPORTUNIDADES", value: totalArb, unit: totalArb > 0 ? "spread detectado" : "sin arbitraje", color: totalArb > 0 ? "#f87171" : "#334155" },
            { label: "MEJOR SPREAD", value: bestOpp ? formatPct(bestOpp.opportunityScore) : "—", unit: bestOpp?.title?.slice(0, 28) + "..." || "", color: "#60a5fa" },
          ].map((kpi, i) => (
            <div key={i} style={{ padding: "18px 24px", borderRight: i < 3 ? "1px solid #1e2d3d" : "none", background: "#0a0e14" }}>
              <div style={{ fontSize: 10, color: "#334155", letterSpacing: 2, marginBottom: 6 }}>{kpi.label}</div>
              <div style={{ fontSize: 26, fontWeight: "bold", color: kpi.color }}>{kpi.value}</div>
              {kpi.unit && <div style={{ fontSize: 10, color: "#475569", marginTop: 3 }}>{kpi.unit}</div>}
            </div>
          ))}
        </div>

        {/* CONTROLES */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "10px 28px", borderBottom: "1px solid #1e2d3d" }}>
          <div style={{ display: "flex", gap: 4 }}>
            {CATEGORIES.map((cat) => (
              <button key={cat} className="filter-btn" onClick={() => setSelectedCat(cat)} style={{
                background: selectedCat === cat ? "#f0b429" : "transparent",
                color: selectedCat === cat ? "#0a0e14" : "#475569",
                border: `1px solid ${selectedCat === cat ? "#f0b429" : "#1e2d3d"}`,
                padding: "4px 10px", cursor: "pointer", fontSize: 10,
                fontFamily: "monospace", letterSpacing: 1, transition: "all 0.15s"
              }}>
                {cat.toUpperCase()}
              </button>
            ))}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
            <span style={{ fontSize: 10, color: "#334155", letterSpacing: 1, marginRight: 4 }}>ORDENAR:</span>
            {[["opportunity", "OPORTUNIDAD"], ["volume", "VOLUMEN"], ["liquidity", "LIQUIDEZ"]].map(([k, l]) => (
              <button key={k} onClick={() => setSortBy(k)} style={{
                background: sortBy === k ? "#1e2d3d" : "transparent",
                color: sortBy === k ? "#60a5fa" : "#475569",
                border: `1px solid ${sortBy === k ? "#334155" : "transparent"}`,
                padding: "4px 10px", cursor: "pointer", fontSize: 10,
                fontFamily: "monospace", letterSpacing: 1
              }}>{l}</button>
            ))}
          </div>
        </div>

        {/* ERROR */}
        {error && (
          <div style={{ background: "#1f0a0a", color: "#f87171", padding: "10px 28px", fontSize: 12, borderBottom: "1px solid #450a0a" }}>
            ⚠ Error: {error} — Verificá tu conexión a internet.
          </div>
        )}

        {/* TABLA */}
        <div style={{ overflowX: "auto", maxHeight: selectedEvent ? "40vh" : "calc(100vh - 220px)", overflowY: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 12 }}>
            <thead>
              <tr style={{ background: "#080c10" }}>
                {["EVENTO", "CATEGORÍA", "VOLUMEN", "LIQUIDEZ", "OUTCOMES", "SPREAD", "SEÑAL"].map((h, i) => (
                  <th key={h} style={{ padding: "10px 16px", textAlign: i >= 2 ? "right" : "left", color: "#334155", fontSize: 10, letterSpacing: 2, borderBottom: "1px solid #1e2d3d", position: "sticky", top: 0, background: "#080c10", whiteSpace: "nowrap" }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading && events.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 40, textAlign: "center", color: "#f0b429", letterSpacing: 4 }}>◈ CARGANDO MERCADOS...</td></tr>
              ) : sorted.length === 0 ? (
                <tr><td colSpan={7} style={{ padding: 40, textAlign: "center", color: "#334155" }}>Sin datos para esta categoría</td></tr>
              ) : sorted.map((evt) => {
                const badge = getBadge(evt.opportunityScore);
                const isSelected = selectedEvent?.id === evt.id;
                return (
                  <tr key={evt.id} onClick={() => setSelectedEvent(isSelected ? null : evt)} style={{ borderBottom: "1px solid #0f172a", cursor: "pointer", background: isSelected ? "#0d1a2a" : evt.opportunityScore > 0.008 ? "rgba(240,180,41,0.03)" : "transparent" }}>
                    <td style={{ padding: "12px 16px", maxWidth: 340 }}>
                      <div style={{ fontSize: 13, color: "#cbd5e1", lineHeight: 1.4 }}>{evt.title || evt.slug}</div>
                      <div style={{ fontSize: 10, color: "#334155", marginTop: 3 }}>
                        {evt.endDate ? `Cierra: ${new Date(evt.endDate).toLocaleDateString("es-AR")}` : "Sin fecha límite"}
                      </div>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span style={{ background: "#0f172a", color: "#475569", padding: "2px 8px", fontSize: 10, letterSpacing: 1 }}>
                        {evt.category || "—"}
                      </span>
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right", color: "#94a3b8" }}>{formatUSD(evt.totalVolume)}</td>
                    <td style={{ padding: "12px 16px", textAlign: "right", color: "#94a3b8" }}>{formatUSD(evt.totalLiquidity)}</td>
                    <td style={{ padding: "12px 16px", textAlign: "right", color: "#475569" }}>{evt.markets?.length || 1}</td>
                    <td style={{ padding: "12px 16px", textAlign: "right", color: evt.opportunityScore > 0.04 ? "#f87171" : evt.opportunityScore > 0.01 ? "#f0b429" : "#334155", fontWeight: evt.opportunityScore > 0.01 ? "bold" : "normal" }}>
                      {evt.arb ? formatPct(evt.opportunityScore) : "—"}
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right" }}>
                      <span style={{ background: badge.bg, color: badge.color, padding: "2px 8px", fontSize: 10, letterSpacing: 1, border: `1px solid ${badge.border}` }}>
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* PANEL DETALLE */}
        {selectedEvent && (
          <div style={{ position: "fixed", bottom: 0, left: 0, right: 0, background: "#0a0e14", borderTop: "1px solid #1e2d3d", padding: "20px 28px", maxHeight: "50vh", overflowY: "auto", boxShadow: "0 -8px 40px rgba(0,0,0,0.9)", zIndex: 100, animation: "fadeIn 0.2s ease" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <div>
                <div style={{ fontSize: 15, color: "#e2e8f0", fontWeight: "bold" }}>{selectedEvent.title}</div>
                <div style={{ fontSize: 11, color: "#475569", marginTop: 4 }}>
                  Vol: {formatUSD(selectedEvent.totalVolume)} · Liq: {formatUSD(selectedEvent.totalLiquidity)} · {selectedEvent.markets?.length} outcomes
                </div>
              </div>
              <button onClick={() => setSelectedEvent(null)} style={{ background: "transparent", color: "#475569", border: "1px solid #1e2d3d", width: 28, height: 28, cursor: "pointer", fontSize: 14, fontFamily: "monospace" }}>✕</button>
            </div>

            {selectedEvent.arb && (
              <div style={{ background: selectedEvent.arb.profitable ? "rgba(74,222,128,0.05)" : "rgba(96,165,250,0.05)", border: `1px solid ${selectedEvent.arb.profitable ? "#14532d" : "#1e3a5f"}`, padding: "14px 18px", marginBottom: 16 }}>
                <div style={{ fontSize: 11, fontWeight: "bold", letterSpacing: 2, marginBottom: 10, color: "#e2e8f0" }}>
                  {selectedEvent.arb.profitable ? "🔥 OPORTUNIDAD DE ARBITRAJE DETECTADA" : "📊 ANÁLISIS DE MERCADO"}
                </div>
                <div style={{ display: "flex", gap: 32, fontSize: 12, marginBottom: 10, flexWrap: "wrap" }}>
                  <div><span style={{ color: "#475569", marginRight: 8 }}>Suma outcomes:</span><span style={{ color: selectedEvent.arb.sum < 1 ? "#4ade80" : "#f87171", fontWeight: "bold" }}>{(selectedEvent.arb.sum * 100).toFixed(2)}%</span></div>
                  <div><span style={{ color: "#475569", marginRight: 8 }}>Gap:</span><span style={{ color: selectedEvent.arb.gap > 0 ? "#4ade80" : "#f87171", fontWeight: "bold" }}>{(selectedEvent.arb.gap * 100).toFixed(2)}%</span></div>
                  <div><span style={{ color: "#475569", marginRight: 8 }}>Estado:</span><span style={{ color: selectedEvent.arb.profitable ? "#4ade80" : "#94a3b8" }}>{selectedEvent.arb.profitable ? "✓ RENTABLE" : "NO RENTABLE"}</span></div>
                </div>
                {selectedEvent.arb.profitable && (
                  <div style={{ fontSize: 11, color: "#94a3b8", borderTop: "1px solid #1e2d3d", paddingTop: 10, lineHeight: 1.7 }}>
                    💡 <strong>Estrategia:</strong> Comprá todos los outcomes. Con <strong>$1,000 USDC</strong> spread potencial ≈ <strong>${(selectedEvent.arb.gap * 1000).toFixed(2)}</strong> garantizado (antes de gas fees en Polygon ≈ $0.01).
                  </div>
                )}
              </div>
            )}

            <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))", gap: 10 }}>
              {(selectedEvent.markets || []).map((market, i) => {
                let prices = [];
                try {
                  prices = typeof market.outcomePrices === "string" ? JSON.parse(market.outcomePrices) : (market.outcomePrices || []);
                } catch { prices = []; }
                const outcomes = market.outcomes ? (typeof market.outcomes === "string" ? JSON.parse(market.outcomes) : market.outcomes) : ["SÍ", "NO"];
                return (
                  <div key={market.id || i} style={{ background: "#0f172a", border: "1px solid #1e2d3d", padding: "12px 14px" }}>
                    <div style={{ fontSize: 11, color: "#94a3b8", marginBottom: 10, lineHeight: 1.4 }}>
                      {market.question || market.groupItemTitle || `Outcome ${i + 1}`}
                    </div>
                    <div style={{ display: "flex", gap: 12, marginBottom: 8 }}>
                      {prices.map((p, j) => (
                        <div key={j} style={{ textAlign: "center" }}>
                          <div style={{ fontSize: 9, color: "#475569", letterSpacing: 1 }}>{outcomes[j] || j}</div>
                          <div style={{ fontSize: 20, color: "#f0b429", fontWeight: "bold" }}>{(parseFloat(p) * 100).toFixed(0)}¢</div>
                        </div>
                      ))}
                    </div>
                    <div style={{ fontSize: 10, color: "#334155", marginBottom: 8 }}>
                      Vol: {formatUSD(market.volume)} · Liq: {formatUSD(market.liquidity)}
                    </div>
                    <a href={`https://polymarket.com/event/${market.slug || selectedEvent.slug}`} target="_blank" rel="noopener noreferrer" className="trade-btn" style={{ display: "inline-block", background: "#f0b429", color: "#0a0e14", padding: "4px 12px", fontSize: 10, fontWeight: "bold", textDecoration: "none", letterSpacing: 1, transition: "background 0.15s" }}>
                      OPERAR →
                    </a>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        <div style={{ padding: "8px 28px", fontSize: 10, color: "#1e2d3d", letterSpacing: 1, borderTop: "1px solid #0f172a" }}>
          POLYSCAN · Fuente: Polymarket Gamma API · Refresh cada 30s · Solo informativo, no es asesoramiento financiero
        </div>
      </div>
    </>
  );
}
