import { useState, useRef } from "react";

const ANALYSIS_PROMPT = `당신은 초등학교 학생의 글을 분석하는 교육심리 전문가입니다.
학생이 쓴 글을 읽고, 아래 4가지 영역에 대해 종합적으로 분석해 주세요.
짧은 글이라도 가능한 범위 내에서 분석하되, 근거가 부족하면 솔직히 "판단 근거 부족"이라고 표시하세요.

반드시 아래 JSON 형식으로만 응답하세요. JSON 외의 텍스트는 절대 포함하지 마세요.

{
  "personality": {
    "type": "외향형/내향형/양향형 중 하나",
    "confidence": 1~5 숫자,
    "traits": ["특성1", "특성2", "특성3"],
    "detail": "성격 특성에 대한 상세 분석 (3~5문장)"
  },
  "emotion": {
    "primary": "주요 감정 상태 (한 단어)",
    "level": 1~5 숫자 (1=매우부정 ~ 5=매우긍정),
    "keywords": ["감정키워드1", "감정키워드2", "감정키워드3"],
    "detail": "심리·감정 상태에 대한 상세 분석 (3~5문장)",
    "caution": "주의가 필요한 심리적 신호가 있다면 기술, 없으면 null"
  },
  "writing": {
    "grade": "상/중상/중/중하/하 중 하나",
    "score": 1~100 숫자,
    "strengths": ["강점1", "강점2"],
    "improvements": ["개선점1", "개선점2"],
    "detail": "글쓰기 능력에 대한 상세 분석 (3~5문장)"
  },
  "interests": {
    "topics": ["관심주제1", "관심주제2", "관심주제3"],
    "values": ["가치관1", "가치관2"],
    "detail": "관심사와 가치관에 대한 상세 분석 (3~5문장)"
  },
  "summary": "이 학생에 대한 종합 소견 (5~7문장, 교사가 학생을 이해하는 데 도움이 되는 핵심 내용)",
  "guidance": "교사가 이 학생에게 접근할 때 참고할 수 있는 지도 방향 (3~5문장)"
}`;

const OCR_PROMPT = `이 이미지는 초등학생이 손으로 쓴 글입니다.
이미지에서 학생이 쓴 글자를 최대한 정확하게 읽어서 텍스트로 변환해 주세요.

규칙:
- 학생 글씨가 엉망일 수 있으니 문맥을 고려하여 최선의 판단으로 읽어주세요
- 맞춤법이 틀린 것은 학생이 원래 쓴 그대로 유지하세요 (교정하지 마세요)
- 줄바꿈은 원문과 비슷하게 유지하세요
- 읽을 수 없는 글자는 [?]로 표시하세요
- 글 내용만 반환하세요. 설명이나 부연은 절대 붙이지 마세요`;

const C = {
  bg: "#F7F5F0", card: "#FFFFFF", cardAlt: "#FAFAF7",
  ink: "#2C2A25", inkSoft: "#6B6860", inkMuted: "#9E9B93",
  accent: "#D4742C", accentSoft: "#F0DCC8", accentDark: "#B35E1E",
  green: "#3A7D5C", greenSoft: "#DFF0E6",
  blue: "#3B6FA0", blueSoft: "#DDE9F4",
  red: "#C0463A", redSoft: "#F8E0DD",
  yellow: "#C49B1A", yellowSoft: "#FDF3D7",
  purple: "#7B5EA7", purpleSoft: "#EDE5F5",
  border: "#E8E5DE",
};
const font = `'Pretendard Variable', 'Noto Sans KR', -apple-system, sans-serif`;

