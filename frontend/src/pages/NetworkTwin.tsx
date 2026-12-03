import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import AssetPanel from '../components/AssetPanel';
import InfrastructureGraph from '../components/InfrastructureGraph';
import {
  API_BASE_URL,
  ApiError,
  createAsset,
  createConnection,
  getGraph,
  getRiskSummary,
  getAttackPaths,
  simulateCompromise,
  type Asset,
  type AssetCreateInput,
  type GraphEdge,
  type GraphNode,
  type RiskSummary,
  type AttackPathResponse,
  type PropagationResult,
} from '../services/api';

type LoadState = 'loading' | 'ready' | 'empty' | 'error';

interface AssetFormState {
  id: string;
  name: string;
  type: string;
  ip: string;
  os: string;
  ports: string;
  exposure: string;
  criticality: string;
}

interface ConnectionFormState {
  source: string;
  target: string;
  protocol: string;
  port: string;
  allowed: string;
  evidence: string;
}

const initialAssetForm: AssetFormState = {
  id: '',
  name: '',
  type: '',
  ip: '',
  os: '',
  ports: '',
  exposure: '',
  criticality: '',
};

const initialConnectionForm: ConnectionFormState = {
  source: '',
  target: '',
  protocol: '',
  port: '',
  allowed: 'true',
  evidence: '',
};

function parsePorts(value: string): number[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map((item) => Number(item))
    .filter((item) => Number.isInteger(item) && item >= 0 && item <= 65535);
}

function formatPorts(ports: number[] | undefined): string {
  if (!ports || ports.length === 0) return 'None';
  return ports.join(', ');
}

function errorText(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return 'An unexpected error occurred.';
}

