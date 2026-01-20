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
  AlertCircle
} from 'lucide-react';
import { parseNodeData, NodeData } from '../lib/slurm';

// Default example data provided by user (used as fallback)
const DEFAULT_INPUT = `NodeName=midway3-0418 Arch=x86_64 CoresPerSocket=32  CPUAlloc=48 CPUTot=64 CPULoad=57.57 AvailableFeatures=Gold-6448Y,512g ActiveFeatures=Gold-6448Y,512g Gres=(null) NodeAddr=midway3-0418 NodeHostName=midway3-0418 Version=20.11.8 OS=Linux 4.18.0-305.3.1.el8.x86_64 #1 SMP Tue Jun 1 16:14:33 UTC 2021  RealMemory=515583 AllocMem=182880 FreeMem=495749 Sockets=2 Boards=1 State=MIXED ThreadsPerCore=1 TmpDisk=0 Weight=1 Owner=N/A MCS_label=N/A Partitions=gavoth  BootTime=2025-12-11T09:45:10 SlurmdStartTime=2025-12-11T09:52:40 CfgTRES=cpu=64,mem=515583M,billing=64 AllocTRES=cpu=48,mem=182880M CapWatts=n/a CurrentWatts=0 AveWatts=0 ExtSensorsJoules=n/s ExtSensorsWatts=0 ExtSensorsTemp=n/s Comment=(null)
NodeName=midway3-0419 Arch=x86_64 CoresPerSocket=32  CPUAlloc=6 CPUTot=64 CPULoad=19.75 AvailableFeatures=Gold-6448H,256g ActiveFeatures=Gold-6448H,256g Gres=(null) NodeAddr=midway3-0419 NodeHostName=midway3-0419 Version=20.11.8 OS=Linux 4.18.0-305.3.1.el8.x86_64 #1 SMP Tue Jun 1 16:14:33 UTC 2021  RealMemory=257660 AllocMem=61440 FreeMem=209271 Sockets=2 Boards=1 State=MIXED ThreadsPerCore=1 TmpDisk=0 Weight=1 Owner=N/A MCS_label=N/A Partitions=cdonnat  BootTime=2025-12-17T10:25:54 SlurmdStartTime=2025-12-17T10:32:56 CfgTRES=cpu=64,mem=257660M,billing=64 AllocTRES=cpu=6,mem=60G CapWatts=n/a CurrentWatts=0 AveWatts=0 ExtSensorsJoules=n/s ExtSensorsWatts=0 ExtSensorsTemp=n/s Comment=(null)
NodeName=midway3-0420 Arch=x86_64 CoresPerSocket=32  CPUAlloc=0 CPUTot=64 CPULoad=0.00 AvailableFeatures=Gold-6448H,256g ActiveFeatures=Gold-6448H,256g Gres=(null) NodeAddr=midway3-0420 NodeHostName=midway3-0420 Version=20.11.8 OS=Linux 4.18.0-305.3.1.el8.x86_64 #1 SMP Tue Jun 1 16:14:33 UTC 2021  RealMemory=257660 AllocMem=0 FreeMem=240911 Sockets=2 Boards=1 State=IDLE ThreadsPerCore=1 TmpDisk=0 Weight=1 Owner=N/A MCS_label=N/A Partitions=cdonnat  BootTime=2025-12-17T10:26:25 SlurmdStartTime=2025-12-17T10:33:41 CfgTRES=cpu=64,mem=257660M,billing=64 AllocTRES= CapWatts=n/a CurrentWatts=0 AveWatts=0 ExtSensorsJoules=n/s ExtSensorsWatts=0 ExtSensorsTemp=n/s Comment=(null)`;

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
  const isDown = node.state.includes('DOWN') || node.state.includes('DRAIN');
  const isIdle = node.state === 'IDLE';
  
  const cpuPct = (node.cpu.alloc / node.cpu.total) * 100;
  const gpuPct = node.gpu.total > 0 ? (node.gpu.alloc / node.gpu.total) * 100 : 0;
  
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

const PartitionRow = ({ name, nodes }: { name: string; nodes: NodeData[] }) => {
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
    <div className="bg-white border border-slate-200 rounded-lg p-4 hover:bg-slate-50 transition-colors">
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
        {/* Name & Count */}
        <div className="md:col-span-3">
          <div className="flex items-center gap-2">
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
  );
};

