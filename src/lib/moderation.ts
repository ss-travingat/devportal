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
  { label: 'Moderation', value: 'Not built yet', note: 'Photos are published without a check' },
  { label: 'Service', value: 'Not chosen', note: 'Amazon first, if the test confirms it' },
  { label: 'Now', value: 'Setting up the test', note: '200 travel photos through both services' },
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
        status: 'next',
      },
      {
        title: 'Restricted keys',
        detail: 'Amazon: a user that can only check photos. Google: a key that only works with the Vision API.',
        status: 'next',
      },
      { title: 'Budget alerts', detail: 'One in each account.', status: 'next' },
      {
        title: 'About 200 travel photos',
        detail: 'Beaches, swimwear, statues, temples, festivals, bars, markets and museums, all with permission to use.',
        status: 'next',
      },
      { title: 'Run the test and choose', detail: 'The same photos go through both services.', status: 'todo' },
    ],
  },
  {
    name: '2. Build and test',
    steps: [
      { title: 'Check in the media engine', detail: 'Runs before the finished photo is published.', status: 'todo' },
      { title: 'Photo review page in admin', detail: 'Shows the photo, its owner and the reason, with Approve and Block.', status: 'todo' },
      { title: 'Message for members', detail: 'Asks them to choose another photo when one is blocked.', status: 'todo' },
    ],
  },
  {
    name: '3. Trial on real uploads',
    steps: [
      { title: 'At least 7 days, blocking nothing', detail: 'Records what it would do, so the rules can be adjusted.', status: 'todo' },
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

export const OUTCOMES = [
  { result: 'Fine', action: 'Published', detail: 'Nothing changes for the member.' },
  { result: 'Doubtful', action: 'Published, then reviewed', detail: 'A person keeps it or blocks it in admin.' },
  { result: 'Clearly explicit', action: 'Blocked', detail: 'The member is asked to choose another photo. It can be restored for 30 days.' },
  { result: 'No answer from the service', action: 'Published for now', detail: 'Checked again later, so uploads never depend on the service.' },
];

export const RULES = [
  {
    action: 'Block',
    amazon: 'Explicit, 90 or more',
    google: 'adult: VERY_LIKELY',
  },
  {
    action: 'Review',
    amazon: 'Explicit, 60 to 90. Graphic violence, disturbing images and hate symbols, 80 or more. Weapons, 90 or more',
    google: 'adult: LIKELY. violence: LIKELY or VERY_LIKELY. racy: VERY_LIKELY',
  },
  {
    action: 'Ignore, but record',
    amazon: 'Swimwear, partial nudity, kissing, alcohol, tobacco, gambling, gestures',
    google: 'medical, spoof, and every lower rating',
  },
];