export default function NetworkTwin() {
  const [nodes, setNodes] = useState<GraphNode[]>([]);
  const [edges, setEdges] = useState<GraphEdge[]>([]);
  const [loadState, setLoadState] = useState<LoadState>('loading');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [selectedAssetId, setSelectedAssetId] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [riskSummary, setRiskSummary] = useState<RiskSummary | null>(null);
  const [entryAssetId, setEntryAssetId] = useState('');
  const [targetAssetId, setTargetAssetId] = useState('');
  const [attackPaths, setAttackPaths] = useState<AttackPathResponse | null>(null);
  const [selectedPathId, setSelectedPathId] = useState<string | null>(null);
  const [propagation, setPropagation] = useState<PropagationResult | null>(null);
  const [simulationAssetId, setSimulationAssetId] = useState('');
  const [attackBusy, setAttackBusy] = useState(false);
  const [attackError, setAttackError] = useState<string | null>(null);
  const [highlightNodeIds, setHighlightNodeIds] = useState<string[]>([]);
  const [highlightEdgeIds, setHighlightEdgeIds] = useState<string[]>([]);
  const [highlightActive, setHighlightActive] = useState(false);

  const [assetForm, setAssetForm] = useState<AssetFormState>(initialAssetForm);
  const [connectionForm, setConnectionForm] = useState<ConnectionFormState>(initialConnectionForm);
  const [assetSubmitting, setAssetSubmitting] = useState(false);
  const [connectionSubmitting, setConnectionSubmitting] = useState(false);
  const [assetFormMessage, setAssetFormMessage] = useState<string | null>(null);
  const [assetFormError, setAssetFormError] = useState<string | null>(null);
  const [connectionFormMessage, setConnectionFormMessage] = useState<string | null>(null);
  const [connectionFormError, setConnectionFormError] = useState<string | null>(null);
  const [activeDrawer, setActiveDrawer] = useState<'asset' | 'connection' | 'details' | null>(null);

  const loadGraph = useCallback(async (showRefreshing = false) => {
    if (showRefreshing) {
      setIsRefreshing(true);
    } else {
      setLoadState('loading');
    }
    setErrorMessage(null);

    try {
      const [graph, summary] = await Promise.all([
        getGraph(),
        getRiskSummary().catch(() => null),
      ]);
      setRiskSummary(summary);
      const nextNodes = Array.isArray(graph.nodes) ? graph.nodes : [];
      const nextEdges = Array.isArray(graph.edges) ? graph.edges : [];
      setNodes(nextNodes);
      setEdges(nextEdges);
      setLoadState(nextNodes.length === 0 ? 'empty' : 'ready');

      setSelectedAssetId((current) => {
        if (!current) return null;
        return nextNodes.some((node) => node.id === current) ? current : null;
      });
    } catch (error) {
      setNodes([]);
      setEdges([]);
      setSelectedAssetId(null);
      setLoadState('error');
      setErrorMessage(errorText(error));
    } finally {
      setIsRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadGraph();
  }, [loadGraph]);

  const assets = useMemo<Asset[]>(() => nodes.map((node) => node.data), [nodes]);
  const selectedAsset = useMemo<Asset | null>(
    () => assets.find((asset) => asset.id === selectedAssetId) ?? null,
    [assets, selectedAssetId],
  );

  const statsLabel = useMemo(() => {
    if (loadState === 'loading') return 'Loading topology...';
    if (loadState === 'error') return 'Backend unavailable';
    return `${assets.length} assets / ${edges.length} connections`;
  }, [assets.length, edges.length, loadState]);

  const handleAssetSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setAssetFormError(null);
    setAssetFormMessage(null);

    const payload: AssetCreateInput = {
      id: assetForm.id.trim(),
      name: assetForm.name.trim(),
      type: assetForm.type.trim(),
      ip: assetForm.ip.trim() || null,
      os: assetForm.os.trim() || null,
      ports: parsePorts(assetForm.ports),
      exposure: assetForm.exposure.trim() || null,
      criticality: assetForm.criticality.trim() || null,
    };

    if (!payload.id || !payload.name || !payload.type) {
      setAssetFormError('ID, name, and type are required.');
      return;
    }

    setAssetSubmitting(true);
    try {
      await createAsset(payload);
      setAssetFormMessage(`Asset "${payload.name}" added successfully.`);
      setAssetForm(initialAssetForm);
      await loadGraph(true);
    } catch (error) {
      setAssetFormError(errorText(error));
    } finally {
      setAssetSubmitting(false);
    }
  };

  const handleConnectionSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setConnectionFormError(null);
    setConnectionFormMessage(null);

    const source = connectionForm.source.trim();
    const target = connectionForm.target.trim();
    if (!source || !target) {
      setConnectionFormError('Source and target assets are required.');
      return;
    }
    if (source === target) {
      setConnectionFormError('Source and target must be different assets.');
      return;
    }

    const portText = connectionForm.port.trim();
    const portValue = portText ? Number(portText) : null;
    if (portText && (!Number.isInteger(portValue) || (portValue ?? -1) < 0 || (portValue ?? 70000) > 65535)) {
      setConnectionFormError('Port must be an integer between 0 and 65535.');
      return;
    }

    setConnectionSubmitting(true);
    try {
      await createConnection(source, {
        target,
        protocol: connectionForm.protocol.trim() || null,
        port: portValue,
        allowed: connectionForm.allowed === 'unknown' ? null : connectionForm.allowed === 'true',
        evidence: connectionForm.evidence.trim() || null,
      });
      setConnectionFormMessage(`Connection "${source}" → "${target}" created successfully.`);
      setConnectionForm((current) => ({ ...initialConnectionForm, source: current.source, target: '' }));
      await loadGraph(true);
    } catch (error) {
      setConnectionFormError(errorText(error));
    } finally {
      setConnectionSubmitting(false);
    }
  };

  const analyzeAttackPaths = async (event: FormEvent) => {
    event.preventDefault();
    if (!entryAssetId || !targetAssetId) {
      setAttackError('Select both an entry asset and a target asset.');
      return;
    }
    setAttackBusy(true);
    setAttackError(null);
    setPropagation(null);
    setHighlightActive(false);
    try {
      const result = await getAttackPaths(entryAssetId, targetAssetId);
      setAttackPaths(result);
      setSelectedPathId(result.shortest_path);
      if (result.shortest_path) {
        const shortest = result.paths.find((path) => path.path_id === result.shortest_path);
        if (shortest) {
          setHighlightNodeIds(shortest.assets);
          setHighlightEdgeIds(shortest.edges.map((edge) => `${edge.source}->${edge.target}`));
          setHighlightActive(true);
        }
      } else {
        setHighlightNodeIds([]);
        setHighlightEdgeIds([]);
      }
    } catch (error) {
      setAttackError(errorText(error));
      setAttackPaths(null);
    } finally {
      setAttackBusy(false);
    }
  };

  const selectAttackPath = (pathId: string) => {
    setSelectedPathId(pathId);
    const path = attackPaths?.paths.find((item) => item.path_id === pathId);
    if (!path) return;
    setHighlightNodeIds(path.assets);
    setHighlightEdgeIds(path.edges.map((edge) => `${edge.source}->${edge.target}`));
    setHighlightActive(true);
  };

  const runCompromiseSimulation = async (event: FormEvent) => {
    event.preventDefault();
    if (!simulationAssetId) {
      setAttackError('Select a starting asset for the hypothetical simulation.');
      return;
    }
    setAttackBusy(true);
    setAttackError(null);
    setAttackPaths(null);
    try {
      const result = await simulateCompromise(simulationAssetId);
      setPropagation(result);
      setHighlightNodeIds(result.affected_asset_ids);
      setHighlightEdgeIds(result.traversed_connections.map((connection) => `${connection.source}->${connection.target}`));
      setHighlightActive(true);
    } catch (error) {
      setAttackError(errorText(error));
      setPropagation(null);
    } finally {
      setAttackBusy(false);
    }
  };

  const resetAttackHighlight = () => {
    setHighlightActive(false);
    setHighlightNodeIds([]);
    setHighlightEdgeIds([]);
    setSelectedPathId(null);
    setPropagation(null);
    setAttackPaths(null);
  };

  return (
    <main className="app-shell">
      <aside className="sidebar">
        <div className="sidebar-brand"><a className="brand" href="#home"><span className="brand-mark"><i/><i/><i/></span><span className="brand-word">NETRA</span></a></div>
        <nav className="sidebar-nav" aria-label="Primary">
          <div><p className="nav-section-label">Environment</p><div className="nav-list">
            <a className="nav-link" href="#home"><svg viewBox="0 0 24 24"><path d="M3 11l9-7 9 7v9h-6v-6H9v6H3z"/></svg><span>Home</span></a>
            <a className="nav-link active" href="#network-twin"><svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/></svg><span>Network Twin</span></a>
            <a className="nav-link" href="#cloud-twin"><svg viewBox="0 0 24 24"><path d="M7 18h11a4 4 0 0 0 0-8 6 6 0 0 0-11-2 5 5 0 0 0 0 10z"/></svg><span>Cloud Twin</span></a>
          </div></div>
        </nav>
        <div className="sidebar-footer">NETRA<br/>Digital Twin</div>
      </aside>

      <div className="workspace">
        <header className="workspace-header">
          <div className="workspace-breadcrumb">Infrastructure / <b>Network Twin</b></div>
          <div className="system-status"><span className="status-dot"/>Systems Online</div>
        </header>
        <section className="workspace-main" aria-labelledby="network-title">
          <div className="page-heading">
            <div><p className="eyebrow">Cybersecurity digital twin</p><h1 id="network-title">Network Topology</h1><p>Live digital twin of your on-premise infrastructure. Visualize assets, relationships, exposure, vulnerabilities and potential attack paths.</p></div>
            <div className="header-actions"><button type="button" className="secondary-btn" onClick={() => void loadGraph(true)} disabled={isRefreshing || loadState === 'loading'}>{isRefreshing ? 'Refreshing…' : 'Refresh graph'}</button></div>
          </div>

          {riskSummary ? (
            <section className="summary-grid" aria-label="Infrastructure risk summary">
              <article className="metric-card"><span className="metric-label">Total assets</span><strong className="metric-value">{riskSummary.total_assets}</strong></article>
              <article className="metric-card"><span className="metric-label">Connections</span><strong className="metric-value">{edges.length}</strong></article>
              <article className="metric-card"><span className="metric-label">Distinct CVEs</span><strong className="metric-value">{riskSummary.distinct_associated_cves}</strong></article>
              <article className="metric-card"><span className="metric-label">Confirmed exposure</span><strong className="metric-value">{riskSummary.confirmed_vulnerability_assets}</strong></article>
              <article className={`metric-card risk-${riskSummary.overall_infrastructure_risk}`}><span className="metric-label">Overall risk</span><strong className="metric-value">{riskSummary.overall_infrastructure_risk}<small> / tier</small></strong></article>
            </section>
          ) : (
            <section className="summary-grid"><article className="metric-card"><span className="metric-label">Total assets</span><strong className="metric-value">{assets.length}</strong></article><article className="metric-card"><span className="metric-label">Connections</span><strong className="metric-value">{edges.length}</strong></article></section>
          )}

          <section className="graph-workspace" aria-label="Network topology workspace">
            <div className="graph-panel">
              {loadState === 'loading' ? <div className="state-panel"><h2>Loading topology</h2><p>Fetching live assets and connections from the NETRA backend.</p></div> : null}
              {loadState === 'error' ? <div className="state-panel error" role="alert"><h2>Unable to load topology</h2><p>{errorMessage || 'The backend is unavailable.'}</p><p className="state-help">Ensure FastAPI is running and Neo4j is reachable.</p><button type="button" className="primary-btn" onClick={() => void loadGraph()}>Retry</button></div> : null}
              {loadState === 'empty' ? <div className="state-panel"><h2>No topology data found</h2><p>The Neo4j digital twin is reachable but contains no network assets yet.</p></div> : null}
              {loadState === 'ready' ? <InfrastructureGraph nodes={nodes} edges={edges} selectedAssetId={selectedAssetId} onSelectAsset={setSelectedAssetId} highlightedNodeIds={highlightNodeIds} highlightedEdgeIds={highlightEdgeIds} highlightActive={highlightActive}/> : null}
            </div>
            <aside className="quick-actions">
              <h2>Quick actions</h2>
              <button type="button" className="quick-action crimson" onClick={() => setActiveDrawer('asset')}><strong>+ Add Asset</strong><span>Create infrastructure node</span></button>
              <button type="button" className="quick-action violet" onClick={() => setActiveDrawer('connection')}><strong>Create Connection</strong><span>Add directed relationship</span></button>
              <button type="button" className="quick-action" onClick={() => setActiveDrawer('details')} disabled={!selectedAsset}><strong>Asset Details</strong><span>{selectedAsset ? 'View risk, CVEs and NVD' : 'Select an asset first'}</span></button>
              <button type="button" className="quick-action" onClick={() => { window.location.hash = 'network-analysis'; }}><strong>Analyze Infrastructure</strong><span>Open network analysis</span></button>
            </aside>
          </section>

          {selectedAsset ? (
            <section className="asset-preview-strip" aria-label="Selected asset preview">
              <span>Asset<strong>{selectedAsset.name}</strong></span><span>Asset ID<strong>{selectedAsset.id}</strong></span><span>IP address<strong>{selectedAsset.ip || 'N/A'}</strong></span><span>Exposure<strong>{selectedAsset.exposure || 'unknown'}</strong></span><span>Criticality<strong>{selectedAsset.criticality || 'unknown'}</strong></span><span><button type="button" className="secondary-btn" onClick={() => { window.location.hash = `assets/${encodeURIComponent(selectedAsset.id)}`; }}>View details →</button></span>
            </section>
          ) : null}

          <section className="inventory-panel" aria-label="Asset inventory">
            <div className="inventory-heading"><span>Asset</span><span>Type / IP</span><span>Exposure</span><span>Criticality</span><span>Action</span></div>
            {assets.length === 0 ? <div className="inventory-empty">No assets to display.</div> : assets.map((asset) => (
              <button type="button" className={`inventory-row${selectedAssetId === asset.id ? ' selected' : ''}`} key={asset.id} onClick={() => setSelectedAssetId(asset.id)}>
                <span><b>{asset.name}</b><small>{asset.id}</small></span>
                <span>{asset.type}<small><br/>{asset.ip || 'No IP'}</small></span>
                <span>{asset.exposure || 'Unknown'}</span>
                <span className={`criticality ${(asset.criticality || 'unknown').toLowerCase()}`}>{asset.criticality || 'Unknown'}</span>
                <span className="row-action" onClick={(event) => { event.stopPropagation(); window.location.hash = `assets/${encodeURIComponent(asset.id)}`; }}>Details →</span>
              </button>
            ))}
          </section>
        </section>
      </div>

      {activeDrawer ? (
        <div className="drawer-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setActiveDrawer(null); }}>
          <aside className="drawer" role="dialog" aria-modal="true" aria-label={activeDrawer === 'asset' ? 'Add infrastructure asset' : activeDrawer === 'details' ? 'Asset details and vulnerability search' : 'Create connection'}>
            <div className="drawer-header"><div><p className="eyebrow">Network twin</p><h2>{activeDrawer === 'asset' ? 'Add Infrastructure Asset' : activeDrawer === 'details' ? 'Asset Details' : 'Create Connection'}</h2></div><button type="button" className="drawer-close" onClick={() => setActiveDrawer(null)} aria-label="Close">×</button></div>
            {activeDrawer === 'details' ? (
              <div style={{marginTop:16}}>
                <AssetPanel
                  asset={selectedAsset}
                  onClose={() => setActiveDrawer(null)}
                  onAssetUpdated={() => void loadGraph(true)}
                />
              </div>
            ) : activeDrawer === 'asset' ? (
              <form className="twin-form" style={{marginTop:18}} onSubmit={handleAssetSubmit}>
                <div className="form-grid">
                  <label><span>Asset ID *</span><input value={assetForm.id} onChange={(e) => setAssetForm({ ...assetForm, id:e.target.value })} placeholder="web-02" required/></label>
                  <label><span>Name *</span><input value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name:e.target.value })} placeholder="Secondary Web Server" required/></label>
                  <label><span>Type *</span><input value={assetForm.type} onChange={(e) => setAssetForm({ ...assetForm, type:e.target.value })} placeholder="web_server" required/></label>
                  <label><span>IP address</span><input value={assetForm.ip} onChange={(e) => setAssetForm({ ...assetForm, ip:e.target.value })} placeholder="10.0.1.20"/></label>
                  <label><span>Operating system</span><input value={assetForm.os} onChange={(e) => setAssetForm({ ...assetForm, os:e.target.value })} placeholder="Ubuntu 24.04"/></label>
                  <label><span>Ports</span><input value={assetForm.ports} onChange={(e) => setAssetForm({ ...assetForm, ports:e.target.value })} placeholder="80, 443"/></label>
                  <label><span>Exposure</span><input value={assetForm.exposure} onChange={(e) => setAssetForm({ ...assetForm, exposure:e.target.value })} placeholder="public / internal"/></label>
                  <label><span>Criticality</span><input value={assetForm.criticality} onChange={(e) => setAssetForm({ ...assetForm, criticality:e.target.value })} placeholder="low / medium / high / critical"/></label>
                </div>
                {assetFormError ? <p className="form-message error" role="alert">{assetFormError}</p>:null}{assetFormMessage ? <p className="form-message success">{assetFormMessage}</p>:null}
                <button type="submit" className="primary-btn" disabled={assetSubmitting}>{assetSubmitting?'Adding asset…':'Add asset'}</button>
              </form>
            ) : (
              <form className="twin-form" style={{marginTop:18}} onSubmit={handleConnectionSubmit}>
                <div className="form-grid">
                  <label><span>Source asset *</span><select value={connectionForm.source} onChange={(e)=>setConnectionForm({...connectionForm,source:e.target.value})} required><option value="">Select source</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}</select></label>
                  <label><span>Target asset *</span><select value={connectionForm.target} onChange={(e)=>setConnectionForm({...connectionForm,target:e.target.value})} required><option value="">Select target</option>{assets.map(a=><option key={a.id} value={a.id}>{a.name} ({a.id})</option>)}</select></label>
                  <label><span>Protocol</span><input value={connectionForm.protocol} onChange={(e)=>setConnectionForm({...connectionForm,protocol:e.target.value})} placeholder="tcp"/></label>
                  <label><span>Port</span><input value={connectionForm.port} onChange={(e)=>setConnectionForm({...connectionForm,port:e.target.value})} placeholder="443" inputMode="numeric"/></label>
                  <label><span>Allowed</span><select value={connectionForm.allowed} onChange={(e)=>setConnectionForm({...connectionForm,allowed:e.target.value})}><option value="true">Allowed</option><option value="false">Denied</option><option value="unknown">Unknown</option></select></label>
                  <label className="span-2"><span>Evidence</span><input value={connectionForm.evidence} onChange={(e)=>setConnectionForm({...connectionForm,evidence:e.target.value})} placeholder="Firewall rule / security group"/></label>
                </div>
                {connectionFormError?<p className="form-message error" role="alert">{connectionFormError}</p>:null}{connectionFormMessage?<p className="form-message success">{connectionFormMessage}</p>:null}
                <button type="submit" className="primary-btn" disabled={connectionSubmitting || assets.length<2}>{connectionSubmitting?'Creating connection…':'Create connection'}</button>
                {assets.length<2?<p className="form-help">Add at least two assets to create a connection.</p>:null}
              </form>
            )}
          </aside>
        </div>
      ) : null}
    </main>
  );
}
