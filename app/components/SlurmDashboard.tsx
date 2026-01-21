'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import { 
  Activity, 
  Server, 
  Search, 
  Database, 
  List, 
  Grid, 
  Terminal,
  Zap,
  AlertCircle,
  ChevronDown,
  ChevronRight,
  RefreshCw
} from 'lucide-react';
import { parseNodeData, NodeData } from '../lib/slurm';

// Empty data (used as fallback)
const DEFAULT_INPUT = ``;

// Validate and sanitize node data to prevent rendering errors
const validateNode = (node: NodeData): NodeData => {
  return {
    id: node.id || 'unknown',
    name: node.name || 'Unknown Node',
    partitions: Array.isArray(node.partitions) ? node.partitions : [],
    state: node.state || 'UNKNOWN',
    cpu: {
      alloc: isFinite(node.cpu?.alloc) ? Math.max(0, node.cpu.alloc) : 0,
      total: isFinite(node.cpu?.total) ? Math.max(0, node.cpu.total) : 0,
      load: isFinite(node.cpu?.load) ? Math.max(0, node.cpu.load) : 0,
    },
    mem: {
      alloc: isFinite(node.mem?.alloc) ? Math.max(0, node.mem.alloc) : 0,
      total: isFinite(node.mem?.total) ? Math.max(0, node.mem.total) : 0,
      free: isFinite(node.mem?.free) ? Math.max(0, node.mem.free) : 0,
    },
    gpu: {
      alloc: isFinite(node.gpu?.alloc) ? Math.max(0, node.gpu.alloc) : 0,
      total: isFinite(node.gpu?.total) ? Math.max(0, node.gpu.total) : 0,
      model: node.gpu?.model || null,
    },
    features: Array.isArray(node.features) ? node.features : [],
    gres: node.gres || null,
    bootTime: node.bootTime || '',
    version: node.version || '',
  };
};

const UsageBar = ({ used, total, color = "bg-blue-500", label, subLabel }: {
  used: number;
  total: number;
  color?: string;
  label: string;
  subLabel?: string;
}) => {
  const pct = total > 0 ? (used / total) * 100 : 0;
  return (
    <div className="w-full">
      <div className="flex justify-between text-xs mb-1">
        <span className="text-slate-600 font-medium">{label}</span>
        <span className="text-slate-400">{subLabel || `${used} / ${total}`}</span>
      </div>
      <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
        <div 
          className={`h-full ${color} transition-all duration-500`} 
          style={{ width: `${Math.min(pct, 100)}%` }} 
        />
      </div>
    </div>
  );
};

