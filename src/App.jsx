import { useState, useEffect } from "react";
import { db } from "./firebase.js";
import { ref, onValue, set } from "firebase/database";

// ─── Constants ────────────────────────────────────────────────────────────────
const DEFAULT_CLUBS = ["Driver","Mini Driver","5 Wood","Hybrid","5i","6i","7i","8i","9i","PW","UW","54","60","Putter"];
const WEDGE_NAMES   = ["PW","UW","54","60"];
const PAR_OPTIONS   = [3, 4, 5];

const makeHoles = () => Array.from({length:18}, (_,i) => ({
  hole: i+1, par: 4,
  fairwayHit: null, teeAdvanceable: null,
  gir: null, upAndDown: null, inBunker: null,
  putts: "", score: "", approachYardage: "", approachClub: "",
}));

// ─── Firebase helpers ─────────────────────────────────────────────────────────
// All data lives at two paths in Firebase Realtime Database:
//   /tournaments  — array of tournament objects
//   /clubs        — array of club name strings
// Both phones subscribe to the same paths so changes appear on both devices instantly.

function useFirebaseValue(path, defaultValue) {
  const [value, setValue] = useState(defaultValue);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    const dbRef = ref(db, path);
    const unsub = onValue(dbRef, (snapshot) => {
      if (snapshot.exists()) {
        setValue(snapshot.val());
      } else {
        setValue(defaultValue);
      }
      setLoaded(true);
    });
    return () => unsub();
  }, [path]);

  const save = (newValue) => {
    set(ref(db, path), newValue);
  };

  return [value, save, loaded];
}

// ─── Stat calculations ────────────────────────────────────────────────────────
function calcRoundStats(holes, wedgeNames) {
  const wn = wedgeNames || WEDGE_NAMES;
  const played = holes.filter(h => h.score !== "" && h.putts !== "");
  if (!played.length) return null;

  const totalScore = played.reduce((s,h) => s + Number(h.score), 0);
  const totalPar   = played.reduce((s,h) => s + h.par, 0);
  const totalPutts = played.reduce((s,h) => s + Number(h.putts), 0);

  const firHoles = played.filter(h => h.par >= 4 && h.fairwayHit !== null);
  const fairways = firHoles.filter(h => h.fairwayHit === "Y").length;

  const girHoles = played.filter(h => h.gir !== null);
  const girs     = girHoles.filter(h => h.gir === "Y").length;

  const udHoles = played.filter(h => h.upAndDown === "Y" || h.upAndDown === "N");
  const udMade  = udHoles.filter(h => h.upAndDown === "Y").length;

  const missedGIR = played.filter(h => h.gir === "N");
  const scrambled = missedGIR.filter(h => Number(h.score) <= h.par).length;

  const bunkerHoles   = played.filter(h => h.inBunker === "Y" && (h.upAndDown === "Y" || h.upAndDown === "N"));
  const sandSaved     = bunkerHoles.filter(h => h.upAndDown === "Y").length;
  const bunkerAttempts = played.filter(h => h.inBunker === "Y");
  const sandSaveDisplay = bunkerAttempts.length
    ? `${sandSaved}/${bunkerHoles.length || bunkerAttempts.length}`
    : "N/A";
  const sandSavePctVal = bunkerAttempts.length
    ? (bunkerHoles.length ? Math.round(sandSaved / bunkerHoles.length * 100) : 0)
    : null;

  const threePutts = played.filter(h => Number(h.putts) >= 3).length;

  const birdieOpps = played.filter(h => h.gir === "Y");
  const birdies    = birdieOpps.filter(h => Number(h.score) <= h.par - 1).length;

  const par3 = played.filter(h => h.par === 3);
  const par5 = played.filter(h => h.par === 5);
  const avg3 = par3.length ? (par3.reduce((s,h) => s + Number(h.score), 0) / par3.length).toFixed(2) : null;
  const avg5 = par5.length ? (par5.reduce((s,h) => s + Number(h.score), 0) / par5.length).toFixed(2) : null;

  const wedgeHoles = played.filter(h => wn.includes(h.approachClub) && h.putts !== "");
  const wedgeAvg   = wedgeHoles.length
    ? (wedgeHoles.reduce((s,h) => s + 1 + Number(h.putts), 0) / wedgeHoles.length).toFixed(2)
    : null;

  const girHolesData = played.filter(h => h.gir === "Y");
  const pPerGIR = girHolesData.length
    ? (girHolesData.reduce((s,h) => s + Number(h.putts), 0) / girHolesData.length).toFixed(2)
    : null;

  return {
    holesPlayed: played.length, totalScore, totalPar,
    scoreToPar: totalScore - totalPar, totalPutts,
    fir: firHoles.length ? `${fairways}/${firHoles.length}` : "N/A",
    firPct: firHoles.length ? Math.round(fairways / firHoles.length * 100) : null,
    gir: `${girs}/${girHoles.length}`,
    girPct: girHoles.length ? Math.round(girs / girHoles.length * 100) : null,
    upDown: udHoles.length ? `${udMade}/${udHoles.length}` : "N/A",
    upDownPct: udHoles.length ? Math.round(udMade / udHoles.length * 100) : null,
    scrambling: missedGIR.length ? `${scrambled}/${missedGIR.length}` : "N/A",
    scramblingPct: missedGIR.length ? Math.round(scrambled / missedGIR.length * 100) : null,
    sandSave: sandSaveDisplay, sandSavePct: sandSavePctVal,
    threePutts,
    threePuttPct: played.length ? Math.round(threePutts / played.length * 100) : null,
    birdieConversion: birdieOpps.length ? `${birdies}/${birdieOpps.length}` : "N/A",
    birdieConvPct: birdieOpps.length ? Math.round(birdies / birdieOpps.length * 100) : null,
    par3Avg: avg3, par5Avg: avg5, wedgeAvg, pPerGIR,
  };
}

