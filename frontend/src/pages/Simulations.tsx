import { useEffect, useMemo, useState, type FormEvent } from 'react';
import InfrastructureGraph from '../components/InfrastructureGraph';
import { getAttackPaths, getGraph, simulateCompromise, type Asset, type AttackPath, type PropagationResult } from '../services/api';

function Sidebar() {
  return <aside className="sidebar"><div className="sidebar-brand"><a className="brand" href="#home"><span className="brand-mark"><i/><i/><i/></span><span className="brand-word">NETRA</span></a></div><nav className="sidebar-nav"><div><p className="nav-section-label">Environment</p><div className="nav-list"><a className="nav-link" href="#home"><svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></svg><span>Home</span></a><a className="nav-link" href="#network-twin"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span>Network Twin</span></a><a className="nav-link" href="#cloud-twin"><svg viewBox="0 0 24 24"><path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0 0 10z"/></svg><span>Cloud Twin</span></a></div></div></nav><div className="sidebar-footer">NETRA<br/>Digital Twin</div></aside>;
}

export default function Simulations() {
  const isCloudAnalysis = window.location.hash === '#cloud-analysis';
  const [assets,setAssets]=useState<Asset[]>([]);
  const [nodes,setNodes]=useState<Parameters<typeof InfrastructureGraph>[0]['nodes']>([]);
  const [edges,setEdges]=useState<Parameters<typeof InfrastructureGraph>[0]['edges']>([]);
  const [entry,setEntry]=useState('');
  const [target,setTarget]=useState('');
  const [starting,setStarting]=useState('');
  const [paths,setPaths]=useState<AttackPath[]>([]);
  const [selected,setSelected]=useState<string|null>(null);
  const [propagation,setPropagation]=useState<PropagationResult|null>(null);
  const [highlightNodes,setHighlightNodes]=useState<string[]>([]);
  const [highlightEdges,setHighlightEdges]=useState<string[]>([]);
  const [highlightActive,setHighlightActive]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState<string|null>(null);

  useEffect(()=>{if(isCloudAnalysis)return;void getGraph().then(g=>{setNodes(g.nodes);setEdges(g.edges);setAssets(g.nodes.map(n=>n.data))}).catch(e=>setError(e instanceof Error?e.message:'Unable to load topology'));},[isCloudAnalysis]);
  const selectedPath=useMemo(()=>paths.find(p=>p.path_id===selected)||null,[paths,selected]);

  const analyze=async(event:FormEvent)=>{event.preventDefault();if(!entry||!target)return setError('Select both an entry asset and target asset.');setBusy(true);setError(null);setPropagation(null);try{const r=await getAttackPaths(entry,target);setPaths(r.paths);setSelected(r.shortest_path);const p=r.paths.find(x=>x.path_id===r.shortest_path);if(p){setHighlightNodes(p.assets);setHighlightEdges(p.edges.map(e=>`${e.source}->${e.target}`));setHighlightActive(true)}else{setHighlightNodes([]);setHighlightEdges([]);setHighlightActive(false)}}catch(e){setError(e instanceof Error?e.message:'Unable to analyze attack paths');setPaths([])}finally{setBusy(false)}};
  const simulate=async(event:FormEvent)=>{event.preventDefault();if(!starting)return setError('Select a starting asset.');setBusy(true);setError(null);setPaths([]);try{const r=await simulateCompromise(starting);setPropagation(r);setHighlightNodes(r.affected_asset_ids);setHighlightEdges(r.traversed_connections.map(c=>`${c.source}->${c.target}`));setHighlightActive(true)}catch(e){setError(e instanceof Error?e.message:'Unable to run compromise simulation');setPropagation(null)}finally{setBusy(false)}};
  const selectPath=(p:AttackPath)=>{setSelected(p.path_id);setHighlightNodes(p.assets);setHighlightEdges(p.edges.map(e=>`${e.source}->${e.target}`));setHighlightActive(true)};
  const reset=()=>{setSelected(null);setPaths([]);setPropagation(null);setHighlightNodes([]);setHighlightEdges([]);setHighlightActive(false);setError(null)};

  if (isCloudAnalysis) {
    return <main className="app-shell"><Sidebar/><div className="workspace"><header className="workspace-header"><div className="workspace-breadcrumb">Cloud Twin / <b>Infrastructure Analysis</b></div><div className="system-status"><span className="status-dot"/>Systems Online</div></header><section className="workspace-main"><div className="page-heading"><div><p className="eyebrow">Environment-specific analysis</p><h1>Cloud Infrastructure Analysis</h1><p>Cloud-specific analysis capabilities can be integrated here when cloud graph and simulation APIs are available.</p></div><a className="secondary-btn" href="#cloud-twin" style={{textDecoration:'none'}}>Back to Cloud Twin</a></div><div className="analysis-layout"><div className="detail-card" style={{gridColumn:'1/-1'}}><h2>Analysis not yet connected</h2><p className="form-help">No cloud backend analysis was added. The Cloud Twin display remains unchanged and no simulated cloud results are shown.</p></div></div></section></div></main>;
  }

  return <main className="app-shell"><Sidebar/><div className="workspace"><header className="workspace-header"><div className="workspace-breadcrumb">Network Twin / <b>Infrastructure Analysis</b></div><div className="system-status"><span className="status-dot"/>Systems Online</div></header><section className="workspace-main"><div className="page-heading"><div><p className="eyebrow">Network infrastructure analysis</p><h1>Network Infrastructure Analysis</h1><p>Attack Path Analysis and compromise simulation for the on-premise infrastructure digital twin.</p></div><button type="button" className="secondary-btn" onClick={reset}>Reset</button></div>
    <div className="analysis-layout">
      <form className="analysis-toolbar" onSubmit={analyze}><label>Entry asset<select value={entry} onChange={e=>setEntry(e.target.value)} required><option value="">Select entry asset</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}</select></label><label>Target asset<select value={target} onChange={e=>setTarget(e.target.value)} required><option value="">Select target asset</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}</select></label><div className="analysis-controls"><button type="submit" className="primary-btn" disabled={busy||assets.length<2}>{busy?'Analyzing…':'Analyze Path'}</button></div><label>Starting compromised asset<select value={starting} onChange={e=>setStarting(e.target.value)}><option value="">Select starting asset</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}</select></label><div></div><div><button type="button" className="secondary-btn" onClick={(e)=>{e.preventDefault();void simulate(e as unknown as FormEvent)}} disabled={busy||!starting}>Simulate Compromise</button></div></form>
      <div className="analysis-panel">{nodes.length?<InfrastructureGraph nodes={nodes} edges={edges} selectedAssetId={null} onSelectAsset={()=>{}} highlightedNodeIds={highlightNodes} highlightedEdgeIds={highlightEdges} highlightActive={highlightActive}/>:<div className="state-panel"><h2>Loading topology</h2><p>Fetching live infrastructure graph.</p></div>}</div>
      <aside className="analysis-side"><h2>Analysis results</h2>{error?<p className="form-message error" role="alert">{error}</p>:null}{paths.length===0&&!propagation&&!error?<p className="form-help">Run an analysis to illuminate reachable paths.</p>:null}{paths.map(p=><button type="button" key={p.path_id} className={`path-card${selected===p.path_id?' selected':''}`} onClick={()=>selectPath(p)}><strong>{p.path_id} · {p.hop_count} hop(s)</strong><span>{p.asset_names.join(' → ')}</span><small>Risk {p.path_risk}/100 · {p.explanation}</small></button>)}{selectedPath?<div className="propagation-summary">Selected path: {selectedPath.asset_names.join(' → ')}</div>:null}{propagation?<div className="propagation-summary"><strong>Compromise from {propagation.starting_asset}</strong><br/><b>{propagation.total_affected_assets}</b> affected · depth {propagation.propagation_depth}<br/>Aggregate risk {propagation.aggregate_risk}/100<br/>Highest risk: {propagation.highest_risk_asset_name}<br/>{propagation.explanation}</div>:null}</aside>
    </div>
  </section></div></main>;
}
