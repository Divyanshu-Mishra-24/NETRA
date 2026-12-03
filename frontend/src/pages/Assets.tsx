import { useEffect, useMemo, useState, type FormEvent } from 'react';
import {
  attachAssetVulnerability,
  getAsset,
  getAssetExposure,
  getAssetRisk,
  getAssetVulnerabilities,
  getGraph,
  recalculateAssetRisk,
  refreshAssetVulnerabilities,
  removeAssetVulnerability,
  searchVulnerabilities,
  updateAssetVulnerability,
  type Asset,
  type AssetVulnerability,
  type ExposureAssessment,
  type RiskResult,
  type VulnerabilityDetails,
} from '../services/api';

function Sidebar({active}: {active: 'network'|'assets'|'attack'|'cloud'}) {
  return <aside className="sidebar"><div className="sidebar-brand"><a className="brand" href="#home"><span className="brand-mark"><i/><i/><i/></span><span className="brand-word">NETRA</span></a></div><nav className="sidebar-nav"><div><p className="nav-section-label">Environment</p><div className="nav-list"><a className="nav-link" href="#home"><svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></svg><span>Home</span></a><a className={`nav-link${active==='network'?' active':''}`} href="#network-twin"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span>Network Twin</span></a><a className={`nav-link${active==='cloud'?' active':''}`} href="#cloud-twin"><svg viewBox="0 0 24 24"><path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0 0 10z"/></svg><span>Cloud Twin</span></a></div></div></nav><div className="sidebar-footer">NETRA<br/>Digital Twin</div></aside>;
}