function aggregateStats(rounds, wedgeNames) {
  if (!rounds || !rounds.length) return null;
  return calcRoundStats(rounds.flatMap(r => r.holes), wedgeNames);
}

function scoreColor(score, par) {
  const d = score - par;
  if (d <= -2) return "#f59e0b";
  if (d === -1) return "#22c55e";
  if (d === 0)  return "#94a3b8";
  if (d === 1)  return "#f97316";
  return "#ef4444";
}

// ─── CSV Export ───────────────────────────────────────────────────────────────
function exportCSV(rounds, filename) {
  if (!rounds || !rounds.length) return;
  const summaryHeader = ["Date","Tournament","Course","Rating","Yardage","Score","Score to Par","Putts","FIR","GIR","Up&Down","Scrambling%","Sand Saves","3-Putts","Birdie Conv.","Par3 Avg","Par5 Avg","Wedge Avg","Putts/GIR"];
  const summaryRows = rounds.map(r => {
    const s = calcRoundStats(r.holes, null);
    if (!s) return [r.date, r.tournamentName||"", r.course, r.courseRating, r.yardage, ...Array(14).fill("")];
    return [r.date, r.tournamentName||"", r.course, r.courseRating, r.yardage,
      s.totalScore, s.scoreToPar===0?"E":s.scoreToPar>0?"+"+s.scoreToPar:s.scoreToPar,
      s.totalPutts, s.fir, s.gir, s.upDown,
      s.scramblingPct!=null?s.scramblingPct+"%":"N/A",
      s.sandSave, s.threePutts, s.birdieConversion,
      s.par3Avg||"", s.par5Avg||"", s.wedgeAvg||"", s.pPerGIR||""];
  });
  const holeHeader = ["Date","Tournament","Course","Hole","Par","Score","Score to Par","Putts","Fairway Hit","Tee Advanceable","GIR","Up & Down","From Bunker","Approach Yardage","Approach Club"];
  const holeRows = rounds.flatMap(r =>
    r.holes.filter(h => h.score !== "").map(h => [
      r.date, r.tournamentName||"", r.course, h.hole, h.par, h.score,
      Number(h.score)-h.par, h.putts,
      h.par >= 4 ? (h.fairwayHit||"") : "N/A",
      h.par >= 4 && h.fairwayHit === "N" ? (h.teeAdvanceable||"") : "N/A",
      h.gir||"", h.upAndDown||"", h.inBunker||"",
      h.approachYardage||"", h.approachClub||""])
  );
  const esc = v => `"${String(v).replace(/"/g,'""')}"`;
  const toCSV = (hdr, rows) => [hdr,...rows].map(r=>r.map(esc).join(",")).join("\n");
  const content = "ROUND SUMMARIES\n" + toCSV(summaryHeader, summaryRows) + "\n\nHOLE-BY-HOLE DETAIL\n" + toCSV(holeHeader, holeRows);
  const blob = new Blob([content], {type:"text/csv"});
  const url  = URL.createObjectURL(blob);
  const a    = document.createElement("a");
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
}

// ─── Shared styles ────────────────────────────────────────────────────────────
const st = {
  primaryBtn:   {background:"#4ade80",color:"#0a0f0a",border:"none",borderRadius:10,padding:"12px 20px",fontFamily:"'DM Mono',monospace",fontSize:13,fontWeight:700,cursor:"pointer"},
  secondaryBtn: {background:"transparent",color:"#4ade80",border:"1px solid #1e3a1e",borderRadius:10,padding:"12px 20px",fontFamily:"'DM Mono',monospace",fontSize:13,fontWeight:600,cursor:"pointer"},
  smallGreen:   {background:"#4ade80",color:"#0a0f0a",border:"none",borderRadius:8,padding:"8px 14px",fontFamily:"'DM Mono',monospace",fontSize:11,fontWeight:700,cursor:"pointer"},
  backBtn:      {background:"#1e3a1e",color:"#4ade80",border:"none",borderRadius:10,padding:"10px 14px",fontFamily:"'DM Mono',monospace",fontSize:16,cursor:"pointer"},
  input:        {background:"#1a2a1a",border:"1px solid #2d4a2d",borderRadius:10,padding:"10px 12px",color:"#f0fdf4",fontFamily:"'DM Mono',monospace",fontSize:13,width:"100%",boxSizing:"border-box",outline:"none"},
  label:        {color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:1.5,textTransform:"uppercase"},
  fieldRow:     {display:"flex",justifyContent:"space-between",alignItems:"center",padding:"11px 0",borderBottom:"1px solid #1a2a1a"},
  fieldLabel:   {color:"#94a3b8",fontFamily:"'DM Mono',monospace",fontSize:12,flex:1,paddingRight:8},
  th:           {padding:"6px 7px",textAlign:"center",borderBottom:"1px solid #1e3a1e",whiteSpace:"nowrap"},
};