export default function SlurmDashboard() {
  const [activeTab, setActiveTab] = useState<'overview' | 'nodes' | 'input'>('overview');
  const [inputText, setInputText] = useState(DEFAULT_INPUT);
  const [nodeData, setNodeData] = useState<NodeData[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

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
        setNodeData(data.nodes as NodeData[]);
      }
      setLastUpdated(new Date());
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Unknown error';
      setError(message);
    } finally {
      setLoading(false);
    }
  }, []);

  // Process data on input change
  useEffect(() => {
    const data = parseNodeData(inputText);
    setNodeData(data);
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
              onClick={loadFromCluster}
              disabled={loading}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors border ${loading ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'}`}
            >
              {loading ? (
                <>
                  <Activity className="w-4 h-4 animate-spin" />
                  Refreshing...
                </>
              ) : (
                <>
                  <Server className="w-4 h-4" />
                  Fetch from cluster
                </>
              )}
            </button>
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
              onClick={() => setActiveTab('input')}
              className={`flex items-center gap-2 px-3 py-2 rounded-md text-sm font-medium transition-colors ${activeTab === 'input' ? 'bg-indigo-50 text-indigo-700' : 'text-slate-600 hover:bg-slate-50'}`}
            >
              <Database className="w-4 h-4" /> Input Data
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
                  <p className="text-slate-500 mt-1">Resource breakdown by SLURM partition.</p>
               </div>
               <div className="text-right text-sm text-slate-500">
                  <span className="font-bold text-slate-800">{nodeData.length}</span> Total Nodes Monitored
               </div>
             </div>

             <div className="grid gap-4">
               {Object.keys(partitions).length === 0 ? (
                 <div className="p-12 text-center text-slate-400 border-2 border-dashed border-slate-200 rounded-xl">
                   No partition data found. Check your input format.
                 </div>
               ) : (
                 // Pin important partitions to the top in a fixed order
                 (() => {
                   const PINNED = ['caslake', 'bigmem', 'amd-hm', 'amd', 'gpu'];
                   const entries = Object.entries(partitions);
                   const sorted = entries.sort(([a], [b]) => {
                     const ai = PINNED.indexOf(a);
                     const bi = PINNED.indexOf(b);
                     if (ai !== -1 && bi !== -1) return ai - bi; // both pinned: keep given order
                     if (ai !== -1) return -1; // a pinned, b not
                     if (bi !== -1) return 1;  // b pinned, a not
                     return a.localeCompare(b); // otherwise sort alphabetically
                   });
                   return sorted.map(([name, nodes]) => (
                   <PartitionRow key={name} name={name} nodes={nodes} />
                   ));
                 })()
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

        {/* VIEW: INPUT */}
        {activeTab === 'input' && (
          <div className="max-w-4xl mx-auto animate-in fade-in slide-in-from-bottom-2 duration-300">
            <div className="bg-white rounded-xl shadow-sm border border-slate-200 overflow-hidden">
              <div className="p-4 border-b border-slate-100 bg-slate-50 flex flex-wrap items-center gap-3 justify-between">
                <div className="flex items-center gap-2">
                  <Terminal className="w-5 h-5 text-slate-500" />
                  <h3 className="font-bold text-slate-700">scontrol Source Data</h3>
                </div>
                <button
                  onClick={loadFromCluster}
                  disabled={loading}
                  className={`flex items-center gap-2 px-3 py-1.5 rounded-md text-sm font-medium transition-colors border ${loading ? 'bg-slate-100 text-slate-500 border-slate-200' : 'bg-white text-slate-700 hover:bg-slate-50 border-slate-200'}`}
                >
                  {loading ? (
                    <>
                      <Activity className="w-4 h-4 animate-spin" />
                      Refreshing
                    </>
                  ) : (
                    <>
                      <Server className="w-4 h-4" />
                      Fetch live data
                    </>
                  )}
                </button>
              </div>
              <div className="p-6">
                <p className="text-sm text-slate-600 mb-4">
                  Run <code>scontrol show node -o</code> and paste the output below to visualize.
                </p>
                <textarea
                  className="w-full h-96 font-mono text-xs bg-slate-900 text-emerald-400 p-4 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  value={inputText}
                  onChange={(e) => setInputText(e.target.value)}
                  spellCheck={false}
                />
                <div className="flex justify-end mt-4">
                  <button 
                    onClick={() => setActiveTab('overview')}
                    className="bg-indigo-600 hover:bg-indigo-700 text-white px-6 py-2 rounded-lg font-medium transition-colors"
                  >
                    Process & Visualize
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
}
