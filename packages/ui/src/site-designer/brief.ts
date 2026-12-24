/**
 * The brief, written from the answers alone. It reads as a build prompt: a
 * person can quote from it and a builder can work from it as it stands.
 */
import type { Answers, FollowUp, Question } from './questions.ts';

const SKIPPED = 'Not given yet. Ask before building.';

export function buildBrief(questions: readonly Question[], answers: Answers, followUps: readonly FollowUp[] = []): string {
  const name = answers.name?.trim() || 'this project';
  const lines = [`WEBSITE BRIEF: ${name}`, '', `Design and build a website for ${name}, using the answers below.`];
  for (const q of questions) {
    if (q.id === 'name') continue;
    lines.push('', q.label.toUpperCase(), answers[q.id]?.trim() || SKIPPED);
    for (const f of followUps) {
      if (f.after === q.id && f.answer.trim()) lines.push(`${f.question} ${f.answer.trim()}`);
    }
  }
  lines.push(
    '',
    'GROUND RULES',
    'Use only words the client has written or approved.',
    'Use only real photos the client supplies.',
    'Design for phones first.',
    'Never make up prices, reviews, or facts. Ask instead.',
  );
  return lines.join('\n');
}
