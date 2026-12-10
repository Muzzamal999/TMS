'use client';

import { useState } from 'react';

const SAMPLES = [
  {
    section: 'Database Systems',
    topic: 'Data independence',
    difficulty: 'easy' as const,
    question: 'Physical data independence means that:',
    options: [
      'Changes to views do not require changes to applications',
      'Changes to the conceptual schema do not affect users',
      'Changes to the internal schema do not require changes to the conceptual schema',
      'Data can be moved between DBMS products freely',
    ],
    answer: 2,
    explanation: 'Reorganizing files or adding indexes (internal level) should not affect the logical (conceptual) schema.',
  },
  {
    section: 'Data Structures',
    topic: 'Abstract Data Types',
    difficulty: 'easy' as const,
    question: "Keeping an ADT's interface separate from its implementation mainly supports which design principle?",
    options: ['Operator overloading', 'Information hiding (encapsulation)', 'Dynamic memory allocation', 'Recursion'],
    answer: 1,
    explanation: 'Users rely only on the published operations, so the internal representation can change without breaking client code.',
  },
  {
    section: 'Operating Systems',
    topic: 'OS structures',
    difficulty: 'medium' as const,
    question: 'What is the main advantage of a microkernel design over a monolithic kernel?',
    options: [
      'System calls are always faster',
      'A crashed service runs in user space and can be restarted without bringing down the kernel',
      'It removes the need for system calls',
      'It removes the need for dual-mode operation',
    ],
    answer: 1,
    explanation: 'Microkernels move services such as drivers and file systems into user-space servers, so a fault in one does not crash the whole kernel.',
  },
];

const LETTERS = ['A', 'B', 'C', 'D'];
const DIFFICULTY_TONE = {
  easy: 'bg-emerald-100 text-emerald-800',
  medium: 'bg-amber-100 text-amber-800',
  hard: 'bg-red-100 text-red-800',
};

export function SampleQuestionCard() {
  const [i, setI] = useState(0);
  const [picked, setPicked] = useState<number | null>(null);
  const q = SAMPLES[i];

  function next() {
    setPicked(null);
    setI((v) => (v + 1) % SAMPLES.length);
  }

  function goTo(idx: number) {
    if (idx === i) return;
    setPicked(null);
    setI(idx);
  }

  return (
    <div className="card">
      <div key={i} className="animate-fade-in">
      <div className="mb-3 flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-[10px] bg-brand-100 text-sm font-bold text-brand-700">
            {q.section[0]}
          </span>
          <span className="font-semibold text-slate-900">{q.section}</span>
        </div>
        <span className={`shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold transition-colors ${DIFFICULTY_TONE[q.difficulty]}`}>
          {q.difficulty[0].toUpperCase() + q.difficulty.slice(1)}
        </span>
      </div>
      <p className="mb-1 text-xs text-slate-500">Topic: {q.topic}</p>
      <p className="mb-4 text-base font-semibold text-slate-900">{q.question}</p>
      <div className="space-y-2">
        {q.options.map((opt, idx) => {
          const isCorrect = idx === q.answer;
          const isPicked = picked === idx;
          let cls = 'border-slate-200 bg-white text-slate-700 hover:border-brand-300 hover:bg-brand-50/40';
          if (picked !== null) {
            if (isCorrect) cls = 'border-emerald-300 bg-emerald-50 text-emerald-800';
            else if (isPicked) cls = 'border-red-300 bg-red-50 text-red-800';
            else cls = 'border-slate-200 bg-white text-slate-400';
          }
          return (
            <button
              key={idx}
              type="button"
              onClick={() => picked === null && setPicked(idx)}
              className={`flex w-full items-center gap-3 rounded-[10px] border px-3 py-2.5 text-left text-sm transition-all duration-150 active:scale-[0.99] ${picked === null ? 'hover:-translate-y-0.5' : ''} ${cls}`}
            >
              <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-current text-xs font-semibold">
                {LETTERS[idx]}
              </span>
              <span className="flex-1">{opt}</span>
              {picked !== null && isCorrect && <span className="shrink-0 animate-fade-in text-emerald-600">✓</span>}
              {picked !== null && isPicked && !isCorrect && <span className="shrink-0 animate-fade-in text-red-600">✕</span>}
            </button>
          );
        })}
      </div>
      {picked !== null && <p className="mt-3 animate-fade-in-up text-xs text-slate-500">{q.explanation}</p>}
      <div className="mt-4 flex items-center justify-between border-t border-slate-100 pt-3">
        <div className="flex items-center gap-1.5">
          {SAMPLES.map((_, idx) => (
            <button
              key={idx}
              type="button"
              aria-label={`Sample question ${idx + 1}`}
              onClick={() => goTo(idx)}
              className={`h-1.5 rounded-full transition-all duration-300 ${idx === i ? 'w-5 bg-brand-500' : 'w-1.5 bg-slate-200 hover:bg-slate-300'}`}
            />
          ))}
        </div>
        <button type="button" onClick={next} className="btn-secondary btn-sm">Next question</button>
      </div>
      </div>
    </div>
  );
}