// ─── Stat tips ────────────────────────────────────────────────────────────────
const STAT_TIPS = {
  "Score to Par": "Total strokes minus total par for all holes played.",
  "Total Putts":  "Sum of all putts across all holes played.",
  "Fairways":     "Par 4s and 5s where the tee shot landed in the fairway.",
  "GIR":          "Holes where the green was reached in regulation (par minus 2 putts allowed).",
  "Up & Down":    "Of all missed greens, how often she holed out in exactly 2 shots (chip/pitch + putt). Strict short game execution.",
  "Scrambling":   "Of all missed greens, how often she made par or better regardless of how many shots it took. Broader recovery measure — always ≥ Up & Down %.",
  "Sand Saves":   "Of bunker shots after a missed green, how often she still made up & down. Automatically counted when From Bunker = Yes and Up & Down = Yes.",
  "3-Putt %":     "% of holes where she took 3 or more putts. Lower is better.",
  "Birdie Conv.": "Of all greens hit in regulation, how often she converted to birdie or better.",
  "Putts / GIR":  "Average putts per hole when she hits the green in regulation. Measures putting quality on makeable holes.",
  "Par 3 Avg":    "Average score on par 3 holes.",
  "Par 5 Avg":    "Average score on par 5 holes.",
  "Wedge Avg":    "Average shots to hole out starting from the wedge approach (1 wedge shot + putts). Lower than 3.0 is strong.",
};

// ─── UI Components ────────────────────────────────────────────────────────────
function StatCard({label, value, sub, tip}) {
  const [showTip, setShowTip] = useState(false);
  return (
    <div style={{background:"#0f1a0f",border:"1px solid #1e3a1e",borderRadius:12,padding:"14px 16px",flex:1,minWidth:130,position:"relative"}}>
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:4}}>
        <div style={{color:"#4ade80",fontSize:10,fontFamily:"'DM Mono',monospace",letterSpacing:2,textTransform:"uppercase"}}>{label}</div>
        {tip && (
          <button onClick={()=>setShowTip(v=>!v)}
            style={{background:"#1e3a1e",border:"none",borderRadius:"50%",width:16,height:16,color:"#6b7280",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:9,lineHeight:"16px",padding:0,flexShrink:0,marginLeft:4}}>
            ?
          </button>
        )}
      </div>
      {showTip && (
        <div style={{position:"absolute",top:36,left:0,right:0,zIndex:10,background:"#1a2a1a",border:"1px solid #2d4a2d",borderRadius:10,padding:"10px 12px",color:"#94a3b8",fontFamily:"'DM Mono',monospace",fontSize:11,lineHeight:1.5}}>
          {tip}
          <button onClick={()=>setShowTip(false)} style={{display:"block",marginTop:6,background:"none",border:"none",color:"#4ade80",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:10,padding:0}}>close</button>
        </div>
      )}
      <div style={{color:"#f0fdf4",fontSize:26,fontWeight:700,fontFamily:"'Playfair Display',serif",lineHeight:1}}>
        {value ?? <span style={{opacity:.3}}>—</span>}
      </div>
      {sub && <div style={{color:"#6b7280",fontSize:11,marginTop:4,fontFamily:"'DM Mono',monospace"}}>{sub}</div>}
    </div>
  );
}

function StatGrid({stats}) {
  const s = stats;
  const rows = [
    [["Score to Par", s.scoreToPar===0?"E":s.scoreToPar>0?"+"+s.scoreToPar:s.scoreToPar, `${s.totalScore} strokes`],
     ["Total Putts",  s.totalPutts, `${s.holesPlayed} holes`]],
    [["Fairways", s.firPct!=null?s.firPct+"%":s.fir, s.firPct!=null?s.fir:null],
     ["GIR",      s.girPct!=null?s.girPct+"%":s.gir, s.girPct!=null?s.gir:null]],
    [["Up & Down",  s.upDownPct!=null?s.upDownPct+"%":s.upDown, s.upDownPct!=null?s.upDown:null],
     ["Scrambling", s.scramblingPct!=null?s.scramblingPct+"%":s.scrambling, s.scramblingPct!=null?s.scrambling:null]],
    [["Sand Saves", s.sandSavePct!=null?s.sandSavePct+"%":s.sandSave, s.sandSavePct!=null?s.sandSave:null],
     ["3-Putt %",  s.threePuttPct!=null?s.threePuttPct+"%":"—", `${s.threePutts} holes`]],
    [["Birdie Conv.", s.birdieConvPct!=null?s.birdieConvPct+"%":s.birdieConversion, s.birdieConvPct!=null?s.birdieConversion:null],
     ["Putts / GIR", s.pPerGIR||"—", null]],
    [["Par 3 Avg", s.par3Avg||"—", null],
     ["Par 5 Avg", s.par5Avg||"—", null]],
    [["Wedge Avg", s.wedgeAvg||"—", "shots from wedge to hole"]],
  ];
  return (
    <div style={{display:"flex",flexDirection:"column",gap:10}}>
      {rows.map((row,i) => (
        <div key={i} style={{display:"flex",gap:10}}>
          {row.map(([label,value,sub]) => <StatCard key={label} label={label} value={value} sub={sub} tip={STAT_TIPS[label]}/>)}
        </div>
      ))}
    </div>
  );
}

