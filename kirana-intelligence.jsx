import { useState, useRef } from "react";

const CATEGORIES = ["Grocery", "Beverages", "Snacks", "Dairy", "Personal Care", "Household", "Stationery", "Other"];
const formatINR = (n) => `₹${Number(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 0 })}`;
const pct = (n) => `${Number(n).toFixed(1)}%`;

function calcProduct(p) {
  const buy = parseFloat(p.buyPrice) || 0;
  const sell = parseFloat(p.sellPrice) || 0;
  const qty = parseInt(p.qty) || 0;
  const profitUnit = sell - buy;
  const totalInvest = buy * qty;
  const totalProfit = profitUnit * qty;
  const margin = buy > 0 ? ((profitUnit / buy) * 100) : 0;
  return { ...p, buy, sell, qty, profitUnit, totalInvest, totalProfit, margin };
}

const emptyProduct = () => ({ id: Date.now() + Math.random(), name: "", buyPrice: "", sellPrice: "", qty: "", category: "", supplier: "" });

function Badge({ color, children }) {
  const colors = {
    green: "background:#d1fae5;color:#065f46;border:1px solid #a7f3d0",
    red: "background:#fee2e2;color:#991b1b;border:1px solid #fca5a5",
    amber: "background:#fef3c7;color:#92400e;border:1px solid #fde68a",
    blue: "background:#dbeafe;color:#1e40af;border:1px solid #bfdbfe",
    purple: "background:#ede9fe;color:#5b21b6;border:1px solid #ddd6fe",
  };
  return <span style={{ fontSize:"11px", fontWeight:700, padding:"2px 8px", borderRadius:"999px", display:"inline-block", ...Object.fromEntries(colors[color].split(";").map(s=>s.split(":"))) }}>{children}</span>;
}

function StatCard({ icon, label, value, sub, accent }) {
  const borders = { green:"#10b981", blue:"#3b82f6", amber:"#f59e0b", purple:"#8b5cf6" };
  const bgs = { green:"#f0fdf4", blue:"#eff6ff", amber:"#fffbeb", purple:"#f5f3ff" };
  return (
    <div style={{ borderRadius:16, border:"1px solid #f0f0f0", borderLeft:`4px solid ${borders[accent]}`, background:`linear-gradient(135deg,${bgs[accent]},#fff)`, padding:16, boxShadow:"0 1px 4px rgba(0,0,0,0.06)" }}>
      <div style={{ display:"flex", alignItems:"center", gap:6, marginBottom:4 }}>
        <span style={{ fontSize:18 }}>{icon}</span>
        <span style={{ fontSize:10, color:"#9ca3af", fontWeight:600, textTransform:"uppercase", letterSpacing:"0.05em" }}>{label}</span>
      </div>
      <div style={{ fontSize:22, fontWeight:800, color:"#1f2937" }}>{value}</div>
      {sub && <div style={{ fontSize:11, color:"#9ca3af", marginTop:2 }}>{sub}</div>}
    </div>
  );
}

