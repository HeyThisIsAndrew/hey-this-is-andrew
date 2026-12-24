/**
 * The questions the website assistant asks, in order. Shared by the page
 * (SiteDesigner.astro), the brief (brief.ts) and the server, so an answer
 * means the same thing in all three.
 *
 * `{name}` in a question becomes the visitor's own project name.
 */
export interface SketchTheme {
  bg: string;
  ink: string;
  accent: string;
  /** Which of the sketch's three voices to set the headline in. */
  face?: 'display' | 'sans' | 'serif';
}

export interface Option {
  label: string;
  theme?: SketchTheme;
}

export interface Question {
  id: string;
  /** Heading in the finished brief. */
  label: string;
  ask: string;
  hint?: string;
  kind: 'text' | 'long' | 'one' | 'many';
  options?: readonly Option[];
  placeholder?: string;
  optional?: boolean;
  /** Worth a follow-up question when an AI model is connected. */
  discuss?: boolean;
}

export type Answers = Record<string, string>;
export interface FollowUp {
  after: string;
  question: string;
  answer: string;
}

/** The longest single answer, on the page and on the server. */
export const MAX_ANSWER = 700;

export const QUESTIONS: readonly Question[] = [
  {
    id: 'name',
    label: 'Business or project',
    ask: 'What is your business or project called?',
    kind: 'text',
    placeholder: 'The name on the door',
  },
  {
    id: 'what',
    label: 'What it does and who it is for',
    ask: 'What does {name} do, and who is it for?',
    hint: 'Say it the way you would say it to a customer.',
    kind: 'long',
    placeholder: 'I make... for people who...',
    discuss: true,
  },
  {
    id: 'goal',
    label: 'What the site has to do',
    ask: 'When someone lands on the site, what should they do?',
    hint: 'Pick the one that matters most.',
    kind: 'one',
    options: [
      { label: 'Book a date' },
      { label: 'Get in touch' },
      { label: 'Look at my work' },
      { label: 'Join my newsletter' },
      { label: 'Follow me' },
      { label: 'Visit in person' },
    ],
  },
  {
    id: 'size',
    label: 'Size of the site',
    ask: 'How big does it need to be?',
    hint: 'A best guess is fine.',
    kind: 'one',
    options: [
      { label: 'One strong page' },
      { label: 'A full site, up to six pages' },
      { label: 'A full site plus newsletter and monthly help' },
      { label: 'Not sure yet' },
    ],
  },
  {
    id: 'sections',
    label: 'What goes on it',
    ask: 'What needs to be on it?',
    hint: 'Pick as many as you like.',
    kind: 'many',
    options: [
      { label: 'Services' },
      { label: 'Price list' },
      { label: 'Photo gallery' },
      { label: 'About' },
      { label: 'Booking' },
      { label: 'Reviews' },
      { label: 'Videos' },
      { label: 'Articles' },
      { label: 'Links page' },
      { label: 'Contact' },
    ],
  },
  {
    id: 'style',
    label: 'Look and feel',
    ask: 'How should {name} feel?',
    kind: 'one',
    options: [
      { label: 'Dark and cinematic', theme: { bg: '#0b0b0c', ink: '#f6f4ef', accent: '#d8a84a', face: 'display' } },
      { label: 'Clean and bright', theme: { bg: '#ffffff', ink: '#111417', accent: '#1557ff', face: 'sans' } },
      { label: 'Warm and handmade', theme: { bg: '#f4e6d4', ink: '#3b2118', accent: '#b5482a', face: 'serif' } },
      { label: 'Bold and loud', theme: { bg: '#ffd91a', ink: '#0a0a0a', accent: '#e3241b', face: 'display' } },
      { label: 'Quiet and refined', theme: { bg: '#e7e8e3', ink: '#20261f', accent: '#5c7050', face: 'serif' } },
    ],
  },
  {
    id: 'colours',
    label: 'Colors',
    ask: 'Do you have colors already?',
    hint: 'Pick a set, or type your own.',
    kind: 'one',
    options: [
      { label: 'Keep those colors' },
      { label: 'Black and gold', theme: { bg: '#0a0a0a', ink: '#f7f1e1', accent: '#d4af4e' } },
      { label: 'Forest and cream', theme: { bg: '#16352a', ink: '#f6efdc', accent: '#e2a94f' } },
      { label: 'Navy and white', theme: { bg: '#ffffff', ink: '#0d2145', accent: '#0d2145' } },
      { label: 'Terracotta and sand', theme: { bg: '#f1dfc8', ink: '#40201a', accent: '#c2512f' } },
      { label: 'Plum and blush', theme: { bg: '#f7dfe1', ink: '#3f1236', accent: '#8c1f64' } },
    ],
  },
  {
    id: 'references',
    label: 'Sites they like',
    ask: 'Which websites do you like, and what do you like about them?',
    hint: 'Two or three links are plenty.',
    kind: 'long',
    placeholder: 'example.com, because the photos are huge',
    optional: true,
    discuss: true,
  },
  {
    id: 'assets',
    label: 'What is ready',
    ask: 'What do you already have?',
    hint: 'Pick everything that is ready to use.',
    kind: 'many',
    options: [
      { label: 'Logo' },
      { label: 'Real photos' },
      { label: 'Written words' },
      { label: 'Price list' },
      { label: 'Domain name' },
      { label: 'An existing website' },
      { label: 'Nothing yet' },
    ],
  },
  {
    id: 'timing',
    label: 'When',
    ask: 'When do you want it live?',
    kind: 'one',
    options: [
      { label: 'As soon as possible' },
      { label: 'In the next two months' },
      { label: 'No rush' },
      { label: 'Just looking for now' },
    ],
  },
  {
    id: 'extra',
    label: 'Anything else',
    ask: 'Anything else I should know?',
    kind: 'long',
    placeholder: 'Things you want, and things you never want to see',
    optional: true,
    discuss: true,
  },
];

export const askText = (q: Question, answers: Answers): string =>
  q.ask.replaceAll('{name}', answers.name?.trim() || 'your project');
