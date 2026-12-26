/**
 * The UGC page's videos. Every one is a public Short on Andrew's channel; one
 * that stops being public drops off the page, and so does a group left empty.
 *
 * `name` is the product or brand as the video or its title names it. `made`
 * says only what can be seen. Never call one paid, sponsored or a partnership
 * unless the video says so. No results, no terms, no prices.
 */
import { getShorts } from '../lib/videos';

/** `frame`: which of YouTube's tall stills to show. */
interface Pick { id: string; name: string; made: string; frame?: string }

const GROUPS: { id: string; name: string; line: string; picks: Pick[] }[] = [
  {
    id: 'camera-gear',
    name: 'Gear',
    line: 'Microphones, tested and unboxed.',
    picks: [
      { id: '-338FyxzqmQ', name: 'Sony ECM-M1', made: 'A hands-only walkthrough on my Sony A7CR, with the features called out on screen.' },
      { id: '4KaJm3Zz6oo', name: 'Hollyland Lark A1', made: 'An ASMR unboxing, filmed up close.' },
      { id: 'IyFyLJEKClc', name: 'Shure MV88', made: "An outdoor sound test against my iPhone's own mic, talking to camera." },
    ],
  },
  {
    id: 'coffee-and-bar',
    name: 'Coffee and bar',
    line: 'Machines, beans, and drinks.',
    picks: [
      { id: 'Q-hrI6vUvGI', name: 'Coffee margarita', made: 'Making the drink one-handed, from the ice stamp to the lime.' },
      { id: 'M-_MZIA7MpI', name: 'Ascaso Duo', made: 'Pulling espresso at home, filmed close on the machine.' },
      { id: 'wKHodS1Lnyc', name: 'James Coffee Co.', made: 'An ASMR unboxing of their Flight of the Owl coffee.' },
    ],
  },
  {
    id: 'lifestyle',
    name: 'Lifestyle',
    line: 'Things to carry and wear.',
    picks: [
      { id: 'KSdt3nf3wak', name: 'Double Oak Essentials', made: 'A top-down unboxing of the Midnight Edition bifold wallet, with titles on screen.' },
      { id: '6fp2aVKduzo', name: 'Ridge', made: 'An ASMR unboxing of the MagSafe power bank, filmed from above.' },
      { id: 'AAmGzD-fNqE', name: 'Ray-Ban Meta', made: 'Part one of a photo walk, seen from my point of view.', frame: 'oar1' },
    ],
  },
];

const shorts = new Map(getShorts().map((s) => [s.youtubeId, s]));

export const UGC_GROUPS = GROUPS.map((group) => ({
  id: group.id,
  name: group.name,
  line: group.line,
  videos: group.picks.flatMap(({ id, name, made, frame = 'oar2' }) => {
    const short = shorts.get(id);
    return short ? [{ ...short, src: `https://i.ytimg.com/vi/${id}/${frame}.jpg`, date: '', note: { name, text: made } }] : [];
  }),
})).filter((group) => group.videos.length > 0);

/** What a brand can order. Each one is something the videos above, or
 *  services.json, already show. */
export const UGC_ORDERS = [
  { name: 'Unboxing', text: 'The box, the product, and a first look.' },
  { name: 'Hands-on demo', text: 'How it works, filmed up close, with the features on screen.' },
  { name: 'Talking to camera', text: 'I use it, then say what I think.' },
  { name: 'ASMR', text: 'No talking. Just the product and its sound.' },
  { name: 'Product photography', text: 'Natural-color stills shot on Sony Alpha cameras with studio lighting.' },
  { name: 'Editing', text: 'Editing, color, and sound for footage you already have.' },
];

export const UGC_PROCESS = [
  'Send the brief, product details, and where the clips or stills will run.',
  'We agree on deliverables, timeline, and usage before filming starts.',
  'I shoot, edit, and deliver finished files ready for your channels.',
];

export const UGC_TERMS = 'Usage, revisions, and turnaround are agreed per project.';
