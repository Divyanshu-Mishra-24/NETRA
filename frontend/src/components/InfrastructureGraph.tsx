import { useMemo } from 'react';
import {
  Background,
  Controls,
  MarkerType,
  MiniMap,
  ReactFlow,
  type Edge,
  type Node,
  type NodeMouseHandler,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import type { Asset, ConnectionData, GraphEdge, GraphNode } from '../services/api';

export type AssetFlowNode = Node<Asset, 'asset'>;
export type ConnectionFlowEdge = Edge<ConnectionData>;

function shortLabel(value: string | null | undefined): string {
  if (!value) return 'n/a';
  return value.length > 24 ? `${value.slice(0, 21)}...` : value;
}

function infrastructureKind(type: string, name: string, id: string): string {
  const value = `${type} ${name} ${id}`.toLowerCase();
  if (value.includes('internet') || value.includes('public internet') || value === 'internet') return 'internet';
  if (value.includes('database') || value.includes('postgres') || value.includes('mysql') || value.includes('db')) return 'database';
  if (value.includes('firewall')) return 'firewall';
  if (value.includes('ids') || value.includes('ips') || value.includes('shield')) return 'security';
  if (value.includes('endpoint') || value.includes('laptop') || value.includes('desktop') || value.includes('client')) return 'endpoint';
  if (value.includes('cloud') || value.includes('ec2') || value.includes('rds') || value.includes('vpc')) return 'cloud';
  if (value.includes('web') || value.includes('nginx') || value.includes('apache')) return 'web';
  if (value.includes('api') || value.includes('application') || value.includes('server')) return 'server';
  return 'server';
}

function InfrastructureIcon({ kind }: { kind: string }) {
  if (kind === 'internet') return <svg viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="20"/><ellipse cx="32" cy="32" rx="9" ry="20"/><path d="M12 32h40M16 20h32M16 44h32"/></svg>;
  if (kind === 'database') return <svg viewBox="0 0 64 64" aria-hidden="true"><ellipse cx="32" cy="17" rx="20" ry="8"/><path d="M12 17v30c0 5 9 9 20 9s20-4 20-9V17M12 32c0 5 9 9 20 9s20-4 20-9"/></svg>;
  if (kind === 'firewall') return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M10 19h44v10H10zm0 12h44v10H10zm0 12h44v10H10z"/><path d="M26 19v10m12-10v10M20 31v10m24-10v10M26 43v10m12-10v10"/></svg>;
  if (kind === 'security') return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M32 8l18 7v13c0 13-7 21-18 28-11-7-18-15-18-28V15z"/><path d="M22 33l7 7 14-16"/></svg>;
  if (kind === 'endpoint') return <svg viewBox="0 0 64 64" aria-hidden="true"><rect x="10" y="13" width="44" height="31" rx="3"/><path d="M25 51h14M32 44v7M15 39h34"/></svg>;
  if (kind === 'cloud') return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 47h30a10 10 0 0 0 1-20 16 16 0 0 0-30-3 12 12 0 0 0-1 23z"/></svg>;
  if (kind === 'web') return <svg viewBox="0 0 64 64" aria-hidden="true"><path d="M18 43h28a9 9 0 0 0 0-18 13 13 0 0 0-25-3A10 10 0 0 0 18 43z"/><circle cx="32" cy="34" r="8"/><path d="M24 34h16M32 26c3 4 3 12 0 16"/></svg>;
  return <svg viewBox="0 0 64 64" aria-hidden="true"><rect x="11" y="8" width="42" height="48" rx="5"/><path d="M18 22h28M18 42h28"/><circle cx="22" cy="15" r="2"/><circle cx="22" cy="32" r="2"/><circle cx="22" cy="49" r="2"/></svg>;
}

function AssetNodeCard({ data, selected }: NodeProps<AssetFlowNode>) {
  const criticality = String(data.criticality || 'unknown').toLowerCase();
  const riskLevel = String(data.risk_level || '').toLowerCase();
  const kind = infrastructureKind(String(data.type || ''), String(data.name || ''), String(data.id || ''));
  return (
    <div className={`infra-node infra-node-${kind} risk-${riskLevel || 'unknown'} criticality-${criticality}${selected ? ' selected' : ''}`}>
      <div className="infra-node-icon">
        <InfrastructureIcon kind={kind}/>
      </div>
      <strong className="infra-node-name">{String(data.name || data.id)}</strong>
      <span className="infra-node-id">{String(data.id)}</span>
      <span className={`infra-node-risk risk-text ${riskLevel || criticality || 'unknown'}`}>{String(riskLevel || criticality || 'unknown')}</span>
    </div>
  );
}

const nodeTypes = {
  asset: AssetNodeCard,
};

function toFlowNode(node: GraphNode): AssetFlowNode {
  return {
    id: node.id,
    type: 'asset',
    position: node.position || { x: 0, y: 0 },
    data: node.data,
    draggable: true,
  };
}

function edgeLabel(edge: GraphEdge): string {
  if (edge.label) return edge.label;
  const protocol = edge.data?.protocol ? edge.data.protocol.toUpperCase() : 'TCP';
  const port = edge.data?.port != null ? `:${edge.data.port}` : '';
  return `${protocol}${port}`;
}

function toFlowEdge(
  edge: GraphEdge,
  highlightedEdgeIds: string[] = [],
  highlightActive = false,
): ConnectionFlowEdge {
  const allowed = edge.data?.allowed;
  const stroke = allowed === false ? '#776b71' : '#00D9FF';
  const highlighted = highlightedEdgeIds.includes(edge.id);
  return {
    id: edge.id,
    source: edge.source,
    target: edge.target,
    type: 'smoothstep',
    label: edgeLabel(edge),
    data: edge.data,
    animated: allowed === true,
    markerEnd: { type: MarkerType.ArrowClosed, color: highlightActive && highlighted ? '#A3FF12' : stroke },
    style: {
      stroke: highlightActive && highlighted ? '#A3FF12' : stroke,
      strokeWidth: highlightActive && highlighted ? 4 : 2,
      opacity: highlightActive && !highlighted ? 0.18 : 1,
      strokeDasharray: allowed === true ? '7 5' : undefined,
    },
    labelStyle: { fill: '#b8aab1', fontSize: 12, fontWeight: 600 },
    labelBgStyle: { fill: '#0B2419', fillOpacity: 0.96 },
    labelBgPadding: [4, 2],
    labelBgBorderRadius: 3,
  };
}

interface InfrastructureGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  selectedAssetId: string | null;
  onSelectAsset: (assetId: string | null) => void;
  highlightedNodeIds?: string[];
  highlightedEdgeIds?: string[];
  highlightActive?: boolean;
}