function ToggleBtn({options, value, onChange}) {
  return (
    <div style={{display:"flex",gap:4}}>
      {options.map(o => (
        <button key={String(o.val)} onClick={()=>onChange(o.val)}
          style={{padding:"7px 11px",borderRadius:8,border:"none",cursor:"pointer",
            fontFamily:"'DM Mono',monospace",fontSize:13,fontWeight:600,
            background: value===o.val ? "#4ade80" : "#1e3a1e",
            color:       value===o.val ? "#0a0f0a" : "#4ade80",
            transition:"all .15s"}}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

// ─── Settings Screen ──────────────────────────────────────────────────────────
function SettingsScreen({clubs, onSave, onBack}) {
  const [list, setList] = useState([...clubs]);
  const [newClub, setNewClub] = useState("");
  const remove = i => setList(l => l.filter((_,idx) => idx!==i));
  const add = () => {
    const t = newClub.trim();
    if (t && !list.includes(t)) { setList(l=>[...l,t]); setNewClub(""); }
  };
  return (
    <div style={{padding:"0 0 80px"}}>
      <div style={{padding:"20px 20px 0",display:"flex",alignItems:"center",gap:12}}>
        <button onClick={()=>{ onSave(list); onBack(); }} style={st.backBtn}>←</button>
        <h2 style={{margin:0,fontFamily:"'Playfair Display',serif",fontSize:22,color:"#f0fdf4"}}>Club Settings</h2>
      </div>
      <div style={{padding:"20px"}}>
        <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:12}}>HER BAG — tap × to remove</div>
        <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:20}}>
          {list.map((c,i) => (
            <div key={i} style={{display:"flex",alignItems:"center",gap:6,background:"#1e3a1e",borderRadius:8,padding:"6px 10px"}}>
              <span style={{color:"#f0fdf4",fontFamily:"'DM Mono',monospace",fontSize:13}}>{c}</span>
              <button onClick={()=>remove(i)} style={{background:"none",border:"none",color:"#ef4444",cursor:"pointer",padding:0,fontSize:14,lineHeight:1}}>×</button>
            </div>
          ))}
        </div>
        <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:8}}>ADD A CLUB</div>
        <div style={{display:"flex",gap:8}}>
          <input style={{...st.input,flex:1}} value={newClub} onChange={e=>setNewClub(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&add()} placeholder="e.g. 3 Wood"/>
          <button onClick={add} style={st.smallGreen}>Add</button>
        </div>
        <div style={{color:"#4b5563",fontFamily:"'DM Mono',monospace",fontSize:11,marginTop:10}}>
          Clubs containing PW, UW, 54, or 60 count as wedges for wedge scoring stats.
        </div>
        <button onClick={()=>{ onSave(list); onBack(); }} style={{...st.primaryBtn,width:"100%",marginTop:24}}>Save Changes</button>
      </div>
    </div>
  );
}

