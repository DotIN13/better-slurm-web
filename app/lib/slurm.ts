export interface NodeData {
  id: string;
  name: string;
  partitions: string[];
  state: string;
  cpu: {
    alloc: number;
    total: number;
    load: number;
  };
  mem: {
    alloc: number;
    total: number;
    free: number;
  };
  gpu: {
    alloc: number;
    total: number;
    model: string | null;
  };
  features: string[];
  gres: string | null;
  bootTime: string;
  version: string;
}

/**
 * Parse `scontrol show node -o` output into structured objects.
 * Uses a regex to capture Key=Value pairs even when values contain spaces.
 */
export const parseNodeData = (rawText: string): NodeData[] => {
  const lines = rawText.split('\n').filter(line => line.trim().length > 0);

  return lines.map(line => {
    const data: Record<string, string> = {};
    const regex = /(\w+)=((?:(?!\s+\w+=).)*)/g;
    let match;

    while ((match = regex.exec(line)) !== null) {
      const key = match[1];
      const value = match[2].trim();
      data[key] = value;
    }

    const parseIntSafe = (k: string) => parseInt(data[k] || '0', 10);
    const parseFloatSafe = (k: string) => parseFloat(data[k] || '0.0');

    // GPU parsing helpers
    const parseGpuTotalFromGres = (gres?: string | null) => {
      if (!gres || gres === '(null)') return 0;
      // Sum all gpu counts, supports formats: gpu:4, gpu:a100:4, gpu:rtx_6000:2
      const matches = gres.match(/gpu(?::[\w-]+)?:([0-9]+)/gi);
      if (!matches) return 0;
      return matches.reduce((sum, m) => {
        const n = parseInt(m.split(':').pop() || '0', 10);
        return sum + (Number.isFinite(n) ? n : 0);
      }, 0);
    };

    const parseGpuAllocFromTRES = (tres?: string | null) => {
      if (!tres) return 0;
      const match = tres.match(/gres\/gpu=([0-9]+)/i);
      if (!match) return 0;
      const n = parseInt(match[1], 10);
      return Number.isFinite(n) ? n : 0;
    };

    const inferGpuModel = (features: string[]) => {
      const gpuKeywords = ['H100', 'A100', 'V100', 'A40', 'L40', 'A6000', 'A10', 'T4', 'P100', 'K80'];
      const match = features.find(f => gpuKeywords.some(k => f.toUpperCase().includes(k)));
      return match || null;
    };

    const features = (data.ActiveFeatures || '').split(',').filter(Boolean);
    const gpuTotal = parseGpuTotalFromGres(data.Gres);
    const gpuAlloc = parseGpuAllocFromTRES(data.AllocTRES);
    const gpuModel = inferGpuModel(features);

    return {
      id: data.NodeName || 'Unknown',
      name: data.NodeName,
      partitions: (data.Partitions || '').split(',').filter(p => p !== '(null)' && p),
      state: data.State,
      cpu: {
        alloc: parseIntSafe('CPUAlloc'),
        total: parseIntSafe('CPUTot'),
        load: parseFloatSafe('CPULoad'),
      },
      mem: {
        alloc: parseIntSafe('AllocMem'),
        total: parseIntSafe('RealMemory'),
        free: parseIntSafe('FreeMem'),
      },
      gpu: {
        alloc: gpuAlloc,
        total: gpuTotal,
        model: gpuModel,
      },
      features,
      gres: data.Gres !== '(null)' ? data.Gres : null,
      bootTime: data.BootTime,
      version: data.Version,
    };
  });
};
