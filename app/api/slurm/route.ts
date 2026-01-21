import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseNodeData } from '../../lib/slurm';

const execFileAsync = promisify(execFile);

// Cache configuration
const CACHE_TTL = 5000; // 3 seconds in milliseconds
let cachedData: { nodes: unknown; raw: string } | null = null;
let cacheTimestamp: number = 0;

export async function GET() {
  const now = Date.now();

  // Return cached data if it's still fresh
  if (cachedData && now - cacheTimestamp < CACHE_TTL) {
    return NextResponse.json(cachedData);
  }

  try {
    const { stdout } = await execFileAsync('scontrol', ['show', 'node', '-o']);
    const nodes = parseNodeData(stdout);

    // Update cache
    cachedData = { nodes, raw: stdout };
    cacheTimestamp = now;

    return NextResponse.json(cachedData);
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const stderr = (error as { stderr?: string }).stderr;
    return NextResponse.json(
      { error: 'Failed to run scontrol', message, stderr },
      { status: 500 },
    );
  }
}