const NodeCard = ({ node }: { node: NodeData }) => {
  const isDown = node.state?.includes('DOWN') || node.state?.includes('DRAIN');
  const isIdle = node.state === 'IDLE';
  
  const cpuPct = node.cpu?.total > 0 ? (node.cpu.alloc / node.cpu.total) * 100 : 0;
  const gpuPct = node.gpu?.total > 0 ? (node.gpu.alloc / node.gpu.total) * 100 : 0;
  
  // Status Color Logic
  const statusColor = isDown ? 'bg-red-50 border-red-200' 
    : isIdle ? 'bg-emerald-50 border-emerald-200'
    : 'bg-white border-slate-200';

  return (
    <div className={`rounded-xl border p-4 shadow-sm hover:shadow-md transition-shadow ${statusColor}`}>
      <div className="flex justify-between items-start mb-3">
        <div>
          <h3 className="font-bold text-slate-800 text-sm">{node.name}</h3>
          <div className="flex flex-wrap gap-1 mt-1">
            {node.partitions.map(p => (
              <span key={p} className="text-[10px] bg-slate-200 text-slate-600 px-1.5 py-0.5 rounded">
                {p}
              </span>
            ))}
          </div>
        </div>
        <span className={`text-[10px] font-bold px-2 py-1 rounded uppercase ${
          isDown ? 'bg-red-100 text-red-700' :
          isIdle ? 'bg-emerald-100 text-emerald-700' :
          'bg-blue-100 text-blue-700'
        }`}>
          {node.state}
        </span>
      </div>

      <div className="space-y-3">
        <UsageBar 
          label="CPU Cores" 
          used={node.cpu.alloc} 
          total={node.cpu.total} 
          color={'bg-blue-500'}
        />
        
        <UsageBar 
          label="Memory (MB)" 
          used={node.mem.alloc} 
          total={node.mem.total} 
          color="bg-purple-500"
          subLabel={`${Math.round(node.mem.alloc/1024)}G / ${Math.round(node.mem.total/1024)}G`}
        />

        {node.gpu.total > 0 && (
          <UsageBar 
            label={node.gpu.model ? `GPU (${node.gpu.model})` : 'GPU'}
            used={node.gpu.alloc}
            total={node.gpu.total}
            color="bg-amber-500"
            subLabel={`${node.gpu.alloc} / ${node.gpu.total}`}
          />
        )}

        <div className="pt-2 flex justify-between items-center border-t border-slate-100/50">
           <div className="flex items-center gap-1.5" title="CPU Load">
              <Activity className="w-3 h-3 text-slate-400" />
              <span className="text-xs text-slate-600 font-mono">{node.cpu.load.toFixed(2)}</span>
           </div>
           {node.gres && (
             <div className="flex items-center gap-1.5">
               <Zap className="w-3 h-3 text-amber-500" />
               <span className="text-xs text-slate-600">{node.gres}</span>
             </div>
           )}
        </div>
      </div>
    </div>
  );
};