// ─── Home Screen ──────────────────────────────────────────────────────────────
function HomeScreen({tournaments, onNewTournament, onOpenTournament, onStats, onSettings}) {
  return (
    <div style={{padding:"0 0 80px"}}>
      <div style={{padding:"32px 20px 16px",display:"flex",justifyContent:"space-between",alignItems:"flex-end"}}>
        <div>
          <div style={{color:"#4ade80",fontFamily:"'DM Mono',monospace",fontSize:11,letterSpacing:3,textTransform:"uppercase",marginBottom:4}}>Junior Golf</div>
          <h1 style={{margin:0,fontFamily:"'Playfair Display',serif",fontSize:34,color:"#f0fdf4",lineHeight:1.1}}>Performance<br/>Tracker</h1>
        </div>
        <button onClick={onSettings} style={{background:"#1e3a1e",border:"none",borderRadius:10,padding:"10px 14px",color:"#4ade80",cursor:"pointer",fontFamily:"'DM Mono',monospace",fontSize:12}}>⚙ Clubs</button>
      </div>
      <div style={{padding:"0 20px",display:"flex",gap:10,marginBottom:24}}>
        <button onClick={onNewTournament} style={{...st.primaryBtn,flex:1}}>+ New Tournament</button>
        <button onClick={onStats} style={st.secondaryBtn}>All Stats</button>
      </div>
      <div style={{padding:"0 20px"}}>
        <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,textTransform:"uppercase",marginBottom:12}}>Tournaments</div>
        {(!tournaments || tournaments.length===0) && (
          <div style={{color:"#374151",fontFamily:"'DM Mono',monospace",fontSize:13,textAlign:"center",padding:"40px 0"}}>No rounds yet. Add your first tournament.</div>
        )}
        {tournaments && [...tournaments].reverse().map(t => (
          <div key={t.id} onClick={()=>onOpenTournament(t.id)}
            style={{background:"#0f1a0f",border:"1px solid #1e3a1e",borderRadius:14,padding:"16px",marginBottom:10,cursor:"pointer"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start"}}>
              <div>
                <div style={{color:"#f0fdf4",fontFamily:"'Playfair Display',serif",fontSize:18,fontWeight:700}}>{t.name}</div>
                <div style={{color:"#4ade80",fontFamily:"'DM Mono',monospace",fontSize:11,marginTop:2}}>{t.rounds?.length||0} round{(t.rounds?.length||0)!==1?"s":""}</div>
              </div>
              <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:11}}>{t.rounds?.[0]?.date||""}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Tournament Screen ────────────────────────────────────────────────────────
function TournamentScreen({tournament, wedgeNames, onBack, onAddRound, onOpenRound, onDelete}) {
  const stats = aggregateStats(tournament.rounds||[], wedgeNames);
  const handleExport = () => {
    const rounds = (tournament.rounds||[]).map(r => ({...r, tournamentName: tournament.name}));
    exportCSV(rounds, `${tournament.name.replace(/\s+/g,"_")}.csv`);
  };
  return (
    <div style={{padding:"0 0 80px"}}>
      <div style={{padding:"20px 20px 0",display:"flex",alignItems:"center",gap:12}}>
        <button onClick={onBack} style={st.backBtn}>←</button>
        <div style={{flex:1}}>
          <div style={{color:"#4ade80",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2}}>TOURNAMENT</div>
          <h2 style={{margin:0,fontFamily:"'Playfair Display',serif",fontSize:22,color:"#f0fdf4"}}>{tournament.name}</h2>
        </div>
        {(tournament.rounds?.length||0) > 0 && <button onClick={handleExport} style={st.smallGreen}>↓ Export</button>}
      </div>
      {stats && (
        <div style={{padding:"16px 20px 0"}}>
          <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:10}}>TOURNAMENT STATS</div>
          <StatGrid stats={stats}/>
        </div>
      )}
      <div style={{padding:"20px 20px 0",display:"flex",justifyContent:"space-between",alignItems:"center"}}>
        <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2}}>ROUNDS</div>
        <button onClick={onAddRound} style={st.smallGreen}>+ Add Round</button>
      </div>
      <div style={{padding:"10px 20px"}}>
        {(!tournament.rounds||tournament.rounds.length===0) && (
          <div style={{color:"#374151",fontFamily:"'DM Mono',monospace",fontSize:13,textAlign:"center",padding:"30px 0"}}>No rounds yet.</div>
        )}
        {tournament.rounds?.map((r,i) => {
          const s = calcRoundStats(r.holes, wedgeNames);
          return (
            <div key={r.id} onClick={()=>onOpenRound(r.id)}
              style={{background:"#0f1a0f",border:"1px solid #1e3a1e",borderRadius:14,padding:"16px",marginBottom:10,cursor:"pointer"}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div>
                  <div style={{color:"#f0fdf4",fontFamily:"'Playfair Display',serif",fontSize:17,fontWeight:700}}>{r.course||"Round "+(i+1)}</div>
                  <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:11,marginTop:2}}>{r.date} • {r.yardage||"—"} yds</div>
                </div>
                {s && (
                  <div style={{textAlign:"right"}}>
                    <div style={{color: s.scoreToPar<0?"#4ade80":s.scoreToPar===0?"#94a3b8":"#f97316",fontFamily:"'Playfair Display',serif",fontSize:24,fontWeight:700}}>
                      {s.scoreToPar===0?"E":s.scoreToPar>0?"+"+s.scoreToPar:s.scoreToPar}
                    </div>
                    <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:11}}>{s.totalScore}</div>
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div style={{padding:"0 20px"}}>
        <button onClick={onDelete} style={{...st.secondaryBtn,color:"#ef4444",borderColor:"#7f1d1d",width:"100%"}}>Delete Tournament</button>
      </div>
    </div>
  );
}

// ─── Scorecard View ───────────────────────────────────────────────────────────
function ScorecardView({holes}) {
  const renderGroup = (hs, label) => (
    <div style={{marginBottom:16}}>
      <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:6,padding:"0 4px"}}>{label}</div>
      <div style={{overflowX:"auto"}}>
        <table style={{width:"100%",borderCollapse:"collapse",fontFamily:"'DM Mono',monospace",fontSize:12}}>
          <thead>
            <tr style={{color:"#4ade80"}}>
              <td style={st.th}>Hole</td>{hs.map(h=><td key={h.hole} style={st.th}>{h.hole}</td>)}<td style={st.th}>TOT</td>
            </tr>
            <tr style={{color:"#6b7280"}}>
              <td style={st.th}>Par</td>{hs.map(h=><td key={h.hole} style={st.th}>{h.par}</td>)}<td style={st.th}>{hs.reduce((s,h)=>s+h.par,0)}</td>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td style={{...st.th,color:"#f0fdf4"}}>Score</td>
              {hs.map(h=>{const sc=h.score!==""?Number(h.score):null;return<td key={h.hole} style={{...st.th,color:sc!==null?scoreColor(sc,h.par):"#374151",fontWeight:700}}>{sc??"-"}</td>;})}
              <td style={{...st.th,color:"#f0fdf4",fontWeight:700}}>{hs.some(h=>h.score!=="") ? hs.reduce((s,h)=>h.score!==""?s+Number(h.score):s,0) : "-"}</td>
            </tr>
            <tr>
              <td style={{...st.th,color:"#94a3b8"}}>Putts</td>
              {hs.map(h=><td key={h.hole} style={{...st.th,color:Number(h.putts)>=3?"#ef4444":"#94a3b8"}}>{h.putts||"-"}</td>)}
              <td style={{...st.th,color:"#94a3b8"}}>{hs.some(h=>h.putts!=="") ? hs.reduce((s,h)=>h.putts!==""?s+Number(h.putts):s,0) : "-"}</td>
            </tr>
            <tr>
              <td style={{...st.th,color:"#4ade80",fontSize:10}}>GIR</td>
              {hs.map(h=><td key={h.hole} style={{...st.th,color:h.gir==="Y"?"#4ade80":h.gir==="N"?"#ef4444":"#374151"}}>{h.gir||"-"}</td>)}
              <td style={{...st.th,color:"#4ade80"}}>{hs.filter(h=>h.gir==="Y").length}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  );
  return <div style={{padding:"0 12px"}}>{renderGroup(holes.slice(0,9),"FRONT NINE")}{renderGroup(holes.slice(9,18),"BACK NINE")}</div>;
}

