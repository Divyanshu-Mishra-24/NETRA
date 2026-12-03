type CloudAsset = {
  id: string;
  name: string;
  type: string;
  exposure: string;
  criticality: string;
  detail: string;
};

const assets: CloudAsset[] = [
  { id: 'internet', name: 'Public internet', type: 'External', exposure: 'External', criticality: 'Low', detail: '0.0.0.0/0' },
  { id: 'netra-web', name: 'netra-web', type: 'EC2 instance', exposure: 'Public', criticality: 'Medium', detail: '13.234.77.150 / port 80' },
  { id: 'netra-api', name: 'netra-api', type: 'EC2 instance', exposure: 'Internal', criticality: 'High', detail: '10.0.2.26 / port 8000' },
  { id: 'netra-db', name: 'netra-db', type: 'RDS PostgreSQL', exposure: 'Private', criticality: 'Critical', detail: 'ap-south-1 / port 5432' },
];

export default function CloudTwin() {
  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><a className="brand" href="#home"><span className="brand-mark"><i/><i/><i/></span><span className="brand-word">NETRA</span></a></div>
        <nav className="sidebar-nav"><div><p className="nav-section-label">Environment</p><div className="nav-list">
          <a className="nav-link" href="#home"><svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></svg><span>Home</span></a>
          <a className="nav-link" href="#network-twin"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span>Network Twin</span></a>
          <a className="nav-link active" href="#cloud-twin"><svg viewBox="0 0 24 24"><path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0 0 10z"/></svg><span>Cloud Twin</span></a>
        </div></div></nav>
        <div className="sidebar-footer">NETRA<br/>Digital Twin</div>
      </aside>
      <div className="workspace"><header className="workspace-header"><div className="workspace-breadcrumb">Infrastructure / <b>Cloud Twin</b></div><div className="system-status"><span className="status-dot"/>Inventory loaded</div></header>
      <section className="workspace-main" aria-labelledby="cloud-title">
        <div className="page-heading"><div><p className="eyebrow">Cloud twin / AWS fixture</p><h1 id="cloud-title">Cloud Topology</h1><p>VPC services mapped across public, application, and database tiers.</p></div></div>
        <section className="summary-grid"><article className="metric-card"><span className="metric-label">Cloud assets</span><strong className="metric-value">4</strong></article><article className="metric-card"><span className="metric-label">Region</span><strong className="metric-value" style={{fontSize:20}}>ap-south-1</strong></article><article className="metric-card"><span className="metric-label">Environment</span><strong className="metric-value" style={{fontSize:20}}>AWS</strong></article></section>
        <section className="graph-workspace" aria-label="Cloud infrastructure workspace">
          <div className="topology" aria-label="Cloud infrastructure topology">{assets.map((asset, index)=><div className="topology-step" key={asset.id}><article className={`asset-node ${asset.id}`}><span className="node-kind">{asset.type}</span><strong>{asset.name}</strong><span className="node-id">{asset.id}</span><span className={`exposure ${asset.exposure.toLowerCase()}`}>{asset.exposure}</span></article>{index<assets.length-1&&<div className="connection"><span>ALLOWED</span><b>{assets[index+1].detail.match(/port (\d+)/)?.[1]??'VPC'}</b><i/></div>}</div>)}</div>
          <aside className="quick-actions">
            <h2>Quick actions</h2>
            <button type="button" className="quick-action" onClick={() => { window.location.hash = 'cloud-analysis'; }}><strong>Analyze Infrastructure</strong><span>Open cloud analysis</span></button>
          </aside>
        </section>
        <section className="inventory-panel" aria-label="Cloud asset inventory"><div className="inventory-heading"><span>Cloud asset</span><span>Region / endpoint</span><span>Exposure</span><span>Criticality</span><span>Action</span></div>{assets.map(asset=><div className="inventory-row" key={asset.id}><span><b>{asset.name}</b><small>{asset.id}</small></span><span>{asset.detail}</span><span>{asset.exposure}</span><span className={`criticality ${asset.criticality.toLowerCase()}`}>{asset.criticality}</span><span className="row-action">Managed</span></div>)}</section>
      </section></div>
    </main>
  );
}