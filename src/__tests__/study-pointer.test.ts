import { Children, isValidElement, type ReactElement } from 'react';
import { beforeEach, expect, it, vi } from 'vitest';
import StudyReview from '../StudyReview';
import type { PublicQuestion } from '../cloud';

const hooks = vi.hoisted(() => ({ cursor: 0, refs: [] as { current: unknown }[] }));
vi.mock('react', async original => ({
  ...await original<typeof import('react')>(),
  useEffect: () => {},
  useState: (value: unknown) => [value, vi.fn()],
  useRef: (value: unknown) => hooks.refs[hooks.cursor++] ??= { current: value },
}));
vi.mock('../StudyBattle', () => ({ default: () => null, useStudyBattle: () => ({ motion: null }) }));

// A parent can revoke a lesson without advancing the child's study index.
function render(id: string) {
  hooks.cursor = 0;
  const tree = StudyReview({
    session: { id: 'study', mode: 'learn', phase: 'answer', index: 0, questions: [id],
      answers: [], retries: [], settled: false, assisted: false, status: 'active' },
    lesson: { topic: 'reading', title: '國字', lesson: '', challengeReady: false, exposure: 'taught' },
    question: { id, course: 'medials', prompt: '哪個字？', options: [{ text: '山' }, { text: '日' }] } as PublicQuestion,
    grade: 1, companion: 'tideglow', reduced: true, busy: false, online: true,
    onCommand: vi.fn(), onStart: vi.fn(), onChallenge: vi.fn(), onError: vi.fn(), onHome: vi.fn(), onCourse: vi.fn(),
  });
  return Children.toArray(tree.props.children).find((node): node is ReactElement =>
    isValidElement(node) && node.props.className === 'pilot-controls')!;
}
beforeEach(() => { hooks.refs.length = 0; });

it('rejects a held tap across study replacements, accepts a fresh tap, a normal poll and keyboard input', () => {
  const stopped = vi.fn();
  const old = render('old');
  old.props.onPointerDownCapture();
  const fresh = render('replacement');
  expect(fresh.key).not.toBe(old.key);
  fresh.props.onClickCapture({detail: 1, stopPropagation: stopped});
  expect(stopped).toHaveBeenCalledTimes(1);
  fresh.props.onPointerDownCapture();
  const polled = render('replacement');
  expect(polled.key).toBe(fresh.key);
  polled.props.onClickCapture({detail: 1, stopPropagation: stopped});
  polled.props.onPointerDownCapture();
  render('third').props.onClickCapture({detail: 0, stopPropagation: stopped});
  expect(stopped).toHaveBeenCalledTimes(1);
});