// ─── Round Screen ─────────────────────────────────────────────────────────────
function RoundScreen({round, tournamentName, clubs, wedgeNames, isInherited, onBack, onSave, onDelete}) {
  const [info, setInfo] = useState({
    course:       round.course       || "",
    date:         round.date         || new Date().toISOString().slice(0,10),
    courseRating: round.courseRating || "",
    yardage:      round.yardage      || "",
    coursePar:    round.coursePar    || "",
  });
  const [holes, setHoles]         = useState(round.holes || makeHoles());
  const [activeHole, setActiveHole] = useState(0);
  const [view, setView]           = useState("entry");

  const upd = (field, val) => setHoles(hs => {
    const n = [...hs]; n[activeHole] = {...n[activeHole], [field]: val}; return n;
  });
  const handleSave = () => onSave({...round, ...info, holes});
  const h     = holes[activeHole];
  const stats = calcRoundStats(holes, wedgeNames);

  return (
    <div style={{padding:"0 0 80px"}}>
      <div style={{padding:"20px 20px 0",display:"flex",alignItems:"center",gap:12}}>
        <button onClick={()=>{ handleSave(); onBack(); }} style={st.backBtn}>←</button>
        <div style={{flex:1}}>
          <div style={{color:"#4ade80",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2}}>{tournamentName}</div>
          <h2 style={{margin:0,fontFamily:"'Playfair Display',serif",fontSize:20,color:"#f0fdf4"}}>{info.course||"New Round"}</h2>
        </div>
        <button onClick={handleSave} style={st.smallGreen}>Save</button>
      </div>

      <div style={{padding:"14px 20px",display:"flex",gap:6}}>
        {["entry","scorecard","stats"].map(v => (
          <button key={v} onClick={()=>setView(v)}
            style={{flex:1,padding:"8px 0",borderRadius:8,border:"none",cursor:"pointer",
              fontFamily:"'DM Mono',monospace",fontSize:11,textTransform:"uppercase",letterSpacing:1,
              background:view===v?"#4ade80":"#1e3a1e",color:view===v?"#0a0f0a":"#4ade80"}}>
            {v}
          </button>
        ))}
      </div>

      {isInherited && view==="entry" && (
        <div style={{margin:"0 20px 4px",padding:"8px 12px",background:"#0f2a1a",border:"1px solid #14532d",borderRadius:10,fontFamily:"'DM Mono',monospace",fontSize:11,color:"#4ade80"}}>
          ✓ Course info carried over — just update the date if needed
        </div>
      )}

      {view==="entry" && (
        <div>
          <div style={{padding:"0 20px 14px",display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[["Course","text","course"],["Date","date","date"],["Rating","text","courseRating"],["Yardage","number","yardage"]].map(([label,type,field]) => (
              <div key={field} style={{display:"flex",flexDirection:"column",gap:4}}>
                <label style={st.label}>{label}</label>
                <input style={st.input} type={type} value={info[field]} placeholder=""
                  onChange={e=>setInfo(x=>({...x,[field]:e.target.value}))}/>
              </div>
            ))}
          </div>

          <div style={{padding:"0 20px 10px"}}>
            <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:8}}>SELECT HOLE</div>
            <div style={{display:"flex",gap:4,flexWrap:"wrap"}}>
              {holes.map((h2,i) => {
                const filled = h2.score!==""&&h2.putts!=="";
                return (
                  <button key={i} onClick={()=>setActiveHole(i)}
                    style={{width:36,height:36,borderRadius:8,border:"none",cursor:"pointer",
                      fontFamily:"'DM Mono',monospace",fontSize:12,fontWeight:700,
                      background: activeHole===i ? "#4ade80" : filled ? scoreColor(Number(h2.score),h2.par) : "#1e3a1e",
                      color: activeHole===i ? "#0a0f0a" : filled ? "#fff" : "#4ade80"}}>
                    {i+1}
                  </button>
                );
              })}
            </div>
          </div>

          <div style={{padding:"12px",margin:"0 12px",background:"#0a0f0a",borderRadius:16,border:"1px solid #1e3a1e"}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
              <div style={{color:"#f0fdf4",fontFamily:"'Playfair Display',serif",fontSize:22,fontWeight:700}}>Hole {h.hole}</div>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:11}}>Par</span>
                <ToggleBtn options={PAR_OPTIONS.map(p=>({val:p,label:String(p)}))} value={h.par} onChange={v=>upd("par",v)}/>
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:14}}>
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                <label style={st.label}>Score</label>
                <input style={{...st.input,fontSize:26,textAlign:"center",height:54,color:h.score!==""?scoreColor(Number(h.score),h.par):"#f0fdf4"}}
                  type="number" value={h.score} onChange={e=>upd("score",e.target.value)} placeholder=""/>
              </div>
              <div style={{display:"flex",flexDirection:"column",gap:4}}>
                <label style={st.label}>Putts</label>
                <input style={{...st.input,fontSize:26,textAlign:"center",height:54}}
                  type="number" value={h.putts} onChange={e=>upd("putts",e.target.value)} placeholder=""/>
              </div>
            </div>

            {h.par >= 4 && (
              <div style={st.fieldRow}>
                <span style={st.fieldLabel}>Fairway Hit</span>
                <ToggleBtn options={[{val:"Y",label:"Yes"},{val:"N",label:"No"}]} value={h.fairwayHit} onChange={v=>upd("fairwayHit",v)}/>
              </div>
            )}

            {h.par >= 4 && h.fairwayHit === "N" && (
              <div style={st.fieldRow}>
                <span style={st.fieldLabel}>Tee Shot Advanceable</span>
                <ToggleBtn options={[{val:"Y",label:"Yes"},{val:"N",label:"No"}]} value={h.teeAdvanceable} onChange={v=>upd("teeAdvanceable",v)}/>
              </div>
            )}

            <div style={st.fieldRow}>
              <span style={st.fieldLabel}>Green in Regulation</span>
              <ToggleBtn options={[{val:"Y",label:"Yes"},{val:"N",label:"No"}]} value={h.gir} onChange={v=>{
                if (v==="Y") {
                  setHoles(hs=>{const n=[...hs];n[activeHole]={...n[activeHole],gir:"Y",upAndDown:null,inBunker:null};return n;});
                } else { upd("gir",v); }
              }}/>
            </div>

            {h.gir==="N" && (
              <div style={st.fieldRow}>
                <span style={st.fieldLabel}>Up & Down</span>
                <ToggleBtn options={[{val:"Y",label:"Yes"},{val:"N",label:"No"},{val:"NA",label:"N/A"}]} value={h.upAndDown} onChange={v=>upd("upAndDown",v)}/>
              </div>
            )}

            {h.gir==="N" && (
              <div style={st.fieldRow}>
                <span style={st.fieldLabel}>From Bunker?</span>
                <ToggleBtn options={[{val:"Y",label:"Yes"},{val:"N",label:"No"}]} value={h.inBunker} onChange={v=>upd("inBunker",v)}/>
              </div>
            )}

            <div style={{marginTop:14}}>
              <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:8}}>
                {h.par===3 ? "TEE SHOT (APPROACH)" : "APPROACH SHOT"}
              </div>
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  <label style={st.label}>Yardage</label>
                  <input style={st.input} type="number" value={h.approachYardage} placeholder=""
                    onChange={e=>upd("approachYardage",e.target.value)}/>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:4}}>
                  <label style={st.label}>Club</label>
                  <select style={{...st.input,appearance:"none"}} value={h.approachClub}
                    onChange={e=>upd("approachClub",e.target.value)}>
                    <option value="">— select —</option>
                    {clubs.map(c=><option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            </div>

            <div style={{display:"flex",gap:8,marginTop:16}}>
              {activeHole>0  && <button onClick={()=>setActiveHole(a=>a-1)} style={{...st.secondaryBtn,flex:1}}>← Prev</button>}
              {activeHole<17 && <button onClick={()=>setActiveHole(a=>a+1)} style={{...st.primaryBtn,flex:1}}>Next →</button>}
            </div>
          </div>
        </div>
      )}

      {view==="scorecard" && <ScorecardView holes={holes}/>}

      {view==="stats" && (
        stats
          ? <div style={{padding:"0 20px"}}><div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:10,letterSpacing:2,marginBottom:12}}>ROUND STATS</div><StatGrid stats={stats}/></div>
          : <div style={{color:"#374151",fontFamily:"'DM Mono',monospace",fontSize:13,textAlign:"center",padding:"40px 20px"}}>Enter hole data to see stats.</div>
      )}

      <div style={{padding:"20px 20px 0"}}>
        <button onClick={()=>{ if(window.confirm("Delete this round?")) onDelete(); }}
          style={{...st.secondaryBtn,color:"#ef4444",borderColor:"#7f1d1d",width:"100%"}}>Delete Round</button>
      </div>
    </div>
  );
}