const S = {
  app: { fontFamily: font, background: C.bg, minHeight: "100vh", color: C.ink, lineHeight: 1.7 },
  header: { background: "linear-gradient(135deg, #2C2A25 0%, #4A4640 100%)", color: "#fff", padding: "28px 32px", position: "relative", overflow: "hidden" },
  headerPattern: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.04, backgroundImage: `repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 12px)` },
  headerTitle: { fontSize: 26, fontWeight: 800, letterSpacing: "-0.02em", margin: 0, position: "relative", zIndex: 1 },
  headerSub: { fontSize: 13, color: "rgba(255,255,255,0.55)", marginTop: 4, position: "relative", zIndex: 1, fontWeight: 400 },
  container: { maxWidth: 1100, margin: "0 auto", padding: "24px 20px" },
  apiBar: { display: "flex", gap: 10, alignItems: "center", marginBottom: 24, background: C.card, borderRadius: 12, padding: "14px 18px", border: `1px solid ${C.border}`, flexWrap: "wrap" },
  apiInput: { flex: 1, minWidth: 180, border: `1px solid ${C.border}`, borderRadius: 8, padding: "10px 14px", fontSize: 13, fontFamily: font, background: C.bg, outline: "none", color: C.ink },
  grid: { display: "grid", gridTemplateColumns: "420px 1fr", gap: 24, alignItems: "start" },
  inputPanel: { background: C.card, borderRadius: 16, border: `1px solid ${C.border}`, padding: "24px", position: "sticky", top: 24 },
  label: { fontSize: 12, fontWeight: 700, color: C.inkSoft, letterSpacing: "0.04em", textTransform: "uppercase", marginBottom: 6, display: "block" },
  nameInput: { width: "100%", border: `1px solid ${C.border}`, borderRadius: 10, padding: "11px 14px", fontSize: 14, fontFamily: font, background: C.bg, outline: "none", color: C.ink, marginBottom: 16, boxSizing: "border-box" },
  textarea: { width: "100%", border: `1px solid ${C.border}`, borderRadius: 10, padding: "14px", fontSize: 14, fontFamily: font, background: C.bg, outline: "none", color: C.ink, resize: "vertical", minHeight: 160, lineHeight: 1.8, boxSizing: "border-box" },
  btnPrimary: { width: "100%", padding: "14px", border: "none", borderRadius: 12, background: `linear-gradient(135deg, ${C.accent}, ${C.accentDark})`, color: "#fff", fontSize: 15, fontWeight: 700, fontFamily: font, cursor: "pointer", marginTop: 16, letterSpacing: "0.01em", boxShadow: "0 2px 8px rgba(212,116,44,0.25)" },
  btnDisabled: { opacity: 0.5, cursor: "not-allowed" },
  resultArea: { minHeight: 400 },
  emptyState: { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", minHeight: 400, color: C.inkMuted, textAlign: "center", padding: 40 },
  sectionCard: { background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: "22px 24px", marginBottom: 16 },
  sectionHeader: { display: "flex", alignItems: "center", gap: 10, marginBottom: 14 },
  sectionIcon: { width: 36, height: 36, borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, flexShrink: 0 },
  sectionTitle: { fontSize: 16, fontWeight: 700, color: C.ink, margin: 0 },
  sectionSub: { fontSize: 12, color: C.inkMuted, margin: 0 },
  tag: { display: "inline-block", padding: "4px 12px", borderRadius: 20, fontSize: 12, fontWeight: 600, marginRight: 6, marginBottom: 6 },
  detailText: { fontSize: 13.5, lineHeight: 1.85, color: C.inkSoft, marginTop: 12, padding: "12px 16px", background: C.cardAlt, borderRadius: 10, borderLeft: `3px solid ${C.border}` },
  summaryCard: { background: "linear-gradient(135deg, #2C2A25 0%, #4A4640 100%)", borderRadius: 14, padding: "24px 28px", marginBottom: 16, color: "#fff", position: "relative", overflow: "hidden" },
  summaryPattern: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, opacity: 0.03, backgroundImage: `repeating-linear-gradient(45deg, #fff 0, #fff 1px, transparent 0, transparent 14px)` },
  historyItem: { display: "flex", alignItems: "center", justifyContent: "space-between", padding: "10px 14px", borderRadius: 10, cursor: "pointer", border: `1px solid transparent`, marginBottom: 4, transition: "all 0.15s" },
  meterTrack: { height: 8, borderRadius: 4, background: C.bg, flex: 1, overflow: "hidden" },
  meterFill: { height: "100%", borderRadius: 4, transition: "width 0.6s ease" },
  cautionBox: { background: C.redSoft, border: `1px solid ${C.red}33`, borderRadius: 10, padding: "12px 16px", marginTop: 12, display: "flex", gap: 10, alignItems: "flex-start" },
  disclaimer: { fontSize: 11, color: C.inkMuted, textAlign: "center", padding: "16px 20px", borderTop: `1px solid ${C.border}`, marginTop: 32, lineHeight: 1.6 },
};

