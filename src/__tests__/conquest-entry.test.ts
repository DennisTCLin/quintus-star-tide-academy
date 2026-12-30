import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { createConquest, type ConquestState } from '../conquest';
import { enrollConquest } from '../conquest-alliance';
import ConquestHomeEntry from '../ConquestHomeEntry';
import type { SharedConquestController } from '../conquest-cloud';

const now = Date.UTC(2026, 11, 30);
function entry(state?: ConquestState, connected = true, error = '') {
  const controller = {
    snapshot: state ? { me: 'qa', state } : null, now: () => now, connected, error,
  } as SharedConquestController;
  return renderToStaticMarkup(createElement(ConquestHomeEntry, {
    compact: true, controller, player: 'quintus', name: 'QA', account: 'qa', onEnter: () => {},
  }));
}

describe('primary conquest card', () => {
  it('only offers alliance selection after receiving a connected, unenrolled account', () => {
    const fresh = createConquest(undefined, now);
    expect(entry(fresh)).toContain('aria-label="群島遠征，選聯盟"');
    expect(entry(fresh, false)).not.toContain('選聯盟');
    expect(entry(fresh, false, 'offline')).toContain('暫時離線');
    expect(entry()).toContain('aria-label="群島遠征，進群島"');
  });
  it('shows the returning action and counts only the current player without changing state', () => {
    const state = enrollConquest(createConquest(undefined, now), 'qa', 'light', 'hero-elf', {}, now);
    state.tiles[0].owner = 'qa';
    state.tiles[1].owner = 'other';
    const copy = structuredClone(state);
    const html = entry(state);
    expect(html).toContain('aria-label="群島遠征，進群島"');
    expect(html).toContain(`領地 1，能量 ${state.energy}`);
    expect(html.match(/<button/g)).toHaveLength(1);
    expect(state).toEqual(copy);
  });
});