// ─── Global Stats Screen ──────────────────────────────────────────────────────
function GlobalStatsScreen({tournaments, wedgeNames, onBack}) {
  const [range, setRange]       = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo]     = useState("");

  const allRounds = (tournaments||[]).flatMap(t => (t.rounds||[]).map(r => ({...r, tournamentName: t.name})));
  const filtered  = allRounds.filter(r => {
    if (range==="last5")  return allRounds.indexOf(r) >= allRounds.length - 5;
    if (range==="custom" && dateFrom && dateTo) return r.date >= dateFrom && r.date <= dateTo;
    return true;
  });
  const stats = aggregateStats(filtered, wedgeNames);
  const handleExport = () => {
    const label = range==="custom" ? `${dateFrom}_to_${dateTo}` : range==="last5" ? "last5rounds" : "all_rounds";
    exportCSV(filtered, `golf_stats_${label}.csv`);
  };

  return (
    <div style={{padding:"0 0 80px"}}>
      <div style={{padding:"20px 20px 0",display:"flex",alignItems:"center",gap:12}}>
        <button onClick={onBack} style={st.backBtn}>←</button>
        <h2 style={{margin:0,fontFamily:"'Playfair Display',serif",fontSize:22,color:"#f0fdf4",flex:1}}>All Stats</h2>
        {filtered.length > 0 && <button onClick={handleExport} style={st.smallGreen}>↓ Export</button>}
      </div>
      <div style={{padding:"14px 20px"}}>
        <div style={{display:"flex",gap:6,marginBottom:12}}>
          {[{v:"all",l:"All"},{v:"last5",l:"Last 5"},{v:"custom",l:"Custom"}].map(o => (
            <button key={o.v} onClick={()=>setRange(o.v)}
              style={{flex:1,padding:"8px 0",borderRadius:8,border:"none",cursor:"pointer",
                fontFamily:"'DM Mono',monospace",fontSize:11,textTransform:"uppercase",
                background:range===o.v?"#4ade80":"#1e3a1e",color:range===o.v?"#0a0f0a":"#4ade80"}}>
              {o.l}
            </button>
          ))}
        </div>
        {range==="custom" && (
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8,marginBottom:12}}>
            <div style={{display:"flex",flexDirection:"column",gap:4}}><label style={st.label}>From</label><input style={st.input} type="date" value={dateFrom} onChange={e=>setDateFrom(e.target.value)}/></div>
            <div style={{display:"flex",flexDirection:"column",gap:4}}><label style={st.label}>To</label><input style={st.input} type="date" value={dateTo} onChange={e=>setDateTo(e.target.value)}/></div>
          </div>
        )}
        <div style={{color:"#6b7280",fontFamily:"'DM Mono',monospace",fontSize:11,marginBottom:12}}>{filtered.length} round{filtered.length!==1?"s":""} selected</div>
        {stats
          ? <StatGrid stats={stats}/>
          : <div style={{color:"#374151",fontFamily:"'DM Mono',monospace",fontSize:13,textAlign:"center",padding:"40px 0"}}>No round data yet.</div>
        }
      </div>
    </div>
  );
}

// ─── New Tournament Modal ─────────────────────────────────────────────────────
function NewTournamentModal({onSave, onCancel}) {
  const [name, setName] = useState("");
  return (
    <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,.75)",display:"flex",alignItems:"flex-end",zIndex:100}}>
      <div style={{background:"#0f1a0f",borderRadius:"20px 20px 0 0",padding:24,width:"100%",border:"1px solid #1e3a1e"}}>
        <div style={{color:"#f0fdf4",fontFamily:"'Playfair Display',serif",fontSize:22,marginBottom:16}}>New Tournament</div>
        <div style={{display:"flex",flexDirection:"column",gap:4}}>
          <label style={st.label}>Tournament / Event Name</label>
          <input style={{...st.input,fontSize:16}} value={name}
            onChange={e=>setName(e.target.value)}
            onKeyDown={e=>e.key==="Enter"&&name.trim()&&onSave(name.trim())}
            placeholder="" autoFocus/>
        </div>
        <div style={{display:"flex",gap:10,marginTop:16}}>
          <button onClick={onCancel} style={{...st.secondaryBtn,flex:1}}>Cancel</button>
          <button onClick={()=>name.trim()&&onSave(name.trim())} style={{...st.primaryBtn,flex:1}}>Create</button>
        </div>
      </div>
    </div>
  );
}

