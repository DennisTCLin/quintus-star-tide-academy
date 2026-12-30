import { Children, isValidElement, type ReactElement, type ReactNode } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import CaptureChallenge from '../CaptureChallenge';
import type { CaptureOutcome } from '../creature-rules';
import type { PublicQuestion } from '../cloud';

// Keep the component's refs across the simulated cloud refresh.
const hooks = vi.hoisted(() => ({ cursor: 0, refs: [] as { current: unknown }[] }));
vi.mock('react', async original => ({
  ...await original<typeof import('react')>(),
  useEffect: () => {},
  useState: (value: unknown) => [value, vi.fn()],
  useRef: (value: unknown) => hooks.refs[hooks.cursor++] ??= { current: value },
}));
vi.mock('../MonsterBestiary', () => ({ MonsterArt: () => null }));
vi.mock('../monsters', () => ({ monsterById: () => ({ name: '測試夥伴' }) }));
vi.mock('../readability', () => ({ annotateTree: (node: ReactNode) => node }));
vi.mock('../ReadAloud', () => ({ allowsReadAloud: () => false }));
vi.mock('../voice', () => ({ stopVoice: vi.fn() }));
vi.mock('../ChoiceView', () => ({ default: () => null }));

function findChoices(node: ReactNode): ReactElement | undefined {
  for (const child of Children.toArray(node)) {
    if (!isValidElement(child)) continue;
    if (child.props.className === 'capture-answers') return child;
    const match = findChoices(child.props.children);
    if (match) return match;
  }
}
const onAnswer = vi.fn(async () => true);
function render(id: string, index: number) {
  hooks.cursor = 0;
  const answers = Array.from({ length: index }, () => ({ choice: 0, correct: true }));
  const capture = { monster: 'test', outcome: 'pending', trial: { grade: 1, answers } } as CaptureOutcome;
  const question = { id, course: 'math', prompt: '1 + 1', options: [{ text: '2' }, { text: '3' }] } as PublicQuestion;
  const tree = CaptureChallenge({ capture, question, busy: false, online: true, onAnswer,
    onClose: vi.fn(), onSkip: vi.fn(), onListen: vi.fn() });
  const choices = findChoices(tree)!;
  return { key: choices.key, first: choices.props.children[0].props };
}
beforeEach(() => { hooks.refs.length = 0; onAnswer.mockClear(); });

it.each([0, 1])('does not carry a press to a replaced question at index %i', async index => {
  const a = render('first', 0);
  a.first.onPointerDown?.({ currentTarget: {} });
  const b = render('replacement', index);
  const target = {};
  await b.first.onClick({ currentTarget: target, detail: 1 });
  expect(onAnswer).not.toHaveBeenCalled();
  expect(b.key).not.toEqual(a.key);
  b.first.onPointerDown?.({ currentTarget: target });
  await b.first.onClick({ currentTarget: target, detail: 1 });
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith(index, 0);
});

it('accepts a normal poll and keyboard activation after a cancelled press', async () => {
  const target = {};
  const a = render('same', 0);
  a.first.onPointerDown?.({ currentTarget: target });
  const b = render('same', 0);
  expect(b.key).toEqual(a.key);
  await b.first.onClick({ currentTarget: target, detail: 1 });
  expect(onAnswer).toHaveBeenCalledExactlyOnceWith(0, 0);
  b.first.onPointerDown?.({ currentTarget: target });
  await render('next', 1).first.onClick({ currentTarget: {}, detail: 0 });
  expect(onAnswer).toHaveBeenNthCalledWith(2, 1, 0);
});