const PartitionRow = ({ name, nodes, isExpanded, onToggle }: { 
  name: string; 
  nodes: NodeData[];
  isExpanded: boolean;
  onToggle: () => void;
}) => {
  // Aggregate stats
  const stats = nodes.reduce((acc, node) => ({
    cpuAlloc: acc.cpuAlloc + node.cpu.alloc,
    cpuTotal: acc.cpuTotal + node.cpu.total,
    memAlloc: acc.memAlloc + node.mem.alloc,
    memTotal: acc.memTotal + node.mem.total,
    gpuAlloc: acc.gpuAlloc + (node.gpu?.alloc || 0),
    gpuTotal: acc.gpuTotal + (node.gpu?.total || 0),
    nodes: acc.nodes + 1,
  }), { cpuAlloc: 0, cpuTotal: 0, memAlloc: 0, memTotal: 0, gpuAlloc: 0, gpuTotal: 0, nodes: 0 });

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      <div 
        className="p-4 hover:bg-slate-50 transition-colors cursor-pointer"
        onClick={onToggle}
      >
        <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
          {/* Name & Count */}
          <div className="md:col-span-3">
            <div className="flex items-center gap-2">
              {isExpanded ? (
                <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
              ) : (
                <ChevronRight className="w-4 h-4 text-slate-400 flex-shrink-0" />
              )}
              <h3 className="font-bold text-slate-800">{name}</h3>
              <span className="text-xs bg-slate-100 text-slate-500 px-2 py-0.5 rounded-full">
                {stats.nodes} Nodes
              </span>
            </div>
          </div>

        {/* CPU Bar */}
        <div className="md:col-span-3">
          <UsageBar 
            label="Aggregate CPU" 
            used={stats.cpuAlloc} 
            total={stats.cpuTotal} 
            color="bg-blue-500"
          />
        </div>

        {/* Memory Bar */}
        <div className="md:col-span-3">
          <UsageBar 
            label="Aggregate RAM" 
            used={stats.memAlloc} 
            total={stats.memTotal} 
            color="bg-purple-500"
            subLabel={`${(stats.memAlloc/1000/1000).toFixed(1)}TB Used`}
          />
        </div>
        
          {/* GPU Bar */}
          {stats.gpuTotal > 0 && (
            <div className="md:col-span-3">
              <UsageBar 
                label="Aggregate GPU" 
                used={stats.gpuAlloc} 
                total={stats.gpuTotal} 
                color="bg-amber-500"
              />
            </div>
          )}
          
        </div>
      </div>
      
      {/* Expanded Node List */}
      {isExpanded && (
        <div className="border-t border-slate-200 bg-slate-50 p-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {nodes.map(node => (
              <NodeCard key={node.id} node={node} />
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default function SlurmDashboard() {
  const [activeTab, setActiveTab] = useState<'overview' | 'nodes'>('overview');
  const [inputText, setInputText] = useState(DEFAULT_INPUT);
  const [nodeData, setNodeData] = useState<NodeData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [expandedPartitions, setExpandedPartitions] = useState<Set<string>>(new Set());

  const loadFromCluster = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const res = await fetch('/api/slurm', { cache: 'no-store' });
      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.message || `Request failed with status ${res.status}`);
      }

      const data = await res.json();
      if (data?.raw) {
        setInputText(data.raw);
      }
      if (Array.isArray(data?.nodes)) {
        const validatedNodes = data.nodes.map(validateNode).filter(node => node.id && node.name);
        setNodeData(validatedNodes);
      }
      setLastUpdated(new Date());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Process data on input change with validation
  useEffect(() => {
    try {
      const data = parseNodeData(inputText);
      const validatedData = data.map(validateNode).filter(node => node.id && node.name);
      setNodeData(validatedData);
    } catch (err) {
      console.error('Error parsing node data:', err);
      setNodeData([]);
    }
  }, [inputText]);

  // Load live data once on mount
  useEffect(() => {
    loadFromCluster();
  }, [loadFromCluster]);

  // Derived state: Partitions
  const partitions = useMemo(() => {
    const map: Record<string, NodeData[]> = {};
    nodeData.forEach(node => {
      node.partitions.forEach(part => {
        if (!map[part]) map[part] = [];
        map[part].push(node);
      });
    });
    return map;
  }, [nodeData]);

  // Cluster groupings
  const clusterGroups = useMemo(() => {
    const groups = {
      'Midway2': ['broadwl', 'broadwl-lc', 'bigmem2', 'gpu2'],
      'DaLI': ['dali'],
      'Midway3': ['caslake', 'bigmem', 'amd-hm', 'amd', 'gpu'],
      'Beagle3': ['beagle3', 'beagle3-bigmem'],
      'MidwaySSD': ['ssd', 'ssd-gpu'],
      'KICP': ['kicp', 'kicp-gpu'],
      'CPP Nodes': [] as string[], // Will be populated with others
    };

    // Find partitions that don't belong to any defined cluster
    const allDefinedPartitions = new Set(
      Object.values(groups).flat().filter(p => p !== '')
    );
    const otherPartitions = Object.keys(partitions).filter(
      p => !allDefinedPartitions.has(p)
    );
    groups['CPP Nodes'] = otherPartitions;

    return groups;
  }, [partitions]);

  // Filtered nodes for Grid View
  const filteredNodes = useMemo(() => {
    if (!searchTerm) return nodeData;
    const lower = searchTerm.toLowerCase();
    return nodeData.filter(n => 
      n.name.toLowerCase().includes(lower) || 
      n.partitions.some(p => p.toLowerCase().includes(lower)) ||
      (n.features && n.features.some(f => f.toLowerCase().includes(lower)))
    );
  }, [nodeData, searchTerm]);

  return (
    <div className="min-h-screen bg-slate-50 font-sans text-slate-900 pb-20">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="bg-blue-600 p-2 rounded-lg">
              <Activity className="w-5 h-5 text-white" />
            </div>
            <span className="font-bold text-xl tracking-tight text-slate-800">Slurm<span className="text-blue-600">Viz</span></span>
          </div>
          
          <div className="flex gap-2 items-center">
            <button 
              onClick={() => setActiveTab('overview')}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'overview' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <List className="w-4 h-4" /> Partition Overview
            </button>
            <button 
              onClick={() => setActiveTab('nodes')}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'nodes' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Grid className="w-4 h-4" /> Node Grid
            </button>
            <button
              onClick={loadFromCluster}
              disabled={loading}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors border ${loading ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'}`}
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                </>
              ) : (
                <>
                  <RefreshCw className="w-4 h-4" />
                </>
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 mb-4 text-sm text-slate-500">
          <div className="flex items-center gap-2">
            <span className="font-medium text-slate-700">Cluster source:</span>
            <code className="px-2 py-1 rounded bg-slate-100 text-slate-700">scontrol show node -o</code>
            {lastUpdated && (
              <span className="text-slate-500">Last updated {lastUpdated.toLocaleTimeString()}</span>
            )}
          </div>
          {error && (
            <div className="flex items-center gap-1 text-amber-700 bg-amber-50 border border-amber-200 px-2 py-1 rounded">
              <AlertCircle className="w-4 h-4" />
              <span>{error}</span>
            </div>
          )}
        </div>
        
        {/* VIEW: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
             <div className="flex justify-between items-end">
               <div>
                  <h2 className="text-2xl font-bold text-slate-800">Partition Allocation</h2>
                  <p className="text-slate-500 mt-1">Resource breakdown by SLURM partition and cluster.</p>
               </div>
               <div className="text-right text-sm text-slate-500">
                  <span className="font-bold text-slate-800">{nodeData.length}</span> Total Nodes Monitored
               </div>
             </div>

             <div className="space-y-8">
               {Object.keys(partitions).length === 0 ? (
                 <div className="p-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                   No partition data found. Check your input format.
                 </div>
               ) : (
                 Object.entries(clusterGroups).map(([clusterName, partitionNames]) => {
                   // Filter out empty clusters and sort alphabetically
                   const clusterPartitions = partitionNames
                     .filter(name => partitions[name] && partitions[name].length > 0)
                     .sort((a, b) => a.localeCompare(b));
                   
                   if (clusterPartitions.length === 0) return null;

                   return (
                     <div key={clusterName} className="space-y-3">
                       <div className="flex items-center gap-3">
                         <h3 className="text-lg font-bold text-slate-700">{clusterName}</h3>
                         <div className="h-px flex-1 bg-slate-200"></div>
                       </div>
                       <div className="grid gap-4">
                         {clusterPartitions.map(partitionName => (
                           <PartitionRow 
                             key={partitionName} 
                             name={partitionName} 
                             nodes={partitions[partitionName]}
                             isExpanded={expandedPartitions.has(partitionName)}
                             onToggle={() => {
                               const newExpanded = new Set(expandedPartitions);
                               if (newExpanded.has(partitionName)) {
                                 newExpanded.delete(partitionName);
                               } else {
                                 newExpanded.add(partitionName);
                               }
                               setExpandedPartitions(newExpanded);
                             }}
                           />
                         ))}
                       </div>
                     </div>
                   );
                 })
               )}
             </div>
          </div>
        )}

        {/* VIEW: NODE GRID */}
        {activeTab === 'nodes' && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <h2 className="text-2xl font-bold text-slate-800">Node Status</h2>
                <p className="text-slate-500 mt-1">Real-time memory and CPU allocation per node.</p>
              </div>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                <input 
                  type="text" 
                  placeholder="Filter nodes, partitions..." 
                  className="pl-10 pr-4 py-2 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500 w-full md:w-64"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
              {filteredNodes.length === 0 ? (
                 <div className="col-span-full py-20 text-center">
                    <p className="text-slate-400">No nodes match your search.</p>
                 </div>
              ) : (
                filteredNodes.map(node => (
                  <NodeCard key={node.id} node={node} />
                ))
              )}
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