function MiniBar({ items, valueKey, labelKey, color }) {
  const max = Math.max(...items.map(i => Math.abs(i[valueKey])), 1);
  return (
    <div style={{ display:"flex", flexDirection:"column", gap:10 }}>
      {items.map((item, idx) => (
        <div key={idx}>
          <div style={{ display:"flex", justifyContent:"space-between", fontSize:12, marginBottom:3 }}>
            <span style={{ color:"#374151", fontWeight:600, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap", maxWidth:"55%" }}>{item[labelKey]}</span>
            <span style={{ color:"#6b7280" }}>{item[valueKey] > 100 ? formatINR(item[valueKey]) : pct(item[valueKey])}</span>
          </div>
          <div style={{ height:8, background:"#f3f4f6", borderRadius:999, overflow:"hidden" }}>
            <div style={{ height:"100%", borderRadius:999, width:`${(Math.abs(item[valueKey])/max)*100}%`, background:color, transition:"width 0.7s" }} />
          </div>
        </div>
      ))}
    </div>
  );
}

function AISuggestions({ products, budget }) {
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const analyzed = products.map(calcProduct).filter(p => p.name && p.buy > 0 && p.sell > 0 && p.qty > 0);

  const analyze = async () => {
    setLoading(true); setError(null); setResult(null);
    try {
      const summary = analyzed.map(p =>
        `${p.name}: buy ₹${p.buy}, sell ₹${p.sell}, qty ${p.qty}, margin ${p.margin.toFixed(1)}%, invest ₹${p.totalInvest}, profit ₹${p.totalProfit}`
      ).join("\n");
      const prompt = `You are a retail intelligence advisor for a small Indian kirana store owner. Analyze this purchase plan and give sharp actionable advice in JSON only.

Products:
${summary}

Total investment: ₹${analyzed.reduce((s,p)=>s+p.totalInvest,0)}
Total expected profit: ₹${analyzed.reduce((s,p)=>s+p.totalProfit,0)}
${budget ? `Available budget: ₹${budget}` : ""}

Respond ONLY with this JSON (no markdown, no backticks, no extra text):
{
  "summary": "2-sentence plain-language summary",
  "score": <1-10>,
  "scoreLabel": "Excellent or Good or Average or Poor",
  "insights": [{"type":"warning|opportunity|tip|pareto","icon":"emoji","text":"insight"}],
  "budgetPlan": ${budget ? '[{"name":"product","qty":number,"invest":number,"reason":"why"}]' : "null"},
  "rebalance": "One specific budget shift recommendation"
}`;
      const res = await fetch("https://api.anthropic.com/v1/messages", {
        method:"POST",
        headers:{"Content-Type":"application/json"},
        body:JSON.stringify({ model:"claude-sonnet-4-20250514", max_tokens:1000, messages:[{role:"user",content:prompt}] })
      });
      const data = await res.json();
      const text = data.content.map(c=>c.text||"").join("").trim();
      setResult(JSON.parse(text));
    } catch(e) { setError("AI analysis failed. Please try again."); }
    setLoading(false);
  };

  if (analyzed.length === 0) return (
    <div style={{ borderRadius:16, border:"2px dashed #e5e7eb", padding:24, textAlign:"center", color:"#9ca3af", fontSize:13 }}>
      Add products with prices & quantities to unlock AI analysis
    </div>
  );

  return (
    <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
      {!result && !loading && (
        <button onClick={analyze} style={{ width:"100%", padding:"16px", borderRadius:16, fontWeight:800, color:"#fff", fontSize:14, border:"none", cursor:"pointer", background:"linear-gradient(135deg,#6366f1,#8b5cf6)", boxShadow:"0 4px 20px rgba(99,102,241,0.35)", letterSpacing:"0.03em" }}>
          ✨ Run AI Purchase Analysis
        </button>
      )}
      {loading && (
        <div style={{ borderRadius:16, border:"1px solid #ede9fe", background:"#faf5ff", padding:24, textAlign:"center" }}>
          <div style={{ fontSize:28, marginBottom:8 }}>🧠</div>
          <p style={{ color:"#7c3aed", fontWeight:700, fontSize:14 }}>Analyzing your purchase plan...</p>
          <p style={{ color:"#a78bfa", fontSize:12, marginTop:4 }}>Calculating margins & detecting opportunities</p>
        </div>
      )}
      {error && <p style={{ color:"#ef4444", fontSize:13, textAlign:"center", padding:16 }}>{error}</p>}
      {result && (
        <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
          <div style={{ borderRadius:16, border:"1px solid #ede9fe", background:"linear-gradient(135deg,#faf5ff,#eef2ff)", padding:16 }}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:10 }}>
              <span style={{ fontSize:13, fontWeight:800, color:"#5b21b6" }}>Plan Score</span>
              <div style={{ display:"flex", alignItems:"center", gap:8 }}>
                <span style={{ fontSize:28, fontWeight:900, color:"#6d28d9" }}>{result.score}/10</span>
                <Badge color={result.score>=7?"green":result.score>=5?"amber":"red"}>{result.scoreLabel}</Badge>
              </div>
            </div>
            <p style={{ fontSize:13, color:"#4b5563", lineHeight:1.5 }}>{result.summary}</p>
          </div>

          <div style={{ borderRadius:16, border:"1px solid #f3f4f6", background:"#fff", padding:16 }}>
            <h4 style={{ fontSize:11, fontWeight:700, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:12 }}>Key Insights</h4>
            <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
              {result.insights?.map((ins,i) => {
                const bg = ins.type==="warning"?"#fff1f2":ins.type==="opportunity"?"#f0fdf4":ins.type==="pareto"?"#fffbeb":"#eff6ff";
                const col = ins.type==="warning"?"#9f1239":ins.type==="opportunity"?"#065f46":ins.type==="pareto"?"#92400e":"#1e3a5f";
                return (
                  <div key={i} style={{ display:"flex", gap:10, padding:"10px 12px", borderRadius:12, background:bg, fontSize:13, color:col }}>
                    <span style={{ fontSize:18, flexShrink:0 }}>{ins.icon}</span>
                    <span>{ins.text}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {result.rebalance && (
            <div style={{ borderRadius:16, border:"1px solid #fde68a", background:"#fffbeb", padding:14 }}>
              <p style={{ fontSize:11, fontWeight:700, color:"#d97706", textTransform:"uppercase", marginBottom:4 }}>💡 Budget Rebalance Tip</p>
              <p style={{ fontSize:13, color:"#78350f" }}>{result.rebalance}</p>
            </div>
          )}

          {result.budgetPlan && Array.isArray(result.budgetPlan) && result.budgetPlan.length > 0 && (
            <div style={{ borderRadius:16, border:"1px solid #d1fae5", background:"#fff", padding:16 }}>
              <h4 style={{ fontSize:11, fontWeight:700, color:"#9ca3af", textTransform:"uppercase", letterSpacing:"0.08em", marginBottom:12 }}>📦 Optimal Budget Allocation</h4>
              <div style={{ display:"flex", flexDirection:"column", gap:8 }}>
                {result.budgetPlan.map((item,i) => (
                  <div key={i} style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", background:"#f0fdf4", borderRadius:12, padding:"10px 12px" }}>
                    <div>
                      <p style={{ fontSize:13, fontWeight:700, color:"#1f2937" }}>{item.name}</p>
                      <p style={{ fontSize:11, color:"#6b7280", marginTop:2 }}>{item.reason}</p>
                    </div>
                    <div style={{ textAlign:"right", marginLeft:12, flexShrink:0 }}>
                      <p style={{ fontSize:14, fontWeight:800, color:"#059669" }}>{formatINR(item.invest)}</p>
                      <p style={{ fontSize:11, color:"#6b7280" }}>qty: {item.qty}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <button onClick={()=>setResult(null)} style={{ width:"100%", padding:"12px", borderRadius:12, fontSize:13, fontWeight:700, color:"#6d28d9", border:"1px solid #ddd6fe", background:"#faf5ff", cursor:"pointer" }}>
            🔄 Re-analyze
          </button>
        </div>
      )}
    </div>
  );
}

function ProductRow({ p, onChange, onDelete }) {
  const calc = calcProduct(p);
  const hasData = p.name && p.buyPrice && p.sellPrice && p.qty;
  const inputStyle = { width:"100%", padding:"8px 10px", borderRadius:10, border:"1px solid #e5e7eb", fontSize:13, outline:"none", background:"#f9fafb", boxSizing:"border-box" };
  return (
    <div style={{ borderRadius:18, border:"1px solid #f0f0f0", background:"#fff", boxShadow:"0 1px 6px rgba(0,0,0,0.05)", padding:16, display:"flex", flexDirection:"column", gap:12 }}>
      <div style={{ display:"flex", alignItems:"center", gap:8 }}>
        <input style={{ fontSize:14, fontWeight:700, color:"#1f2937", background:"transparent", border:"none", outline:"none", flex:1 }}
          placeholder="Product name..." value={p.name} onChange={e=>onChange({...p,name:e.target.value})} />
        <button onClick={onDelete} style={{ color:"#d1d5db", fontSize:22, lineHeight:1, background:"none", border:"none", cursor:"pointer", padding:0 }}>×</button>
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
        {[["buyPrice","Buy ₹"],["sellPrice","Sell ₹"],["qty","Qty"]].map(([k,label])=>(
          <div key={k}>
            <label style={{ fontSize:10, color:"#9ca3af", fontWeight:600 }}>{label}</label>
            <input type="number" style={{ ...inputStyle, marginTop:3 }} placeholder="0" value={p[k]} onChange={e=>onChange({...p,[k]:e.target.value})} />
          </div>
        ))}
      </div>
      <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
        <select style={{ ...inputStyle, color:"#6b7280" }} value={p.category} onChange={e=>onChange({...p,category:e.target.value})}>
          <option value="">Category</option>
          {CATEGORIES.map(c=><option key={c}>{c}</option>)}
        </select>
        <input style={inputStyle} placeholder="Supplier (optional)" value={p.supplier} onChange={e=>onChange({...p,supplier:e.target.value})} />
      </div>
      {hasData && (
        <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr 1fr", gap:4, paddingTop:10, borderTop:"1px solid #f9fafb" }}>
          {[
            ["Unit Profit", formatINR(calc.profitUnit), calc.profitUnit>=0?"#059669":"#ef4444"],
            ["Margin", pct(calc.margin), calc.margin>=20?"#059669":calc.margin>=10?"#d97706":"#ef4444"],
            ["Invested", formatINR(calc.totalInvest), "#3b82f6"],
            ["Profit", formatINR(calc.totalProfit), calc.totalProfit>=0?"#059669":"#ef4444"],
          ].map(([label,val,col])=>(
            <div key={label} style={{ textAlign:"center" }}>
              <p style={{ fontSize:10, color:"#9ca3af" }}>{label}</p>
              <p style={{ fontSize:13, fontWeight:800, color:col }}>{val}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function BulkModal({ onClose, onImport }) {
  const [text, setText] = useState("Product Name,Buy Price,Sell Price,Quantity,Category\nRice (5kg),200,240,10,Grocery\nToor Dal (1kg),120,150,20,Grocery\nSunflower Oil (1L),130,155,15,Grocery\nSugar (1kg),42,50,30,Grocery\nTea (250g),85,105,25,Beverages");
  const [error, setError] = useState("");
  const parse = () => {
    try {
      const lines = text.trim().split("\n").filter(Boolean);
      const rows = lines.slice(1).map(line => {
        const parts = line.split(",");
        const [name,buy,sell,qty,cat,sup] = parts.map(s=>s?.trim());
        if(!name||!buy||!sell||!qty) return null;
        return { id:Date.now()+Math.random(), name, buyPrice:buy, sellPrice:sell, qty, category:cat||"", supplier:sup||"" };
      }).filter(Boolean);
      if(rows.length===0){setError("No valid rows found.");return;}
      onImport(rows); onClose();
    } catch(e){ setError("Parse error. Check format."); }
  };
  return (
    <div style={{ position:"fixed", inset:0, background:"rgba(0,0,0,0.5)", zIndex:50, display:"flex", alignItems:"flex-end" }} onClick={onClose}>
      <div style={{ width:"100%", background:"#fff", borderRadius:"24px 24px 0 0", padding:20, maxHeight:"85vh", overflowY:"auto" }} onClick={e=>e.stopPropagation()}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", marginBottom:14 }}>
          <h3 style={{ fontWeight:800, color:"#1f2937", fontSize:16 }}>Bulk Import (CSV)</h3>
          <button onClick={onClose} style={{ color:"#9ca3af", fontSize:22, background:"none", border:"none", cursor:"pointer" }}>×</button>
        </div>
        <p style={{ fontSize:12, color:"#6b7280", marginBottom:8 }}>Format: Name, Buy Price, Sell Price, Qty, Category</p>
        <textarea style={{ width:"100%", height:180, border:"1px solid #e5e7eb", borderRadius:12, padding:12, fontSize:12, fontFamily:"monospace", outline:"none", resize:"none", boxSizing:"border-box" }}
          value={text} onChange={e=>setText(e.target.value)} />
        {error && <p style={{ color:"#ef4444", fontSize:12, marginTop:4 }}>{error}</p>}
        <button onClick={parse} style={{ width:"100%", marginTop:12, padding:"14px", borderRadius:14, fontWeight:800, color:"#fff", fontSize:14, border:"none", cursor:"pointer", background:"linear-gradient(135deg,#6366f1,#8b5cf6)" }}>
          Import Products
        </button>
      </div>
    </div>
  );
}

function exportCSV(products) {
  const analyzed = products.map(calcProduct).filter(p=>p.name);
  const header = "Product,Buy Price,Sell Price,Qty,Category,Supplier,Unit Profit,Margin %,Total Investment,Total Profit";
  const rows = analyzed.map(p=>[p.name,p.buy,p.sell,p.qty,p.category,p.supplier,p.profitUnit.toFixed(2),p.margin.toFixed(1),p.totalInvest,p.totalProfit].join(","));
  const blob = new Blob([[header,...rows].join("\n")],{type:"text/csv"});
  const a = document.createElement("a"); a.href=URL.createObjectURL(blob); a.download="purchase_plan.csv"; a.click();
}

export default function App() {
  const [products, setProducts] = useState([emptyProduct()]);
  const [tab, setTab] = useState("add");
  const [budget, setBudget] = useState("");
  const [showBulk, setShowBulk] = useState(false);
  const fileRef = useRef();

  const analyzed = products.map(calcProduct).filter(p=>p.name&&p.buy>0&&p.sell>0&&p.qty>0);
  const totalInvest = analyzed.reduce((s,p)=>s+p.totalInvest,0);
  const totalProfit = analyzed.reduce((s,p)=>s+p.totalProfit,0);
  const avgMargin = analyzed.length ? analyzed.reduce((s,p)=>s+p.margin,0)/analyzed.length : 0;
  const sorted = [...analyzed].sort((a,b)=>b.totalProfit-a.totalProfit);
  const top20Count = Math.max(1,Math.ceil(sorted.length*0.2));
  const top20 = sorted.slice(0,top20Count);
  const paretoShare = totalProfit>0 ? (top20.reduce((s,p)=>s+p.totalProfit,0)/totalProfit*100) : 0;
  const topMargin = [...analyzed].sort((a,b)=>b.margin-a.margin).slice(0,5);
  const topProfit = [...analyzed].sort((a,b)=>b.totalProfit-a.totalProfit).slice(0,5);
  const investDist = [...analyzed].sort((a,b)=>b.totalInvest-a.totalInvest).slice(0,5);

  const addProduct = () => setProducts(p=>[...p,emptyProduct()]);
  const updateProduct = (id,updated) => setProducts(p=>p.map(x=>x.id===id?updated:x));
  const deleteProduct = (id) => setProducts(p=>p.filter(x=>x.id!==id));
  const importProducts = (rows) => setProducts(p=>[...p.filter(x=>x.name),...rows]);

  const handleFileUpload = (e) => {
    const file = e.target.files[0]; if(!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const lines = ev.target.result.trim().split("\n").filter(Boolean);
      const rows = lines.slice(1).map(line=>{
        const parts = line.split(",");
        const [name,buy,sell,qty,cat,sup] = parts.map(s=>s?.trim().replace(/"/g,""));
        if(!name||!buy||!sell||!qty) return null;
        return {id:Date.now()+Math.random(),name,buyPrice:buy,sellPrice:sell,qty,category:cat||"",supplier:sup||""};
      }).filter(Boolean);
      importProducts(rows);
    };
    reader.readAsText(file); e.target.value="";
  };

  const cardStyle = { borderRadius:16, border:"1px solid #f0f0f0", background:"#fff", boxShadow:"0 1px 6px rgba(0,0,0,0.05)", padding:16 };
  const btnStyle = { border:"none", cursor:"pointer", borderRadius:14, fontWeight:800, fontSize:13 };

  return (
    <div style={{ minHeight:"100vh", background:"#f8f9fa", fontFamily:"'DM Sans','Nunito',sans-serif" }}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />

      {/* Header */}
      <div style={{ background:"#fff", borderBottom:"1px solid #f0f0f0", padding:"40px 16px 12px", position:"sticky", top:0, zIndex:40, boxShadow:"0 1px 8px rgba(0,0,0,0.06)" }}>
        <div style={{ display:"flex", justifyContent:"space-between", alignItems:"flex-start", maxWidth:500, margin:"0 auto" }}>
          <div>
            <h1 style={{ fontSize:20, fontWeight:900, color:"#111827", margin:0 }}>🛒 KiranaIQ</h1>
            <p style={{ fontSize:11, color:"#9ca3af", fontWeight:600, margin:"2px 0 0" }}>Purchase Intelligence</p>
          </div>
          {analyzed.length>0 && (
            <div style={{ textAlign:"right" }}>
              <p style={{ fontSize:10, color:"#9ca3af", margin:0 }}>Expected Profit</p>
              <p style={{ fontSize:20, fontWeight:900, color:"#059669", margin:0 }}>{formatINR(totalProfit)}</p>
            </div>
          )}
        </div>
        {/* Tabs */}
        <div style={{ display:"flex", gap:4, marginTop:12, background:"#f3f4f6", borderRadius:14, padding:4, maxWidth:500, margin:"12px auto 0" }}>
          {[["add","📦 Products"],["dashboard","📊 Dashboard"],["ai","✨ AI Advisor"]].map(([t,label])=>(
            <button key={t} onClick={()=>setTab(t)} style={{ flex:1, padding:"8px 4px", borderRadius:10, fontSize:11, fontWeight:700, border:"none", cursor:"pointer", transition:"all 0.15s", background:tab===t?"#fff":"transparent", color:tab===t?"#4f46e5":"#6b7280", boxShadow:tab===t?"0 1px 4px rgba(0,0,0,0.1)":"none" }}>
              {label}
            </button>
          ))}
        </div>
      </div>

      <div style={{ padding:"16px 16px 80px", maxWidth:500, margin:"0 auto" }}>

        {/* ── ADD TAB ─── */}
        {tab==="add" && (
          <div style={{ display:"flex", flexDirection:"column", gap:12 }}>
            {analyzed.length>0 && (
              <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr 1fr", gap:8 }}>
                {[
                  ["Investment",formatINR(totalInvest),"#3b82f6"],
                  ["Profit",formatINR(totalProfit),"#059669"],
                  ["Avg Margin",pct(avgMargin),avgMargin>=20?"#059669":avgMargin>=10?"#d97706":"#ef4444"],
                ].map(([l,v,c])=>(
                  <div key={l} style={{ background:"#fff", borderRadius:14, padding:12, textAlign:"center", border:"1px solid #f0f0f0", boxShadow:"0 1px 4px rgba(0,0,0,0.04)" }}>
                    <p style={{ fontSize:10, color:"#9ca3af", margin:0 }}>{l}</p>
                    <p style={{ fontSize:14, fontWeight:800, color:c, margin:"3px 0 0" }}>{v}</p>
                  </div>
                ))}
              </div>
            )}
            {analyzed.filter(p=>p.margin<5).length>0 && (
              <div style={{ background:"#fff1f2", border:"1px solid #fecdd3", borderRadius:12, padding:12, display:"flex", gap:8, alignItems:"center" }}>
                <span>⚠️</span>
                <p style={{ fontSize:12, color:"#9f1239", margin:0 }}>{analyzed.filter(p=>p.margin<5).length} product(s) have very low margin (&lt;5%). Consider removing or renegotiating price.</p>
              </div>
            )}
            {analyzed.filter(p=>p.margin>=30).length>0 && (
              <div style={{ background:"#f0fdf4", border:"1px solid #bbf7d0", borderRadius:12, padding:12, display:"flex", gap:8, alignItems:"center" }}>
                <span>🚀</span>
                <p style={{ fontSize:12, color:"#065f46", margin:0 }}>{analyzed.filter(p=>p.margin>=30).length} high-margin product(s) found! Consider buying more quantity.</p>
              </div>
            )}
            <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:8 }}>
              <button onClick={()=>setShowBulk(true)} style={{ ...btnStyle, padding:"12px", background:"#eef2ff", color:"#4f46e5", border:"1px solid #c7d2fe" }}>📋 Bulk Paste</button>
              <button onClick={()=>fileRef.current.click()} style={{ ...btnStyle, padding:"12px", background:"#eef2ff", color:"#4f46e5", border:"1px solid #c7d2fe" }}>📁 CSV Upload</button>
              <input ref={fileRef} type="file" accept=".csv" style={{ display:"none" }} onChange={handleFileUpload} />
            </div>
            {products.map(p=>(
              <ProductRow key={p.id} p={p} onChange={updated=>updateProduct(p.id,updated)} onDelete={()=>deleteProduct(p.id)} />
            ))}
            <button onClick={addProduct} style={{ ...btnStyle, width:"100%", padding:16, background:"#f5f3ff", color:"#6d28d9", border:"2px dashed #c4b5fd", fontSize:14 }}>
              + Add Product
            </button>
            {analyzed.length>=2 && (
              <button onClick={()=>setTab("ai")} style={{ ...btnStyle, width:"100%", padding:16, color:"#fff", fontSize:14, background:"linear-gradient(135deg,#6366f1,#8b5cf6)", boxShadow:"0 4px 16px rgba(99,102,241,0.3)" }}>
                ✨ Analyze with AI →
              </button>
            )}
          </div>
        )}

        {/* ── DASHBOARD TAB ─── */}
        {tab==="dashboard" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            {analyzed.length===0 ? (
              <div style={{ textAlign:"center", padding:"64px 0", color:"#9ca3af" }}>
                <p style={{ fontSize:40, margin:0 }}>📦</p>
                <p style={{ fontSize:14, fontWeight:600, marginTop:8 }}>No products yet</p>
                <p style={{ fontSize:12, marginTop:4 }}>Add products in the Products tab</p>
              </div>
            ) : (
              <>
                <div style={{ display:"grid", gridTemplateColumns:"1fr 1fr", gap:10 }}>
                  <StatCard icon="💰" label="Total Investment" value={formatINR(totalInvest)} sub={`${analyzed.length} products`} accent="blue" />
                  <StatCard icon="📈" label="Expected Profit" value={formatINR(totalProfit)} sub={`ROI: ${totalInvest>0?pct(totalProfit/totalInvest*100):"0%"}`} accent="green" />
                  <StatCard icon="⚖️" label="Avg Margin" value={pct(avgMargin)} sub={avgMargin>=20?"Good":avgMargin>=10?"Average":"Low"} accent="amber" />
                  <StatCard icon="🏆" label="Best Margin" value={topMargin[0]?pct(topMargin[0].margin):"—"} sub={topMargin[0]?.name} accent="purple" />
                </div>
                {sorted.length>=3 && (
                  <div style={{ borderRadius:16, background:"linear-gradient(135deg,#fffbeb,#fef3c7)", border:"1px solid #fde68a", padding:16 }}>
                    <h3 style={{ fontSize:14, fontWeight:800, color:"#92400e", marginBottom:6 }}>🎯 Pareto 80/20 Rule</h3>
                    <p style={{ fontSize:12, color:"#78350f", lineHeight:1.5 }}>
                      Top {top20Count} product{top20Count>1?"s":""} ({Math.round(top20Count/analyzed.length*100)}% of inventory) generate <strong>{pct(paretoShare)}</strong> of your expected profit.
                    </p>
                    <div style={{ display:"flex", flexWrap:"wrap", gap:4, marginTop:8 }}>
                      {top20.map(p=><Badge key={p.id} color="amber">{p.name}</Badge>)}
                    </div>
                  </div>
                )}
                <div style={cardStyle}>
                  <h3 style={{ fontSize:13, fontWeight:800, color:"#374151", marginBottom:14 }}>🏆 Top Products by Margin</h3>
                  <MiniBar items={topMargin} valueKey="margin" labelKey="name" color="linear-gradient(90deg,#6366f1,#8b5cf6)" />
                </div>
                <div style={cardStyle}>
                  <h3 style={{ fontSize:13, fontWeight:800, color:"#374151", marginBottom:14 }}>💵 Top Products by Total Profit</h3>
                  <MiniBar items={topProfit} valueKey="totalProfit" labelKey="name" color="linear-gradient(90deg,#10b981,#34d399)" />
                </div>
                <div style={cardStyle}>
                  <h3 style={{ fontSize:13, fontWeight:800, color:"#374151", marginBottom:14 }}>📦 Investment Concentration</h3>
                  <MiniBar items={investDist} valueKey="totalInvest" labelKey="name" color="linear-gradient(90deg,#3b82f6,#60a5fa)" />
                </div>
                <div style={{ ...cardStyle, padding:0, overflow:"hidden" }}>
                  <h3 style={{ fontSize:13, fontWeight:800, color:"#374151", padding:"14px 16px 10px" }}>All Products</h3>
                  <div style={{ overflowX:"auto" }}>
                    <table style={{ width:"100%", borderCollapse:"collapse", fontSize:12 }}>
                      <thead>
                        <tr style={{ background:"#f9fafb", borderBottom:"1px solid #f0f0f0" }}>
                          {["Product","Buy","Sell","Qty","Margin","Profit"].map(h=>(
                            <th key={h} style={{ padding:"8px 12px", textAlign:"left", color:"#9ca3af", fontWeight:600 }}>{h}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {sorted.map(p=>(
                          <tr key={p.id} style={{ borderBottom:"1px solid #f9fafb" }}>
                            <td style={{ padding:"8px 12px", fontWeight:600, color:"#1f2937", maxWidth:80, overflow:"hidden", textOverflow:"ellipsis", whiteSpace:"nowrap" }}>{p.name}</td>
                            <td style={{ padding:"8px 12px", color:"#6b7280" }}>₹{p.buy}</td>
                            <td style={{ padding:"8px 12px", color:"#6b7280" }}>₹{p.sell}</td>
                            <td style={{ padding:"8px 12px", color:"#6b7280" }}>{p.qty}</td>
                            <td style={{ padding:"8px 12px", fontWeight:800, color:p.margin>=20?"#059669":p.margin>=10?"#d97706":"#ef4444" }}>{pct(p.margin)}</td>
                            <td style={{ padding:"8px 12px", fontWeight:800, color:"#059669" }}>{formatINR(p.totalProfit)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
                <button onClick={()=>exportCSV(products)} style={{ ...btnStyle, width:"100%", padding:14, background:"#f0fdf4", color:"#065f46", border:"1px solid #bbf7d0", fontSize:14 }}>
                  📥 Export to CSV
                </button>
              </>
            )}
          </div>
        )}

        {/* ── AI TAB ─── */}
        {tab==="ai" && (
          <div style={{ display:"flex", flexDirection:"column", gap:14 }}>
            <div style={cardStyle}>
              <h3 style={{ fontSize:14, fontWeight:800, color:"#1f2937", marginBottom:6 }}>💰 Budget Optimizer</h3>
              <p style={{ fontSize:12, color:"#6b7280", marginBottom:10 }}>Enter your total budget for an optimal buying plan</p>
              <div style={{ display:"flex", gap:8 }}>
                <div style={{ flex:1, display:"flex", alignItems:"center", border:"1px solid #e5e7eb", borderRadius:12, overflow:"hidden", background:"#f9fafb" }}>
                  <span style={{ padding:"0 12px", color:"#9ca3af", fontWeight:700, fontSize:14 }}>₹</span>
                  <input type="number" style={{ flex:1, padding:"10px 12px 10px 0", fontSize:14, border:"none", outline:"none", background:"transparent" }}
                    placeholder="e.g. 10000" value={budget} onChange={e=>setBudget(e.target.value)} />
                </div>
                {budget && <button onClick={()=>setBudget("")} style={{ padding:"10px 14px", borderRadius:12, border:"1px solid #e5e7eb", color:"#9ca3af", background:"#f9fafb", cursor:"pointer" }}>✕</button>}
              </div>
              <div style={{ display:"flex", gap:6, flexWrap:"wrap", marginTop:10 }}>
                {["5000","10000","25000","50000","100000"].map(b=>(
                  <button key={b} onClick={()=>setBudget(b)} style={{ padding:"5px 12px", borderRadius:999, fontSize:11, fontWeight:700, cursor:"pointer", border:`1px solid ${budget===b?"#a5b4fc":"#e5e7eb"}`, background:budget===b?"#eef2ff":"#fff", color:budget===b?"#4f46e5":"#6b7280" }}>
                    ₹{parseInt(b).toLocaleString("en-IN")}
                  </button>
                ))}
              </div>
            </div>
            <AISuggestions products={products} budget={budget} />
          </div>
        )}
      </div>

      {showBulk && <BulkModal onClose={()=>setShowBulk(false)} onImport={importProducts} />}
    </div>
  );
}