// ─── Root App ─────────────────────────────────────────────────────────────────
export default function App() {
  // All state syncs live with Firebase — changes on one phone appear on the other instantly
  const [tournaments, saveTournaments, tourLoaded] = useFirebaseValue("tournaments", []);
  const [clubs,       saveClubs,       clubsLoaded] = useFirebaseValue("clubs",       DEFAULT_CLUBS);

  const [screen,              setScreen]              = useState("home");
  const [activeTournamentId,  setActiveTournamentId]  = useState(null);
  const [activeRoundId,       setActiveRoundId]       = useState(null);
  const [showNewTournament,   setShowNewTournament]   = useState(false);

  const loaded       = tourLoaded && clubsLoaded;
  const wedgeNames   = (clubs||DEFAULT_CLUBS).filter(c => WEDGE_NAMES.some(w => c.includes(w)));
  const activeTournament = (tournaments||[]).find(t => t.id===activeTournamentId);
  const activeRound      = activeTournament?.rounds?.find(r => r.id===activeRoundId);

  const createTournament = name => {
    const t = {id: Date.now()+"", name, rounds: []};
    const updated = [...(tournaments||[]), t];
    saveTournaments(updated);
    setActiveTournamentId(t.id);
    setScreen("tournament");
    setShowNewTournament(false);
  };

  const addRound = () => {
    const existingRounds = activeTournament?.rounds || [];
    const prev = existingRounds[existingRounds.length - 1];
    const r = {
      id:           Date.now()+"",
      course:       prev?.course       || "",
      courseRating: prev?.courseRating || "",
      yardage:      prev?.yardage      || "",
      coursePar:    prev?.coursePar    || "",
      date:         new Date().toISOString().slice(0,10),
      holes:        makeHoles(),
    };
    const updated = (tournaments||[]).map(t =>
      t.id===activeTournamentId ? {...t, rounds: [...(t.rounds||[]), r]} : t
    );
    saveTournaments(updated);
    setActiveRoundId(r.id);
    setScreen("round");
  };

  const saveRound = updatedRound => {
    const updated = (tournaments||[]).map(t =>
      t.id===activeTournamentId
        ? {...t, rounds: (t.rounds||[]).map(r => r.id===activeRoundId ? updatedRound : r)}
        : t
    );
    saveTournaments(updated);
  };

  const deleteRound = () => {
    const updated = (tournaments||[]).map(t =>
      t.id===activeTournamentId
        ? {...t, rounds: (t.rounds||[]).filter(r => r.id!==activeRoundId)}
        : t
    );
    saveTournaments(updated);
    setActiveRoundId(null);
    setScreen("tournament");
  };

  const deleteTournament = () => {
    if (!window.confirm("Delete this tournament and all its rounds?")) return;
    saveTournaments((tournaments||[]).filter(t => t.id!==activeTournamentId));
    setActiveTournamentId(null);
    setScreen("home");
  };

  if (!loaded) return (
    <div style={{background:"#050a05",minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center",color:"#4ade80",fontFamily:"'DM Mono',monospace",fontSize:13}}>
      Loading…
    </div>
  );

  return (
    <div style={{background:"#050a05",minHeight:"100vh",color:"#f0fdf4",maxWidth:500,margin:"0 auto",position:"relative"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;700;900&family=DM+Mono:wght@400;500;600&display=swap');
        * { box-sizing: border-box; }
        input[type=number]::-webkit-outer-spin-button,
        input[type=number]::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
        select option { background: #1a2a1a; }
        input[type=date] { color-scheme: dark; }
      `}</style>

      {screen==="home"       && <HomeScreen tournaments={tournaments||[]} onNewTournament={()=>setShowNewTournament(true)} onOpenTournament={id=>{setActiveTournamentId(id);setScreen("tournament");}} onStats={()=>setScreen("stats")} onSettings={()=>setScreen("settings")}/>}
      {screen==="settings"   && <SettingsScreen clubs={clubs||DEFAULT_CLUBS} onSave={saveClubs} onBack={()=>setScreen("home")}/>}
      {screen==="tournament" && activeTournament && <TournamentScreen tournament={activeTournament} wedgeNames={wedgeNames} onBack={()=>setScreen("home")} onAddRound={addRound} onOpenRound={id=>{setActiveRoundId(id);setScreen("round");}} onDelete={deleteTournament}/>}
      {screen==="round"      && activeRound && activeTournament && <RoundScreen round={activeRound} tournamentName={activeTournament.name} clubs={clubs||DEFAULT_CLUBS} wedgeNames={wedgeNames} isInherited={(activeTournament.rounds||[]).findIndex(r=>r.id===activeRoundId)>0} onBack={()=>setScreen("tournament")} onSave={saveRound} onDelete={deleteRound}/>}
      {screen==="stats"      && <GlobalStatsScreen tournaments={tournaments||[]} wedgeNames={wedgeNames} onBack={()=>setScreen("home")}/>}

      {showNewTournament && <NewTournamentModal onSave={createTournament} onCancel={()=>setShowNewTournament(false)}/>}
    </div>
  );
}