export default function Assets() {
  const routeId = window.location.hash.startsWith('#assets/') ? decodeURIComponent(window.location.hash.slice('#assets/'.length)) : null;
  const [assets, setAssets] = useState<Asset[]>([]);
  const [asset, setAsset] = useState<Asset|null>(null);
  const [vulnerabilities,setVulnerabilities]=useState<AssetVulnerability[]>([]);
  const [exposure,setExposure]=useState<ExposureAssessment|null>(null);
  const [risk,setRisk]=useState<RiskResult|null>(null);
  const [search,setSearch]=useState('');
  const [searchResults,setSearchResults]=useState<VulnerabilityDetails[]>([]);
  const [message,setMessage]=useState<string|null>(null);
  const [error,setError]=useState<string|null>(null);
  const [busy,setBusy]=useState(false);

  useEffect(()=>{void getGraph().then(g=>setAssets(g.nodes.map(n=>n.data))).catch(()=>setAssets([]));},[]);
  useEffect(()=>{
    if(!routeId){setAsset(null);return;}
    setError(null);setMessage(null);
    void Promise.all([getAsset(routeId),getAssetVulnerabilities(routeId),getAssetExposure(routeId),getAssetRisk(routeId)])
      .then(([a,v,e,r])=>{setAsset(a);setVulnerabilities(v);setExposure(e);setRisk(r)})
      .catch(e=>setError(e instanceof Error?e.message:'Unable to load asset details.'));
  },[routeId]);

  const reload=async()=>{
    if(!routeId)return;
    const [v,e,r]=await Promise.all([getAssetVulnerabilities(routeId),getAssetExposure(routeId),getAssetRisk(routeId)]);
    setVulnerabilities(v);setExposure(e);setRisk(r);
  };
  const searchNvd=async(event:FormEvent)=>{event.preventDefault();setBusy(true);setError(null);try{const r=await searchVulnerabilities(search.trim());setSearchResults(r.items);if(!r.items.length)setMessage('No candidate CVEs returned by NVD.');}catch(e){setError(e instanceof Error?e.message:'NVD search failed.')}finally{setBusy(false)}};
  const attach=async(cve:string)=>{if(!asset)return;setBusy(true);setError(null);try{await attachAssetVulnerability(asset.id,{cve_id:cve,evidence:'Manually reviewed candidate from NVD search',match_type:'manual',status:'potential'});setMessage(`${cve} attached for review as a potential match.`);await reload()}catch(e){setError(e instanceof Error?e.message:'Unable to attach CVE')}finally{setBusy(false)}};
  const remove=async(cve:string)=>{if(!asset||!window.confirm(`Remove ${cve} from ${asset.name}?`))return;setBusy(true);try{await removeAssetVulnerability(asset.id,cve);await reload();setMessage(`${cve} removed.`)}catch(e){setError(e instanceof Error?e.message:'Unable to remove CVE')}finally{setBusy(false)}};
  const confirm=async(v:AssetVulnerability)=>{if(!asset)return;setBusy(true);try{await updateAssetVulnerability(asset.id,v.cve_id,{status:'accepted',match_type:'confirmed'});await reload();setMessage(`${v.cve_id} marked confirmed.`)}catch(e){setError(e instanceof Error?e.message:'Unable to update association')}finally{setBusy(false)}};
  const refresh=async()=>{if(!asset)return;setBusy(true);setError(null);try{await refreshAssetVulnerabilities(asset.id);await recalculateAssetRisk(asset.id);await reload();setMessage('CVE metadata and risk refreshed.')}catch(e){setError(e instanceof Error?e.message:'Refresh failed')}finally{setBusy(false)}};
  const riskScore=useMemo(()=>risk?.overall_score??asset?.risk_score??0,[risk,asset]);

  return <main className="app-shell"><Sidebar active="assets"/><div className="workspace"><header className="workspace-header"><div className="workspace-breadcrumb">Network Twin / <b>Assets</b></div><div className="system-status"><span className="status-dot"/>Systems Online</div></header><section className="workspace-main">
    {!asset ? <>
      <div className="page-heading"><div><p className="eyebrow">Infrastructure inventory</p><h1>Assets</h1><p>Live assets discovered and managed through the NETRA backend.</p></div></div>
      {error?<p className="form-message error" role="alert">{error}</p>:null}
      <section className="inventory-panel"><div className="inventory-heading"><span>Asset</span><span>Type / IP</span><span>Exposure</span><span>Criticality</span><span>Action</span></div>{assets.map(a=><button type="button" className="inventory-row" key={a.id} onClick={()=>window.location.hash=`assets/${encodeURIComponent(a.id)}`}><span><b>{a.name}</b><small>{a.id}</small></span><span>{a.type}<small><br/>{a.ip||'No IP'}</small></span><span>{a.exposure||'Unknown'}</span><span className={`criticality ${(a.criticality||'unknown').toLowerCase()}`}>{a.criticality||'Unknown'}</span><span className="row-action">Details →</span></button>)}</section>
    </> : <>
      <div className="page-heading"><div><p className="eyebrow">Network Twin / Asset Details</p><h1>{asset.name}</h1><p><span className="mono">{asset.id}</span> · {asset.type}</p></div><div className="header-actions"><a className="secondary-btn" href="#assets" style={{textDecoration:'none'}}>Back to assets</a></div></div>
      <div className="details-layout">
        <div>
          <section className="detail-card"><h2>Asset Overview</h2><div className="detail-grid"><div className="detail-item"><span>ID</span><strong>{asset.id}</strong></div><div className="detail-item"><span>Type</span><strong>{asset.type}</strong></div><div className="detail-item"><span>IP address</span><strong>{asset.ip||'N/A'}</strong></div><div className="detail-item"><span>Operating system</span><strong>{asset.os||'N/A'}</strong></div><div className="detail-item"><span>Ports</span><strong>{asset.ports?.length?asset.ports.join(', '):'None'}</strong></div><div className="detail-item"><span>Exposure</span><strong>{exposure?.exposure_level||asset.exposure||'unknown'}</strong></div><div className="detail-item"><span>Criticality</span><strong>{asset.criticality||'unknown'}</strong></div><div className="detail-item"><span>Software</span><strong>{asset.software?.length?asset.software.map(s=>`${s.product}${s.version?` ${s.version}`:''}`).join(', '):'Not inventoried'}</strong></div></div></section>
          <section className="detail-card" style={{marginTop:12}}><div className="security-heading"><h2>Vulnerabilities ({vulnerabilities.length})</h2><button type="button" className="secondary-btn" onClick={()=>void refresh()} disabled={busy}>Refresh metadata</button></div>{vulnerabilities.length===0?<p className="form-help">No associated CVEs.</p>:<div className="cve-table">{vulnerabilities.map(v=><article className="cve-row" key={v.cve_id}><strong>{v.cve_id}</strong><span className={`status-badge ${v.match_type}`}>{v.match_type}</span><p>{v.vulnerability.description||'No description available.'}<br/>Severity: {v.vulnerability.severity||'unknown'} · CVSS: {v.vulnerability.cvss_score!=null?v.vulnerability.cvss_score:'unavailable'} · Status: {v.status}</p><div className="vulnerability-actions">{v.match_type!=='confirmed'?<button type="button" className="secondary-btn" onClick={()=>void confirm(v)} disabled={busy}>Confirm</button>:null}<button type="button" className="secondary-btn danger" onClick={()=>void remove(v.cve_id)} disabled={busy}>Remove</button></div></article>)}</div>}</section>
          <section className="detail-card" style={{marginTop:12}}><h2>NVD candidate search</h2><form className="nvd-search" onSubmit={searchNvd}><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="nginx 1.25 / CVE keyword" required/><button type="submit" className="primary-btn" disabled={busy||!search.trim()}>{busy?'Searching…':'Search NVD'}</button></form><div className="cve-table">{searchResults.map(v=><article className="cve-row" key={v.cve_id}><strong>{v.cve_id}</strong><span>{v.cvss_score!=null?v.cvss_score:'No CVSS'}</span><p>{v.description||'No description available.'}</p><button type="button" className="secondary-btn" onClick={()=>void attach(v.cve_id)} disabled={busy}>Attach</button></article>)}</div></section>
        </div>
        <aside>
          <section className="detail-card"><h2>Risk Overview</h2><span className="metric-label">Overall risk score</span><strong className="metric-value">{riskScore}<small>/100</small></strong><div className="risk-meter"><i style={{width:`${Math.max(0,Math.min(100,riskScore))}%`}}/></div>{risk?<><span className={`risk-badge ${risk.risk_level}`}>{risk.risk_level}</span><p className="form-help" style={{marginTop:10,lineHeight:1.6}}>{risk.explanation}</p><div className="risk-factors"><span>Vulnerability {risk.vulnerability_contribution}</span><span>Exposure {risk.exposure_contribution}</span><span>Connectivity {risk.connectivity_contribution}</span><span>Criticality {risk.criticality_contribution}</span></div></>:null}</section>
          {exposure?.uncertainty.length?<section className="detail-card" style={{marginTop:12}}><h2>Assessment uncertainty</h2><p className="form-help">{exposure.uncertainty.join('; ')}</p></section>:null}
        </aside>
      </div>
      {message?<p className="form-message success" style={{marginTop:12}}>{message}</p>:null}{error?<p className="form-message error" role="alert" style={{marginTop:12}}>{error}</p>:null}
    </>}
  </section></div></main>;
}