export default function InfrastructureGraph({
  nodes,
  edges,
  selectedAssetId,
  onSelectAsset,
  highlightedNodeIds = [],
  highlightedEdgeIds = [],
  highlightActive = false,
}: InfrastructureGraphProps) {
  const selectedConnectionIds = useMemo(() => {
    if (!selectedAssetId || highlightActive) return highlightedEdgeIds;
    return edges
      .filter((edge) => edge.source === selectedAssetId || edge.target === selectedAssetId)
      .map((edge) => edge.id);
  }, [edges, selectedAssetId, highlightActive, highlightedEdgeIds]);

  const selectedRelatedNodeIds = useMemo(() => {
    if (!selectedAssetId || highlightActive) return highlightedNodeIds;
    const related = new Set<string>([selectedAssetId]);
    edges.forEach((edge) => {
      if (edge.source === selectedAssetId) related.add(edge.target);
      if (edge.target === selectedAssetId) related.add(edge.source);
    });
    return Array.from(related);
  }, [edges, selectedAssetId, highlightActive, highlightedNodeIds]);

  const flowNodes = useMemo(
    () => toFlowNodes(nodes, selectedAssetId, selectedRelatedNodeIds, highlightActive || !!selectedAssetId),
    [nodes, selectedAssetId, selectedRelatedNodeIds, highlightActive],
  );
  const flowEdges = useMemo(
    () => edges.map((edge) => toFlowEdge(edge, selectedConnectionIds, highlightActive || !!selectedAssetId)),
    [edges, selectedConnectionIds, highlightActive, selectedAssetId],
  );

  const onNodeClick: NodeMouseHandler = (_, node) => {
    onSelectAsset(node.id);
  };

  return (
    <div className="graph-canvas" aria-label="Interactive network topology graph">
      <ReactFlow
        nodes={flowNodes}
        edges={flowEdges}
        nodeTypes={nodeTypes}
        onNodeClick={onNodeClick}
        onPaneClick={() => onSelectAsset(null)}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background gap={24} size={1} color="rgba(0,217,255,0.07)" />
        <MiniMap
          pannable
          zoomable
          nodeColor={(node) => {
            const data = (node.data || {}) as Partial<Asset>;
            const risk = String(data.risk_level || '').toLowerCase();
            if (risk === 'high') return '#A3FF12';
            if (risk === 'medium') return '#00D9FF';
            if (risk === 'low') return '#00E5A0';
            return '#00D9FF';
          }}
          maskColor="rgba(6, 19, 14, 0.7)"
        />
        <Controls />
      </ReactFlow>
    </div>
  );
}

function toFlowNodes(
  nodes: GraphNode[],
  selectedAssetId: string | null,
  highlightedNodeIds: string[],
  highlightActive: boolean,
): AssetFlowNode[] {
  return nodes.map((node) => ({
    ...toFlowNode(node),
    selected: node.id === selectedAssetId,
    style: highlightActive && !highlightedNodeIds.includes(node.id)
      ? { opacity: 0.28 }
      : { opacity: 1 },
  }));
}

export { shortLabel };