function Meter({ value, max, color }) {
  const pct = Math.min((value / max) * 100, 100);
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 10, marginTop: 8 }}>
      <div style={S.meterTrack}><div style={{ ...S.meterFill, width: `${pct}%`, background: color }} /></div>
      <span style={{ fontSize: 13, fontWeight: 700, color, minWidth: 30 }}>{value}/{max}</span>
    </div>
  );
}
function Tag({ children, bg, color }) {
  return <span style={{ ...S.tag, background: bg, color }}>{children}</span>;
}
function SectionCard({ icon, iconBg, title, subtitle, children }) {
  return (
    <div style={S.sectionCard}>
      <div style={S.sectionHeader}>
        <div style={{ ...S.sectionIcon, background: iconBg }}>{icon}</div>
        <div><p style={S.sectionTitle}>{title}</p><p style={S.sectionSub}>{subtitle}</p></div>
      </div>
      {children}
    </div>
  );
}
function emotionLabel(l) { return { 1: "매우 부정적", 2: "다소 부정적", 3: "보통", 4: "긍정적", 5: "매우 긍정적" }[l] || "보통"; }
function emotionColor(l) { if (l <= 1) return C.red; if (l <= 2) return C.yellow; if (l <= 3) return C.blue; return C.green; }

export default function WritingAnalyzer() {
  const [apiKey, setApiKey] = useState("");
  const [apiSaved, setApiSaved] = useState(false);
  const [studentName, setStudentName] = useState("");
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [ocrLoading, setOcrLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [history, setHistory] = useState([]);
  const [viewingIdx, setViewingIdx] = useState(null);
  const [images, setImages] = useState([]);
  const [ocrDone, setOcrDone] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [inputMode, setInputMode] = useState("image"); // "image" | "text"
  const resultRef = useRef(null);
  const fileRef = useRef(null);
  const cameraRef = useRef(null);

  const handleApiSave = () => { if (apiKey.trim()) setApiSaved(true); };

  const processFiles = (files) => {
    const valid = Array.from(files).filter(f => f.type.startsWith("image/"));
    valid.forEach(file => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const base64 = e.target.result.split(",")[1];
        setImages(prev => [...prev, { file, preview: e.target.result, base64, mime: file.type }]);
      };
      reader.readAsDataURL(file);
    });
    setOcrDone(false);
    setText("");
  };

  const handleDrop = (e) => { e.preventDefault(); setDragOver(false); processFiles(e.dataTransfer.files); };
  const handleFileChange = (e) => { if (e.target.files.length) processFiles(e.target.files); e.target.value = ""; };
  const removeImage = (idx) => {
    setImages(prev => prev.filter((_, i) => i !== idx));
    if (images.length <= 1) { setOcrDone(false); setText(""); }
  };

  const runOCR = async () => {
    if (!images.length) return;
    setOcrLoading(true); setError("");
    try {
      const parts = [{ text: OCR_PROMPT }];
      images.forEach(img => {
        parts.push({ inlineData: { mimeType: img.mime, data: img.base64 } });
      });
      if (images.length > 1) parts.push({ text: "\n위 이미지들을 순서대로 읽어서 하나의 글로 합쳐주세요." });
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ contents: [{ parts }], generationConfig: { temperature: 0.1 } }) }
      );
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err?.error?.message || `OCR 오류 (${res.status})`); }
      const data = await res.json();
      const recognized = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
      if (!recognized.trim()) throw new Error("글자를 인식하지 못했습니다. 더 선명한 사진을 시도해 주세요.");
      setText(recognized.trim());
      setOcrDone(true);
    } catch (e) { setError(e.message); }
    finally { setOcrLoading(false); }
  };

  const analyze = async () => {
    if (!text.trim() || !studentName.trim()) return;
    setLoading(true); setError(""); setResult(null); setViewingIdx(null);
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${apiKey}`,
        { method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            contents: [{ parts: [{ text: `${ANALYSIS_PROMPT}\n\n--- 학생 이름: ${studentName} ---\n--- 학생이 쓴 글 ---\n${text}\n--- 글 끝 ---` }] }],
            generationConfig: { temperature: 0.3, responseMimeType: "application/json" },
          }) }
      );
      if (!res.ok) { const err = await res.json().catch(() => ({})); throw new Error(err?.error?.message || `API 오류 (${res.status})`); }
      const data = await res.json();
      const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) throw new Error("응답이 비어있습니다.");
      const parsed = JSON.parse(raw.replace(/```json|```/g, "").trim());
      setResult(parsed);
      setHistory(prev => [{ name: studentName, text, result: parsed, date: new Date().toLocaleString("ko-KR"), thumb: images[0]?.preview || null }, ...prev]);
      setTimeout(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }), 100);
    } catch (e) { setError(e.message || "분석 중 오류가 발생했습니다."); }
    finally { setLoading(false); }
  };

  const resetInput = () => {
    setImages([]); setText(""); setOcrDone(false); setInputMode("image"); setResult(null); setStudentName(""); setViewingIdx(null); setError("");
  };

  const viewHistory = (idx) => {
    const item = history[idx];
    setResult(item.result); setStudentName(item.name); setText(item.text); setViewingIdx(idx); setOcrDone(true); setImages([]);
  };

  const step = (ocrDone || inputMode === "text") ? 3 : !images.length ? 1 : 2;

  return (
    <div style={S.app}>
      <style>{`
        @keyframes bounce { 0%,80%,100%{transform:translateY(0)} 40%{transform:translateY(-14px)} }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes fadeIn { from{opacity:0;transform:translateY(8px)} to{opacity:1;transform:translateY(0)} }
        .fade-in { animation: fadeIn 0.35s ease forwards; }
        .img-thumb:hover .img-remove { opacity:1 !important; }
        @media (max-width: 860px) { .main-grid { grid-template-columns: 1fr !important; } }
      `}</style>

      <div style={S.header}>
        <div style={S.headerPattern} />
        <h1 style={S.headerTitle}>글마음 글빛</h1>
        <p style={S.headerSub}>손글씨 촬영 → AI 글자 인식 → 심리 · 성격 · 역량 종합 분석 &nbsp;│&nbsp; 교사 전용</p>
      </div>

      <div style={S.container}>
        {!apiSaved ? (
          <div style={S.apiBar}>
            <span style={{ fontSize: 13, color: C.inkSoft, whiteSpace: "nowrap", fontWeight: 600 }}>🔑 Gemini API Key</span>
            <input type="password" placeholder="Gemini API 키를 입력하세요" value={apiKey} onChange={e => setApiKey(e.target.value)} onKeyDown={e => e.key === "Enter" && handleApiSave()} style={S.apiInput} />
            <button onClick={handleApiSave} disabled={!apiKey.trim()} style={{ padding: "10px 20px", border: "none", borderRadius: 8, background: apiKey.trim() ? C.accent : C.border, color: "#fff", fontWeight: 700, fontSize: 13, cursor: apiKey.trim() ? "pointer" : "default", fontFamily: font }}>저장</button>
          </div>
        ) : (
          <div style={{ ...S.apiBar, background: C.greenSoft, border: `1px solid ${C.green}33`, justifyContent: "space-between" }}>
            <span style={{ fontSize: 13, color: C.green, fontWeight: 600 }}>✓ API 키 연결됨</span>
            <button onClick={() => { setApiSaved(false); setApiKey(""); }} style={{ padding: "6px 14px", border: `1px solid ${C.border}`, borderRadius: 6, background: C.card, color: C.inkSoft, fontSize: 12, cursor: "pointer", fontFamily: font }}>변경</button>
          </div>
        )}

        <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 24, flexWrap: "wrap" }}>
          {[
            { n: 1, label: "사진 촬영/첨부", icon: "📷" },
            { n: 2, label: "글자 인식", icon: "🔍" },
            { n: 3, label: "분석하기", icon: "✦" },
          ].map((s, i) => (
            <div key={s.n} style={{ display: "flex", alignItems: "center" }}>
              <div style={{
                display: "flex", alignItems: "center", gap: 8,
                padding: "8px 16px", borderRadius: 20,
                background: step >= s.n ? (step === s.n ? C.accent : C.green) : C.border,
                color: step >= s.n ? "#fff" : C.inkMuted,
                fontSize: 13, fontWeight: step === s.n ? 700 : 500, transition: "all 0.3s",
              }}>
                <span>{s.icon}</span><span>{s.label}</span>
              </div>
              {i < 2 && <div style={{ width: 32, height: 2, background: step > s.n ? C.green : C.border, transition: "background 0.3s" }} />}
            </div>
          ))}
        </div>

        <div className="main-grid" style={S.grid}>
          <div>
            <div style={S.inputPanel}>
              <label style={S.label}>학생 이름</label>
              <input placeholder="예: 김민지" value={studentName} onChange={e => setStudentName(e.target.value)} style={S.nameInput} />

              {inputMode === "image" && (!ocrDone || images.length > 0) && (
                <>
                  <label style={{ ...S.label, marginBottom: 10 }}>① 손글씨 사진</label>
                  <div
                    onDragOver={e => { e.preventDefault(); setDragOver(true); }}
                    onDragLeave={() => setDragOver(false)}
                    onDrop={handleDrop}
                    onClick={() => !images.length && fileRef.current?.click()}
                    style={{
                      border: `2px dashed ${dragOver ? C.accent : C.border}`,
                      borderRadius: 14, padding: images.length ? "12px" : "32px 20px",
                      textAlign: "center", cursor: images.length ? "default" : "pointer",
                      background: dragOver ? C.accentSoft : C.bg,
                      transition: "all 0.2s", minHeight: images.length ? "auto" : 120,
                      display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                    }}
                  >
                    <input ref={fileRef} type="file" accept="image/*" multiple onChange={handleFileChange} style={{ display: "none" }} />
                    <input ref={cameraRef} type="file" accept="image/*" capture="environment" onChange={handleFileChange} style={{ display: "none" }} />
                    {!images.length ? (
                      <>
                        <div style={{ fontSize: 36, marginBottom: 8, opacity: 0.4 }}>📷</div>
                        <p style={{ fontSize: 14, color: C.inkSoft, margin: "0 0 4px 0", fontWeight: 600 }}>사진을 끌어다 놓거나 클릭하세요</p>
                        <p style={{ fontSize: 12, color: C.inkMuted, margin: 0 }}>여러 장도 가능 (앞뒷면 등)</p>
                      </>
                    ) : (
                      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, width: "100%" }}>
                        {images.map((img, i) => (
                          <div key={i} className="img-thumb" style={{ position: "relative", width: 90, height: 90, borderRadius: 10, overflow: "hidden", border: `1px solid ${C.border}` }}>
                            <img src={img.preview} alt="" style={{ width: "100%", height: "100%", objectFit: "cover" }} />
                            <button className="img-remove" onClick={(e) => { e.stopPropagation(); removeImage(i); }}
                              style={{ position: "absolute", top: 4, right: 4, width: 22, height: 22, borderRadius: "50%", background: "rgba(0,0,0,0.6)", color: "#fff", border: "none", fontSize: 12, cursor: "pointer", display: "flex", alignItems: "center", justifyContent: "center", opacity: 0.6, transition: "opacity 0.15s" }}>✕</button>
                          </div>
                        ))}
                        <div onClick={() => fileRef.current?.click()}
                          style={{ width: 90, height: 90, borderRadius: 10, border: `2px dashed ${C.border}`, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24, color: C.inkMuted, cursor: "pointer", background: C.bg }}>+</div>
                      </div>
                    )}
                  </div>

                  <button onClick={() => cameraRef.current?.click()}
                    style={{ width: "100%", padding: "11px", border: `1px solid ${C.border}`, borderRadius: 10, background: C.card, color: C.inkSoft, fontSize: 13, fontWeight: 600, fontFamily: font, cursor: "pointer", marginTop: 10, display: "flex", alignItems: "center", justifyContent: "center", gap: 8 }}>
                    <span style={{ fontSize: 16 }}>📸</span> 카메라로 직접 촬영
                  </button>

                  {images.length > 0 && !ocrDone && (
                    <button onClick={runOCR} disabled={ocrLoading || !apiSaved}
                      style={{ ...S.btnPrimary, background: ocrLoading ? C.border : `linear-gradient(135deg, ${C.blue}, #2A5A85)`, boxShadow: ocrLoading ? "none" : "0 2px 8px rgba(59,111,160,0.25)", ...(ocrLoading || !apiSaved ? S.btnDisabled : {}) }}>
                      {ocrLoading ? <span style={{ animation: "pulse 1.2s infinite" }}>🔍 글자를 인식하는 중...</span> : "🔍 글자 인식하기"}
                    </button>
                  )}

                  {!images.length && !ocrDone && (
                    <div style={{ textAlign: "center", marginTop: 14 }}>
                      <span style={{ fontSize: 12, color: C.inkMuted }}>또는</span>
                      <button onClick={() => setInputMode("text")}
                        style={{ display: "block", width: "100%", padding: "10px", border: `1px solid ${C.border}`, borderRadius: 10, background: "transparent", color: C.inkSoft, fontSize: 13, fontFamily: font, cursor: "pointer", marginTop: 6, fontWeight: 500 }}>
                        ✎ 글을 직접 입력하기
                      </button>
                    </div>
                  )}
                </>
              )}

              {(ocrDone || inputMode === "text") && (
                <div className="fade-in" style={{ marginTop: 20 }}>
                  <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                    <label style={{ ...S.label, margin: 0 }}>{inputMode === "text" ? "학생 글" : "② 인식된 글 (수정 가능)"}</label>
                    {ocrDone && inputMode !== "text" && (
                      <span style={{ fontSize: 11, color: C.green, fontWeight: 600, background: C.greenSoft, padding: "3px 10px", borderRadius: 12 }}>✓ 인식 완료</span>
                    )}
                    {inputMode === "text" && (
                      <button onClick={() => { setInputMode("image"); setText(""); }} style={{ fontSize: 11, color: C.blue, fontWeight: 600, background: C.blueSoft, padding: "3px 10px", borderRadius: 12, border: "none", cursor: "pointer", fontFamily: font }}>← 사진으로 입력</button>
                    )}
                  </div>
                  {ocrDone && inputMode !== "text" && (
                    <div style={{ background: C.yellowSoft, border: `1px solid ${C.yellow}33`, borderRadius: 8, padding: "8px 12px", marginBottom: 8, fontSize: 12, color: C.yellow, fontWeight: 500, display: "flex", alignItems: "center", gap: 6 }}>
                      <span>✏️</span> 잘못 인식된 글자가 있다면 아래에서 직접 수정하세요
                    </div>
                  )}
                  <textarea value={text} onChange={e => setText(e.target.value)}
                    placeholder={inputMode === "text" ? "학생이 쓴 글을 여기에 입력하세요..." : ""}
                    style={{ ...S.textarea, minHeight: 140, background: "#fff", border: `1.5px solid ${inputMode === "text" ? C.blue : C.green}44` }} />
                  <div style={{ textAlign: "right", fontSize: 12, color: C.inkMuted, marginTop: 4 }}>{text.length}자</div>
                </div>
              )}

              {(ocrDone || inputMode === "text") && (
                <button onClick={analyze} disabled={loading || !text.trim() || !studentName.trim() || !apiSaved}
                  style={{ ...S.btnPrimary, ...(loading || !text.trim() || !studentName.trim() || !apiSaved ? S.btnDisabled : {}) }}>
                  {loading ? "분석 중..." : "✦ 글 분석하기"}
                </button>
              )}

              {(images.length > 0 || ocrDone || result || inputMode === "text") && (
                <button onClick={resetInput} style={{ width: "100%", padding: "10px", border: `1px solid ${C.border}`, borderRadius: 10, background: "transparent", color: C.inkMuted, fontSize: 13, fontFamily: font, cursor: "pointer", marginTop: 8 }}>↺ 새 글 분석하기</button>
              )}

              {error && <div style={{ marginTop: 12, padding: "10px 14px", borderRadius: 10, background: C.redSoft, color: C.red, fontSize: 13 }}>{error}</div>}
            </div>

            {history.length > 0 && (
              <div style={{ background: C.card, borderRadius: 14, border: `1px solid ${C.border}`, padding: "18px 20px", marginTop: 16 }}>
                <p style={{ ...S.label, marginBottom: 12 }}>분석 기록 ({history.length}건)</p>
                {history.map((h, i) => (
                  <div key={i} onClick={() => viewHistory(i)} style={{ ...S.historyItem, background: viewingIdx === i ? C.accentSoft : "transparent", borderColor: viewingIdx === i ? C.accent + "44" : "transparent" }}
                    onMouseEnter={e => { if (viewingIdx !== i) e.currentTarget.style.background = C.cardAlt; }}
                    onMouseLeave={e => { if (viewingIdx !== i) e.currentTarget.style.background = "transparent"; }}>
                    <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      {h.thumb && <img src={h.thumb} alt="" style={{ width: 32, height: 32, borderRadius: 6, objectFit: "cover" }} />}
                      <div>
                        <span style={{ fontSize: 14, fontWeight: 600 }}>{h.name}</span>
                        <span style={{ fontSize: 11, color: C.inkMuted, marginLeft: 8 }}>{h.text.slice(0, 16)}...</span>
                      </div>
                    </div>
                    <span style={{ fontSize: 11, color: C.inkMuted }}>{h.date}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Results */}
          <div style={S.resultArea} ref={resultRef}>
            {loading && (
              <div style={{ textAlign: "center", padding: "60px 20px" }}>
                <div style={{ display: "flex", gap: 6, justifyContent: "center", padding: 40 }}>
                  {[0, 1, 2].map(i => <div key={i} style={{ width: 10, height: 10, borderRadius: "50%", background: C.accent, animation: `bounce 1.2s ease-in-out ${i * 0.15}s infinite` }} />)}
                </div>
                <p style={{ color: C.inkSoft, fontSize: 14, marginTop: 16 }}>글을 분석하고 있습니다...</p>
                <p style={{ color: C.inkMuted, fontSize: 12 }}>Gemini 2.0 Flash가 학생의 글을 종합적으로 살펴보는 중이에요</p>
              </div>
            )}

            {!loading && !result && (
              <div style={S.emptyState}>
                <div style={{ fontSize: 56, marginBottom: 16, opacity: 0.3 }}>📝</div>
                <p style={{ fontSize: 16, fontWeight: 600, color: C.inkSoft, marginBottom: 6 }}>학생의 손글씨 사진을 올려주세요</p>
                <p style={{ fontSize: 13, maxWidth: 340, lineHeight: 1.8 }}>
                  ① 사진 촬영 또는 첨부<br />② AI가 손글씨를 텍스트로 변환<br />③ 선생님이 인식 결과 확인 · 수정<br />④ 종합 분석 실행
                </p>
              </div>
            )}

            {!loading && result && (
              <div className="fade-in">
                <div style={S.summaryCard}>
                  <div style={S.summaryPattern} />
                  <div style={{ position: "relative", zIndex: 1 }}>
                    <p style={{ fontSize: 12, opacity: 0.5, fontWeight: 600, letterSpacing: "0.06em", margin: 0, textTransform: "uppercase" }}>종합 소견 — {studentName}</p>
                    <p style={{ fontSize: 14.5, lineHeight: 1.9, marginTop: 12, opacity: 0.92 }}>{result.summary}</p>
                  </div>
                </div>

                <div style={{ ...S.sectionCard, background: C.accentSoft, border: `1px solid ${C.accent}22` }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                    <span style={{ fontSize: 18 }}>💡</span>
                    <span style={{ fontSize: 14, fontWeight: 700, color: C.accentDark }}>지도 방향 제안</span>
                  </div>
                  <p style={{ fontSize: 13.5, lineHeight: 1.85, color: C.ink, margin: 0 }}>{result.guidance}</p>
                </div>

                <SectionCard icon="🧠" iconBg={C.purpleSoft} title="성격 특성" subtitle="글에서 드러나는 성격 유형과 특성">
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
                    <Tag bg={C.purpleSoft} color={C.purple}>{result.personality?.type}</Tag>
                    <span style={{ fontSize: 12, color: C.inkMuted }}>신뢰도</span>
                    <Meter value={result.personality?.confidence} max={5} color={C.purple} />
                  </div>
                  <div style={{ marginTop: 10 }}>{result.personality?.traits?.map((t, i) => <Tag key={i} bg={C.bg} color={C.inkSoft}>{t}</Tag>)}</div>
                  <div style={S.detailText}>{result.personality?.detail}</div>
                </SectionCard>

                <SectionCard icon="💭" iconBg={C.blueSoft} title="심리 · 감정 상태" subtitle="글에서 감지되는 정서와 심리적 신호">
                  <div style={{ display: "flex", alignItems: "center", gap: 12, marginBottom: 10, flexWrap: "wrap" }}>
                    <Tag bg={C.blueSoft} color={C.blue}>{result.emotion?.primary}</Tag>
                    <span style={{ fontSize: 12, color: C.inkMuted }}>{emotionLabel(result.emotion?.level)}</span>
                    <Meter value={result.emotion?.level} max={5} color={emotionColor(result.emotion?.level)} />
                  </div>
                  <div style={{ marginTop: 10 }}>{result.emotion?.keywords?.map((k, i) => <Tag key={i} bg={C.bg} color={C.inkSoft}>{k}</Tag>)}</div>
                  <div style={S.detailText}>{result.emotion?.detail}</div>
                  {result.emotion?.caution && result.emotion.caution !== "null" && (
                    <div style={S.cautionBox}>
                      <span style={{ fontSize: 16 }}>⚠️</span>
                      <div>
                        <p style={{ fontSize: 12, fontWeight: 700, color: C.red, margin: "0 0 4px 0" }}>주의 신호 감지</p>
                        <p style={{ fontSize: 13, color: C.ink, margin: 0, lineHeight: 1.7 }}>{result.emotion.caution}</p>
                      </div>
                    </div>
                  )}
                </SectionCard>

                <SectionCard icon="✍️" iconBg={C.greenSoft} title="글쓰기 능력" subtitle="작문 역량과 표현력 수준">
                  <div style={{ display: "flex", alignItems: "center", gap: 14, marginBottom: 14, flexWrap: "wrap" }}>
                    <div style={{ padding: "6px 18px", borderRadius: 10, background: C.green, color: "#fff", fontSize: 18, fontWeight: 800 }}>{result.writing?.grade}</div>
                    <div style={{ flex: 1, minWidth: 150 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                        <span style={{ fontSize: 12, color: C.inkMuted }}>점수</span>
                        <Meter value={result.writing?.score} max={100} color={C.green} />
                      </div>
                    </div>
                  </div>
                  <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12, marginTop: 10 }}>
                    <div style={{ background: C.greenSoft, borderRadius: 10, padding: "12px 14px" }}>
                      <p style={{ fontSize: 11, fontWeight: 700, color: C.green, margin: "0 0 6px 0" }}>강점</p>
                      {result.writing?.strengths?.map((s, i) => <p key={i} style={{ fontSize: 13, margin: "2px 0", color: C.ink }}>• {s}</p>)}
                    </div>
                    <div style={{ background: C.yellowSoft, borderRadius: 10, padding: "12px 14px" }}>
                      <p style={{ fontSize: 11, fontWeight: 700, color: C.yellow, margin: "0 0 6px 0" }}>개선점</p>
                      {result.writing?.improvements?.map((s, i) => <p key={i} style={{ fontSize: 13, margin: "2px 0", color: C.ink }}>• {s}</p>)}
                    </div>
                  </div>
                  <div style={S.detailText}>{result.writing?.detail}</div>
                </SectionCard>

                <SectionCard icon="🔍" iconBg={C.yellowSoft} title="관심사 · 가치관" subtitle="글에서 엿보이는 관심 분야와 내면의 가치">
                  <div style={{ marginBottom: 8 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: C.inkMuted, margin: "0 0 6px 0" }}>관심 주제</p>
                    {result.interests?.topics?.map((t, i) => <Tag key={i} bg={C.yellowSoft} color={C.yellow}>{t}</Tag>)}
                  </div>
                  <div style={{ marginBottom: 4 }}>
                    <p style={{ fontSize: 11, fontWeight: 700, color: C.inkMuted, margin: "0 0 6px 0" }}>내면의 가치</p>
                    {result.interests?.values?.map((v, i) => <Tag key={i} bg={C.purpleSoft} color={C.purple}>{v}</Tag>)}
                  </div>
                  <div style={S.detailText}>{result.interests?.detail}</div>
                </SectionCard>
              </div>
            )}
          </div>
        </div>

        <div style={S.disclaimer}>
          ⚠ 본 도구는 AI 기반 참고 자료이며, 전문적인 심리 상담이나 임상 진단을 대체할 수 없습니다.<br />
          분석 결과는 학생 이해를 위한 교육적 참고 목적으로만 활용해 주세요.
        </div>
      </div>
    </div>
  );
}
