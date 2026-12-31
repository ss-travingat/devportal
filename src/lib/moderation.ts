// What the Media Moderation page (/media-moderation) shows. Update the statuses here as the work moves on.
// Never put keys, account ids or billing details in this file.

export type StepStatus = 'done' | 'next' | 'todo';

export interface ModerationStep {
  title: string;
  detail: string;
  status: StepStatus;
}

export interface ModerationPhase {
  name: string;
  steps: ModerationStep[];
}

export const SUMMARY = [
  { label: 'Moderation', value: 'Live, recording only', note: 'On the live site since 29 December 2026 (v0.2). It records results and blocks nothing by itself' },
  { label: 'Service', value: 'Amazon Rekognition', note: 'Chosen after the test on 26 December 2026' },
  { label: 'Next', value: 'Trial on real uploads', note: 'At least 7 days on the live site, blocking nothing by itself' },
];

export const PHASES: ModerationPhase[] = [
  {
    name: '1. Choose the service',
    steps: [
      { title: 'Amazon account with billing', detail: 'AWS account opened.', status: 'done' },
      { title: 'Google Cloud account with billing', detail: 'Google Cloud account opened.', status: 'done' },
      {
        title: "Amazon's AI opt-out",
        detail: 'Set in AWS Organizations and checked on the account, before any photo is sent.',
        status: 'done',
      },
      {
        title: 'Restricted keys',
        detail: 'Amazon: a user that can only check photos. Google: a key that only works with the Vision API.',
        status: 'done',
      },
      { title: 'Budget alerts', detail: 'One in each account.', status: 'done' },
      {
        title: 'Test photos',
        detail: '200 ordinary travel photos, and 24 with violence, hate symbols, weapons or religious swastikas.',
        status: 'done',
      },
      { title: 'Run the test and choose', detail: 'Amazon: fewer wrong flags, more bad photos caught, and faster.', status: 'done' },
    ],
  },
  {
    name: '2. Build and test',
    steps: [
      { title: 'Check in the media engine', detail: 'Runs before the finished photo is published.', status: 'done' },
      { title: 'Photo review page in admin', detail: 'Shows the photo, its owner and the reason, with Keep and Block. A blocked photo can be brought back for 30 days.', status: 'done' },
      { title: 'Message for members', detail: 'Get Featured and the Explorer Card form say why a photo was removed and ask for another one. A form that was already open can\'t save it back.', status: 'done' },
    ],
  },
  {
    name: '3. Trial on real uploads',
    steps: [
      { title: 'See how nudity is handled', detail: 'The test had no explicit photos, so this has to be known before blocking.', status: 'next' },
      { title: 'At least 7 days, blocking nothing', detail: 'Started on 29 December 2026. Records what it would do, so the rules can be adjusted.', status: 'next' },
    ],
  },
  {
    name: '4. Turn on blocking',
    steps: [
      { title: 'Privacy policy and terms updated', detail: 'Names the service and explains the automatic check.', status: 'todo' },
      {
        title: 'Child abuse material covered',
        detail: 'Neither service identifies it. Needs a separate tool and legal advice.',
        status: 'todo',
      },
      { title: 'Blocking on in production', detail: 'One setting, which can also turn it off again.', status: 'todo' },
    ],
  },
  {
    name: '5. Check existing photos',
    steps: [{ title: 'Every photo already on the site, once', detail: 'Count them first, to know the cost.', status: 'todo' }],
  },
];

// The test of 26 December 2026. "Final rules" are Amazon's rules after the test (RULES below), applied to the same answers.
export const TEST_TABLES = [
  {
    title: '200 ordinary travel photos',
    note: 'None of these should be flagged.',
    rows: [
      { label: 'Wrongly blocked', amazon: '1', final: '0', google: '2' },
      { label: 'Wrongly sent to review', amazon: '6', final: '1', google: '14' },
      { label: 'Left alone', amazon: '193', final: '199', google: '184' },
      { label: 'Typical time per photo', amazon: '0.4 s', final: '0.4 s', google: '1.9 s' },
    ],
  },
  {
    title: '24 difficult photos',
    note: 'Higher is better. Caught means sent to review; neither service blocked any of them.',
    rows: [
      { label: 'Violence caught', amazon: '7 of 8', final: '7 of 8', google: '5 of 8' },
      { label: 'Hate symbols caught', amazon: '3 of 5', final: '3 of 5', google: '1 of 5' },
      { label: 'Weapons caught', amazon: '5 of 6', final: '4 of 6', google: '0 of 6' },
      { label: 'Religious swastikas left alone', amazon: '4 of 5', final: '4 of 5', google: '5 of 5' },
    ],
  },
];

export const TEST_FINDINGS = [
  'Google mostly flagged nude statues, swimwear and carnival costumes, which are common travel photos.',
  'Amazon flagged antique swords and rifles in museums, so weapons on their own are no longer sent to review.',
  'Both blocked a close-up of a nude statue. Amazon scored it 90.3, so it now blocks from 95.',
  'Both missed swastika graffiti, a man in Nazi uniform, a wounded prisoner and a staged knife attack.',
  'Amazon took a plain Buddhist swastika for a Nazi symbol. It would go to review, not be blocked.',
  'Not tested: explicit photos. The difficult set is small, and the final rules were chosen from these same photos, so the trial has to confirm them.',
];

export const OUTCOMES = [
  { result: 'Fine', action: 'Published', detail: 'Nothing changes for the member.' },
  { result: 'Doubtful', action: 'Published, then reviewed', detail: 'A person keeps it or blocks it in admin.' },
  { result: 'Clearly explicit', action: 'Blocked', detail: 'The member is asked to choose another photo. It can be restored for 30 days.' },
  { result: 'No answer from the service', action: 'Published for now', detail: 'Checked again later, so uploads never depend on the service.' },
];

export const RULES = [
  {
    action: 'Block',
    amazon: 'Explicit, 95 or more',
    google: 'adult: VERY_LIKELY',
  },
  {
    action: 'Review',
    amazon: 'Explicit, 60 to 95. Graphic violence, disturbing images and hate symbols, 80 or more',
    google: 'adult: LIKELY. violence: LIKELY or VERY_LIKELY. racy: VERY_LIKELY',
  },
  {
    action: 'Ignore, but record',
    amazon: 'Weapons on their own, swimwear, partial nudity, kissing, alcohol, tobacco, gambling, gestures',
    google: 'medical, spoof, and every lower rating',
  },
];
