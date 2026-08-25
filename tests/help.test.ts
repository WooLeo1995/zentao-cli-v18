import { describe, expect, it, spyOn } from 'bun:test';
import { showModuleActionHelp, showModuleHelp } from '../src/commands/module-handler.js';
import { MODULES } from '../src/modules/registry.js';

function captureHelp(run: () => void): string {
  const lines: string[] = [];
  const log = spyOn(console, 'log').mockImplementation((...args: unknown[]) => {
    lines.push(args.map(String).join(' '));
  });
  try {
    run();
  } finally {
    log.mockRestore();
  }
  return lines.join('\n');
}

describe('Bug comment help', () => {
  it('lists comment in Bug module help', () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    expect(bug).toBeDefined();

    const output = captureHelp(() => showModuleHelp(bug!));
    expect(output).toContain('zentao bug comment <id> [--key=value ...]');
    expect(output).toContain('添加Bug备注');
  });

  it('shows the required comment field in action help', () => {
    const bug = MODULES.find((mod) => mod.name === 'bug');
    const comment = bug?.actions.find((action) => action.name === 'comment');
    expect(bug).toBeDefined();
    expect(comment).toBeDefined();

    const output = captureHelp(() => showModuleActionHelp(bug!, comment!));
    expect(output).toContain('HTTP: POST /action-comment-bug-{bugID}.html');
    expect(output).toContain('--comment <string>');
    expect(output).toContain('(必填)');
  });
});
