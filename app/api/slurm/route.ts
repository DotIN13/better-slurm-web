import { NextResponse } from 'next/server';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { parseNodeData } from '../../lib/slurm';

const execFileAsync = promisify(execFile);

export async function GET() {
  try {
    const { stdout } = await execFileAsync('scontrol', ['show', 'node', '-o']);
    const nodes = parseNodeData(stdout);

    return NextResponse.json({ nodes, raw: stdout });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    const stderr = (error as { stderr?: string }).stderr;
    return NextResponse.json(
      { error: 'Failed to run scontrol', message, stderr },
      { status: 500 },
    );
  }
}
