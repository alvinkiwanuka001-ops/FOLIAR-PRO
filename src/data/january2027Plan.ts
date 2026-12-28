export type CampaignId = 'prep' | 'newyear' | 'graduation' | 'business' | 'valentine';

export type TeamLane =
  | 'Founder'
  | 'Design'
  | 'Content'
  | 'Sales'
  | 'Production'
  | 'Care & Finance';

export const TEAM_LANES: TeamLane[] = [
  'Founder',
  'Design',
  'Content',
  'Sales',
  'Production',
  'Care & Finance',
];

export const LANE_STYLES: Record<TeamLane, { dot: string; bg: string; text: string }> = {
  Founder: { dot: '#0D0D10', bg: '#ECEEF0', text: '#0D0D10' },
  Design: { dot: '#7C3AED', bg: '#F5F3FF', text: '#5B21B6' },
  Content: { dot: '#E11D8C', bg: '#FDF2F8', text: '#9D174D' },
  Sales: { dot: '#EA580C', bg: '#FFF7ED', text: '#9A3412' },
  Production: { dot: '#0F766E', bg: '#F0FDFA', text: '#115E59' },
  'Care & Finance': { dot: '#2563EB', bg: '#EFF6FF', text: '#1D4ED8' },
};

export interface TimetableSlot {
  time: string;
  label: string;
}

export const DAILY_TIMETABLE: TimetableSlot[] = [
  { time: '8:30', label: 'Ten-minute check-in: yesterday, today, blockers.' },
  { time: '8:45–11:00', label: 'Inbox, mockups & quotes (care/design); film or edit (content); outreach (sales).' },
  { time: '11:00–13:00', label: 'Printing & framing (production); walk-ins (sales); filming on Tuesdays.' },
  { time: '14:00–17:00', label: 'Deliveries, installs, B2B meetings.' },
  { time: '17:00–18:00', label: 'Post and reply to comments and stories.' },
  { time: '18:00–19:00', label: 'Reconcile cash and orders; update the sheets.' },
  { time: '19:00–21:00', label: 'One person on rotation covers evening chats and the evening post.' },
];

export type PipelineStage = 'Lead' | 'Contacted' | 'Mockup' | 'Proposal' | 'Won';

export const PIPELINE_STAGES: PipelineStage[] = [
  'Lead',
  'Contacted',
  'Mockup',
  'Proposal',
  'Won',
];

export interface TouchStep {
  day: number;
  label: string;
  action: string;
}

export const B2B_TOUCHES: TouchStep[] = [
  { day: 0, label: 'Day 0', action: 'WhatsApp intro with three install photos and one question.' },
  { day: 2, label: 'Day 2', action: 'Follow and comment on their Instagram.' },
  { day: 4, label: 'Day 4', action: 'Walk-in with the sample kit and price sheet.' },
  { day: 7, label: 'Day 7', action: 'Send a mockup of their wall.' },
  { day: 12, label: 'Day 12', action: 'Share a case study of a similar business.' },
  { day: 20, label: 'Day 20', action: 'Offer a pilot: a Foliar Corner or the Trio.' },
  { day: 30, label: 'Day 30', action: 'Final call and a request for a referral.' },
];

export const B2B_CATEGORIES = [
  'Café / Lounge',
  'Salon / Barbershop',
  'Office',
  'Bar / Restaurant',
  'Hotel / Lodge',
  'Developer / Airbnb',
  'Other',
] as const;

export const B2B_PACKAGES = [
  { label: 'Café & Lounge Trio (UGX 420k)', value: 420000 },
  { label: 'Statement Diptych (UGX 490k)', value: 490000 },
  { label: 'Show-House 6-Pack (UGX 540k)', value: 540000 },
  { label: 'Room Makeover 5 (UGX 700k)', value: 700000 },
  { label: 'Gallery Trio idea (UGX 400k)', value: 400000 },
  { label: 'Anchor Trio (UGX 320k)', value: 320000 },
  { label: 'Foliar Corner (loan, 15% comm.)', value: 0 },
  { label: 'Custom bulk order', value: 1200000 },
] as const;

export interface CampaignMeta {
  id: CampaignId | 'all';
  label: string;
  shortLabel: string;
  dates: string;
  color: string;
  softBg: string;
  textColor: string;
}

export interface CampaignDetail {
  id: CampaignId;
  letter: string;
  title: string;
  dates: string;
  color: string;
  goal: string;
  offer: string;
  execution: string;
  owner: string;
  note?: string;
}

export interface BackgroundProject {
  id: string;
  project: string;
  action: string;
  when: string;
  owner: string;
}

export interface KpiTarget {
  key: string;
  label: string;
  shortLabel: string;
  weekly: [number, number, number, number, number];
  target: number;
  owner: string;
  step?: string;
  unit?: string;
}

export interface PrepItem {
  id: string;
  type: 'decision' | 'setup';
  number?: number;
  text: string;
  why?: string;
  owner?: string;
  lane: TeamLane;
  due?: string;
}

export interface DailyPlanItem {
  date: string;
  isoDate: string;
  day: string;
  phase: CampaignId;
  week: string;
  lane: TeamLane;
  task: string;
  post: string;
}

export interface WhatsAppScript {
  id: string;
  title: string;
  tag: string;
  body: string;
}

export interface PriceRow {
  size: string;
  price: number;
}

export interface SetItem {
  name: string;
  pieces: string;
  price: number;
  separately: number;
}

export interface QuotingExample {
  request: string;
  quote: string;
  how: string;
}

export interface MarginRow {
  size: string;
  price: number;
  estCost20k: number;
  margin20k: string;
  margin5k: string;
}

export interface WeekMilestone {
  week: string;
  dates: string;
  focus: string;
  actions: string;
  target: string;
}

export interface RuleItem {
  number: number;
  text: string;
  category: string;
}

export const JAN2027_THEME = {
  title: 'January 2027 Action Plan',
  subtitle: 'Wall Makeover Month',
  tagline: 'New year, new walls.',
  description:
    'Everything in January points at one idea: every wall in Kampala gets a makeover. Individuals send a photo of a wall and get a free mockup. Graduates and couples get gifts. Cafés, salons and landlords get a ready package.',
  edition: 'Kampala, Uganda · Edition: 26 December 2026',
  pdfPath: '/assets/aistudio/Foliar_January_2027_Action_Plan_6eb7d849.pdf',
};

export const NORTH_STAR_TARGETS = [
  { label: 'Revenue target', value: 'UGX 8m', detail: 'Floor 5m · Stretch 11m' },
  { label: 'Orders', value: '30', detail: 'Incl. 5 sets · ~UGX 140k avg' },
  { label: 'Business deals', value: '3', detail: 'Plus 3 Foliar Corners' },
  { label: 'Videos posted', value: '30', detail: '400 new WA contacts · 15 reviews' },
];

export const FIVE_GOALS = [
  {
    number: 1,
    title: 'Sell 30 orders at a healthy price',
    detail: 'Use the final price lists. No random discounts. Average order about UGX 140,000.',
  },
  {
    number: 2,
    title: 'Win 3 business deals',
    detail: '100 outreach messages, 12 meetings or mockups, 6 proposals, 3 deals (about UGX 1.2m each).',
  },
  {
    number: 3,
    title: 'Own graduation week',
    detail: '10 graduation orders around 11 to 15 January (dates to verify).',
  },
  {
    number: 4,
    title: "Open Valentine's pre-orders",
    detail: 'Launch on 25 January; 8 orders by 31 January; cut-off 7 February.',
  },
  {
    number: 5,
    title: 'Build proof and your own audience',
    detail: '15 reviews, 30 videos, 400 new WhatsApp contacts, 2 case studies (cinema and one business).',
  },
];

export const CAMPAIGN_FILTERS: CampaignMeta[] = [
  {
    id: 'all',
    label: 'All',
    shortLabel: 'All',
    dates: '27 Dec – 31 Jan',
    color: '#0D0D10',
    softBg: '#F4F5F7',
    textColor: '#0D0D10',
  },
  {
    id: 'prep',
    label: 'Prep (27–31 Dec)',
    shortLabel: 'Prep',
    dates: '27–31 Dec',
    color: '#6B7280',
    softBg: '#F3F4F6',
    textColor: '#374151',
  },
  {
    id: 'newyear',
    label: 'New Year, New Walls',
    shortLabel: 'New Year',
    dates: '1–10 Jan',
    color: '#E11D8C',
    softBg: '#FDF2F8',
    textColor: '#9D174D',
  },
  {
    id: 'graduation',
    label: 'Graduation Week',
    shortLabel: 'Graduation',
    dates: '4–17 Jan',
    color: '#EA580C',
    softBg: '#FFF7ED',
    textColor: '#9A3412',
  },
  {
    id: 'business',
    label: 'Business Month',
    shortLabel: 'Business',
    dates: '4–31 Jan',
    color: '#7C3AED',
    softBg: '#F5F3FF',
    textColor: '#5B21B6',
  },
  {
    id: 'valentine',
    label: "Valentine's",
    shortLabel: "Valentine's",
    dates: '25 Jan–7 Feb',
    color: '#DB2777',
    softBg: '#FCE7F3',
    textColor: '#9D174D',
  },
];

export const FIVE_CAMPAIGNS: CampaignDetail[] = [
  {
    id: 'newyear',
    letter: 'A',
    title: 'New Year, New Walls',
    dates: '1–10 January',
    color: '#E11D8C',
    goal: '90 chats, 30 mockups and 10 orders by 10 January. Make the new price list known.',
    offer:
      'Free wall-photo mockup for everyone. A free hanging kit for the first 10 orders. The 2027 price list (standard, large and sets).',
    execution:
      'Price reveal on 31 Dec and 1 Jan. "Wall Rescue" before-and-after videos. Thursday Drop 1 on 7 January. A mockup reply within 24 hours to every wall photo.',
    owner: 'Content (videos), Customer care (chats and mockups), Design (mockups)',
    note: 'Optional contest: Best wall story wins a free 40×60 (entry free, panel-judged, verify gaming rule).',
  },
  {
    id: 'graduation',
    letter: 'B',
    title: 'Graduation Week',
    dates: '4–17 January (peak 11–15)',
    color: '#EA580C',
    goal: "10 graduation orders; 3 student creators; 15 reviews. Makerere's 77th graduation scheduled 11–15 Jan (verify).",
    offer:
      'Graduate Frame: 40×60 (65,000) or 50×70 (82,000) with portrait or art. Graduation Gift Duo: 30×40 + 40×60 for 100,000.',
    execution:
      'Teaser 4 Jan. Pre-orders open 8 Jan. Order cut-off 12 Jan for delivery by 15 Jan. Daily content 11–15 Jan. Message: "Frame the moment."',
    owner: 'Content (daily posts), Sales (permissions, creators), Production (ready-made stock)',
  },
  {
    id: 'business',
    letter: 'C',
    title: 'Business Month',
    dates: '4–31 January',
    color: '#7C3AED',
    goal: '100 outreach messages, 12 meetings or mockups, 6 proposals, 3 deals and 3 Foliar Corners.',
    offer:
      'Foliar Corner (display on loan, 15% commission). Café & Lounge Trio 420,000. Statement Diptych 490,000. Show-House 6-Pack 540,000. Room Makeover 5 at 700,000 (free Kampala delivery & install). Volume: 5+ 5%, 10+ 8%, 20+ 10%.',
    execution:
      '25 messages/week to a list of 100. Walk-ins on Tuesdays & Thursdays. Mockup within 24h; proposal within 48h. 50–70% deposit above UGX 800,000.',
    owner: 'Sales and partnerships lead, with Design for mockups',
  },
  {
    id: 'valentine',
    letter: 'D',
    title: "Valentine's Pre-orders",
    dates: '25 January to 7 February',
    color: '#DB2777',
    goal: "8 pre-orders by 31 January, 15 by the cut-off on 7 February. Valentine's Day is Sunday 14 February.",
    offer:
      "Gift Duo 100,000. Couple's Pair 340,000. A 30×40 gift piece at 40,000. Couple portrait from photo: 50×70 (82,000) plus design fee (30,000–50,000).",
    execution:
      'Teaser 25 Jan. Creator videos 27 Jan. Thursday Drop 4 on 28 Jan. Countdown in WhatsApp Status. Deliveries 10–13 Feb.',
    owner: 'Content, Design (couple mockups), Customer care',
    note: "Pure pay on delivery for Gift Duo and 30×40; commitment fee for custom portraits and Couple's Pair.",
  },
];

export const BACKGROUND_PROJECTS: BackgroundProject[] = [
  {
    id: 'bp-tef',
    project: 'TEF grant',
    action: "Applications for the 2027 programme open 1 Jan (US$5,000 seed capital; last year's window ran 1 Jan–1 Mar). Submit in the first week.",
    when: 'Submit by 7 Jan',
    owner: 'Founder',
  },
  {
    id: 'bp-jumia',
    project: 'Jumia test',
    action: 'Register for free, check the real commission, list 5 standard sizes only if the numbers work.',
    when: 'Decide 6 Jan',
    owner: 'Sales',
  },
  {
    id: 'bp-doomsday',
    project: 'Doomsday case study',
    action: 'Turn the cinema campaign into a one-page case study with real numbers and send it to 20 businesses.',
    when: 'By 10 Jan',
    owner: 'Sales, Content',
  },
  {
    id: 'bp-colourclub',
    project: 'Colour Club channel',
    action: 'A WhatsApp channel for drops and early access. Ask every customer to join.',
    when: 'Live 1 Jan',
    owner: 'Customer care',
  },
  {
    id: 'bp-costsheet',
    project: 'Cost sheet',
    action: 'Real cost per size from your printer and both carpenters.',
    when: 'By 7 Jan',
    owner: 'Production',
  },
];

export const KPI_TARGETS: KpiTarget[] = [
  {
    key: 'chats',
    label: 'New WhatsApp chats',
    shortLabel: 'WA Chats',
    weekly: [20, 45, 55, 45, 40],
    target: 205,
    owner: 'Care',
  },
  {
    key: 'mockups',
    label: 'Mockups sent',
    shortLabel: 'Mockups',
    weekly: [8, 18, 20, 18, 16],
    target: 80,
    owner: 'Design',
  },
  {
    key: 'orders',
    label: 'Orders',
    shortLabel: 'Orders',
    weekly: [3, 7, 9, 6, 5],
    target: 30,
    owner: 'Care',
  },
  {
    key: 'outreach',
    label: 'B2B outreach messages',
    shortLabel: 'B2B Outreach',
    weekly: [0, 25, 25, 25, 25],
    target: 100,
    owner: 'Sales',
  },
  {
    key: 'meetings',
    label: 'Meetings or mockups (B2B)',
    shortLabel: 'B2B Meetings',
    weekly: [0, 3, 3, 3, 3],
    target: 12,
    owner: 'Sales',
  },
  {
    key: 'proposals',
    label: 'Proposals',
    shortLabel: 'Proposals',
    weekly: [0, 1, 2, 2, 1],
    target: 6,
    owner: 'Sales',
  },
  {
    key: 'deals',
    label: 'Deals',
    shortLabel: 'Deals',
    weekly: [0, 0, 1, 1, 1],
    target: 3,
    owner: 'Sales',
  },
  {
    key: 'videos',
    label: 'Videos posted',
    shortLabel: 'Videos',
    weekly: [3, 7, 7, 7, 6],
    target: 30,
    owner: 'Content',
  },
  {
    key: 'reviews',
    label: 'Reviews with photos',
    shortLabel: 'Reviews',
    weekly: [1, 3, 4, 4, 3],
    target: 15,
    owner: 'Care',
  },
  {
    key: 'contacts',
    label: 'New WhatsApp contacts',
    shortLabel: 'WA Contacts',
    weekly: [30, 90, 110, 90, 80],
    target: 400,
    owner: 'Content',
  },
  {
    key: 'revenue',
    label: 'Revenue (UGX million)',
    shortLabel: 'Revenue (M)',
    weekly: [0.4, 1.1, 1.9, 2.1, 2.5],
    target: 8.0,
    owner: 'Founder',
    step: '0.1',
    unit: 'M',
  },
];

export const WEEK_MILESTONES: WeekMilestone[] = [
  {
    week: 'W0',
    dates: '27–31 Dec',
    focus: 'Prep and announce',
    actions: 'Settle the eight decisions. Finish the set-up checklist. Film 10 videos. Send the 2027 prices broadcast. Post the price reveal on 31 Dec.',
    target: 'Decisions made; broadcast sent',
  },
  {
    week: 'W1',
    dates: '1–3 Jan',
    focus: 'Launch',
    actions: 'Holiday on the 1st. TEF opens. "New year, new walls" goes live. Colour Club channel opens. Film and schedule.',
    target: '20 chats, 8 mockups, 3 orders',
  },
  {
    week: 'W2',
    dates: '4–10 Jan',
    focus: 'New Year, New Walls + Business starts',
    actions: 'Confirm suppliers. 25 B2B messages. Contact 5 creators. Drop 1 on the 7th. Submit TEF. Graduation pre-orders open on the 8th. Jumia decision on the 6th.',
    target: '65 chats, 26 mockups, 10 orders, 25 outreach',
  },
  {
    week: 'W3',
    dates: '11–17 Jan',
    focus: 'Graduation week',
    actions: 'Daily graduation content. Order cut-off on the 12th. Deliveries by the 15th. Drop 2 on the 14th. Proposals out. First Foliar Corner visits.',
    target: '120 chats, 46 mockups, 19 orders, 50 outreach',
  },
  {
    week: 'W4',
    dates: '18–24 Jan',
    focus: 'Business push',
    actions: 'Close proposals. Install Foliar Corners. Drop 3 on the 21st. Case study posts. Valentine mockups ready.',
    target: '165 chats, 64 mockups, 25 orders, 75 outreach',
  },
  {
    week: 'W5',
    dates: '25–31 Jan',
    focus: "Valentine's and review",
    actions: 'Pre-orders open on the 25th. Creator videos. Drop 4 on the 28th. Cash check on the 29th. Month-end review on the 31st.',
    target: '205 chats, 80 mockups, 30 orders, 100 outreach, UGX 8m',
  },
];

export const REVENUE_MIX = [
  { source: 'Individuals', maths: '25 single pieces × about 112,000', ugx: '2.8m' },
  { source: 'Sets', maths: '5 sets × about 280,000', ugx: '1.4m' },
  { source: 'Businesses', maths: '3 deals × about 1.2m', ugx: '3.6m' },
];

export const CASH_PICTURE = [
  { metric: 'Revenue', margin58: '8.0m', margin45: '8.0m' },
  { metric: 'Gross profit (after canvas, frame, nails, delivery)', margin58: '4.6m', margin45: '3.6m' },
  { metric: 'Fixed costs (data, transport, workspace, tools, marketing)', margin58: '3.5m', margin45: '3.5m' },
  { metric: 'Left for the team pool and growth fund', margin58: 'about 1.1m', margin45: 'about 0.1m' },
];

export const PREP_ITEMS: PrepItem[] = [
  {
    id: 'd1',
    type: 'decision',
    number: 1,
    text: 'Is the UGX 20,000 for nails per piece or per order?',
    why: 'At 20,000 per piece, the 30×40 (40,000) keeps only about 22% and the 40×60 (65,000) about 38%.',
    owner: 'Production, finance',
    lane: 'Production',
    due: '28 Dec',
  },
  {
    id: 'd2',
    type: 'decision',
    number: 2,
    text: "Price of the black wooden finish, and each carpenter's price per size",
    why: 'The 150×80 black-frame quote (650,000) assumed about 15,000 for the finish.',
    owner: 'Production',
    lane: 'Production',
    due: '29 Dec',
  },
  {
    id: 'd3',
    type: 'decision',
    number: 3,
    text: 'Printer roll width for 150–180 cm heights; panels for 240–300 cm',
    why: 'A wide piece cannot be printed in one go on a narrow roll.',
    owner: 'Production',
    lane: 'Production',
    due: '29 Dec',
  },
  {
    id: 'd4',
    type: 'decision',
    number: 4,
    text: 'Add unlisted sizes? (for example 40×80 at 80,000)',
    why: 'Customers will ask. Decide the price now.',
    owner: 'Founder',
    lane: 'Founder',
    due: '29 Dec',
  },
  {
    id: 'd5',
    type: 'decision',
    number: 5,
    text: 'Deposit rule: suggest 40% on large pieces and sets over UGX 400,000',
    why: 'Protects pay on delivery.',
    owner: 'Founder',
    lane: 'Founder',
    due: '29 Dec',
  },
  {
    id: 'd6',
    type: 'decision',
    number: 6,
    text: 'Honour old quotes until 15 January?',
    why: 'Fair to people already priced; the new list is 28–95% higher on small sizes.',
    owner: 'Founder',
    lane: 'Founder',
    due: '28 Dec',
  },
  {
    id: 'd7',
    type: 'decision',
    number: 7,
    text: 'Jumia: go or no-go (test only)',
    why: 'Check the real commission before you list anything (Appendix B).',
    owner: 'Sales',
    lane: 'Sales',
    due: '6 Jan',
  },
  {
    id: 'd8',
    type: 'decision',
    number: 8,
    text: 'Assign the six lanes in writing',
    why: 'Every number needs one owner.',
    owner: 'Founder',
    lane: 'Founder',
    due: '28 Dec',
  },
  {
    id: 'c1',
    type: 'setup',
    number: 1,
    lane: 'Care & Finance',
    text: 'WhatsApp Business: catalogue with every size and the eight sets (use your price images); quick replies; labels; away message',
  },
  {
    id: 'c2',
    type: 'setup',
    number: 2,
    lane: 'Content',
    text: 'Pin the standard, large and sets price images in your Instagram Highlights and WhatsApp Status',
  },
  {
    id: 'c3',
    type: 'setup',
    number: 3,
    lane: 'Content',
    text: 'Update TikTok and Instagram bios: "Custom canvas art. Free mockup of your wall. Pay when you love it." plus the wa.me link',
  },
  {
    id: 'c4',
    type: 'setup',
    number: 4,
    lane: 'Care & Finance',
    text: 'Google Business Profile created (photos, hours, WhatsApp link)',
  },
  {
    id: 'c5',
    type: 'setup',
    number: 5,
    lane: 'Care & Finance',
    text: 'Google Sheet with six tabs: Leads, Orders, Pipeline, Content, Cash, Scoreboard',
  },
  {
    id: 'c6',
    type: 'setup',
    number: 6,
    lane: 'Production',
    text: 'Costing sheet filled with real carpenter and printer prices',
  },
  {
    id: 'c7',
    type: 'setup',
    number: 7,
    lane: 'Sales',
    text: 'Doomsday debrief: entries, new contacts, views, orders. Start the case study page',
  },
  {
    id: 'c8',
    type: 'setup',
    number: 8,
    lane: 'Production',
    text: 'Pre-cut frames in the top sizes (40×60, 50×70, 60×80, 80×120) so ready-made orders ship in 2–3 days',
  },
  {
    id: 'c9',
    type: 'setup',
    number: 9,
    lane: 'Sales',
    text: 'Sample kit: three small framed pieces, a canvas corner, price sheet, business cards',
  },
  {
    id: 'c10',
    type: 'setup',
    number: 10,
    lane: 'Production',
    text: 'Confirm print and frame slots with both suppliers for 4 January onwards',
  },
  {
    id: 'c11',
    type: 'setup',
    number: 11,
    lane: 'Content',
    text: 'Send the "2027 prices" broadcast and post the price reveal on 31 December',
  },
  {
    id: 'c12',
    type: 'setup',
    number: 12,
    lane: 'Founder',
    text: 'TEF application documents ready (one-page summary, six weeks of numbers)',
  },
];

export const DAILY_PLAN: DailyPlanItem[] = [
  { date: '27 Dec', isoDate: '2026-12-27', day: 'Sun', phase: 'prep', week: 'W0', lane: 'Founder', task: 'Settle the prep decisions; assign the six lanes.', post: 'Teaser: "Something new is coming."' },
  { date: '28 Dec', isoDate: '2026-12-28', day: 'Mon', phase: 'prep', week: 'W0', lane: 'Production', task: 'Confirm supplier slots; fill the costing sheet; load the catalogue.', post: 'Teaser: new prices, new sizes, new sets.' },
  { date: '29 Dec', isoDate: '2026-12-29', day: 'Tue', phase: 'prep', week: 'W0', lane: 'Content', task: 'Film day (10 videos); build the mockup library.', post: 'Behind the scenes.' },
  { date: '30 Dec', isoDate: '2026-12-30', day: 'Wed', phase: 'prep', week: 'W0', lane: 'Content', task: 'Edit; finish price images; send the 2027 prices broadcast.', post: 'Price check video.' },
  { date: '31 Dec', isoDate: '2026-12-31', day: 'Thu', phase: 'prep', week: 'W0', lane: 'Founder', task: 'Post the price reveal; Doomsday debrief.', post: '"2026 in 60 seconds."' },
  { date: '1 Jan', isoDate: '2027-01-01', day: 'Fri', phase: 'newyear', week: 'W1', lane: 'Founder', task: 'Holiday. Open the TEF application. No deliveries.', post: '"New year, new walls." Free mockup call to action.' },
  { date: '2 Jan', isoDate: '2027-01-02', day: 'Sat', phase: 'newyear', week: 'W1', lane: 'Content', task: 'Film day; answer chats; light deliveries.', post: 'Wall Rescue 1.' },
  { date: '3 Jan', isoDate: '2027-01-03', day: 'Sun', phase: 'newyear', week: 'W1', lane: 'Sales', task: 'Rest. Schedule posts. Sales lead finishes the 100-account list.', post: 'Scheduled.' },
  { date: '4 Jan', isoDate: '2027-01-04', day: 'Mon', phase: 'newyear', week: 'W2', lane: 'Sales', task: 'Week plan; confirm suppliers; first 25 B2B messages.', post: 'Mockup reveal.' },
  { date: '5 Jan', isoDate: '2027-01-05', day: 'Tue', phase: 'newyear', week: 'W2', lane: 'Content', task: 'Film day; contact 5 creators; build the graduation page.', post: 'Process ASMR.' },
  { date: '6 Jan', isoDate: '2027-01-06', day: 'Wed', phase: 'newyear', week: 'W2', lane: 'Sales', task: 'Edit; B2B follow-ups; Jumia go or no-go.', post: 'Pick a size by your sofa.' },
  { date: '7 Jan', isoDate: '2027-01-07', day: 'Thu', phase: 'newyear', week: 'W2', lane: 'Founder', task: 'Thursday Drop 1; submit TEF; post in the Colour Club channel.', post: 'Drop reveal (Foliar Flow).' },
  { date: '8 Jan', isoDate: '2027-01-08', day: 'Fri', phase: 'newyear', week: 'W2', lane: 'Care & Finance', task: 'Proof day; graduation pre-orders open; walk-ins.', post: 'Customer story.' },
  { date: '9 Jan', isoDate: '2027-01-09', day: 'Sat', phase: 'newyear', week: 'W2', lane: 'Production', task: 'Deliveries; film delivery reactions.', post: 'Pay after you see it.' },
  { date: '10 Jan', isoDate: '2027-01-10', day: 'Sun', phase: 'newyear', week: 'W2', lane: 'Sales', task: 'Rest; stock the graduation sizes; send the cinema case study.', post: 'Graduation teaser.' },
  { date: '11 Jan', isoDate: '2027-01-11', day: 'Mon', phase: 'graduation', week: 'W3', lane: 'Sales', task: 'Graduation week starts; week plan; 25 B2B messages.', post: '"Frame the moment."' },
  { date: '12 Jan', isoDate: '2027-01-12', day: 'Tue', phase: 'graduation', week: 'W3', lane: 'Content', task: 'Graduation film day; order cut-off for delivery by the 15th.', post: 'Graduate Frame reveal.' },
  { date: '13 Jan', isoDate: '2027-01-13', day: 'Wed', phase: 'graduation', week: 'W3', lane: 'Production', task: 'Graduation deliveries; edit.', post: 'Student creator video.' },
  { date: '14 Jan', isoDate: '2027-01-14', day: 'Thu', phase: 'graduation', week: 'W3', lane: 'Sales', task: 'Thursday Drop 2 (Graduation); proposals out.', post: 'Graduation Gift Duo.' },
  { date: '15 Jan', isoDate: '2027-01-15', day: 'Fri', phase: 'graduation', week: 'W3', lane: 'Care & Finance', task: 'Last graduation deliveries; collect reviews.', post: 'Graduation reactions.' },
  { date: '16 Jan', isoDate: '2027-01-16', day: 'Sat', phase: 'graduation', week: 'W3', lane: 'Production', task: 'Deliveries and installs; film.', post: 'Wall of the Week.' },
  { date: '17 Jan', isoDate: '2027-01-17', day: 'Sun', phase: 'graduation', week: 'W3', lane: 'Founder', task: 'Rest; 30-minute mid-month review.', post: 'Scheduled.' },
  { date: '18 Jan', isoDate: '2027-01-18', day: 'Mon', phase: 'business', week: 'W4', lane: 'Sales', task: 'Close proposals; install Foliar Corner 1; 25 messages.', post: 'Install teaser.' },
  { date: '19 Jan', isoDate: '2027-01-19', day: 'Tue', phase: 'business', week: 'W4', lane: 'Content', task: 'Film the install; walk-ins.', post: 'Café transformation.' },
  { date: '20 Jan', isoDate: '2027-01-20', day: 'Wed', phase: 'business', week: 'W4', lane: 'Sales', task: 'B2B block; edit.', post: 'Price check on sets.' },
  { date: '21 Jan', isoDate: '2027-01-21', day: 'Thu', phase: 'business', week: 'W4', lane: 'Content', task: 'Thursday Drop 3 (Business); post the case study.', post: 'Café & Lounge Trio.' },
  { date: '22 Jan', isoDate: '2027-01-22', day: 'Fri', phase: 'business', week: 'W4', lane: 'Care & Finance', task: 'Proof day; follow-ups; reviews.', post: 'Customer story.' },
  { date: '23 Jan', isoDate: '2027-01-23', day: 'Sat', phase: 'business', week: 'W4', lane: 'Production', task: 'Deliveries and installs.', post: 'Wall rescue.' },
  { date: '24 Jan', isoDate: '2027-01-24', day: 'Sun', phase: 'business', week: 'W4', lane: 'Design', task: 'Rest; finish the Valentine mockups.', post: 'Scheduled.' },
  { date: '25 Jan', isoDate: '2027-01-25', day: 'Mon', phase: 'valentine', week: 'W5', lane: 'Sales', task: 'Valentine pre-orders open; 25 B2B messages.', post: 'Valentine announcement.' },
  { date: '26 Jan', isoDate: '2027-01-26', day: 'Tue', phase: 'valentine', week: 'W5', lane: 'Content', task: 'Public holiday (check). Light day; schedule posts.', post: 'Scheduled.' },
  { date: '27 Jan', isoDate: '2027-01-27', day: 'Wed', phase: 'valentine', week: 'W5', lane: 'Design', task: 'Creator videos go live; couple mockups.', post: "Couple's Pair reveal." },
  { date: '28 Jan', isoDate: '2027-01-28', day: 'Thu', phase: 'valentine', week: 'W5', lane: 'Content', task: 'Thursday Drop 4 (Valentine).', post: 'Gift Duo and 30×40 gifts.' },
  { date: '29 Jan', isoDate: '2027-01-29', day: 'Fri', phase: 'valentine', week: 'W5', lane: 'Care & Finance', task: 'Cash and order reconciliation; proof day.', post: 'Countdown to the 7 Feb cut-off.' },
  { date: '30 Jan', isoDate: '2027-01-30', day: 'Sat', phase: 'valentine', week: 'W5', lane: 'Production', task: 'Deliveries; film.', post: 'Behind the scenes.' },
  { date: '31 Jan', isoDate: '2027-01-31', day: 'Sun', phase: 'valentine', week: 'W5', lane: 'Founder', task: 'Month-end review; plan February.', post: 'Thank-you and results post.' },
];

export const WHATSAPP_SCRIPTS: WhatsAppScript[] = [
  {
    id: 'broadcast',
    tag: 'Send 30 Dec',
    title: 'Price update broadcast',
    body: "Happy New Year from Foliar Frames! From 1 January 2027 we have a new price list with more sizes and new sets (Gift Duo, Anchor Trio, Room Makeover and more). Any quote we sent you before stays valid until 15 January. Reply WALL with a photo of your wall and we'll show you the art on it, free.",
  },
  {
    id: 'first-reply',
    tag: 'Target: ≤15 mins',
    title: 'First reply',
    body: "Hi [name], thanks for messaging Foliar Frames. We make colourful custom canvas art in any size, and you pay only when you've seen it on your wall. Which room is it for? Send me a photo of the wall and I'll send a free mockup within 24 hours.",
  },
  {
    id: 'quote',
    tag: 'Sales',
    title: 'Quote with real prices',
    body: 'For your [wall] I suggest: Good: 60 × 80cm, UGX 100,000. Better: Gallery Trio, UGX [price]. Best: 80 × 120cm, UGX 220,000. All include the wood frame. Delivery is [fee or free]. Ready in [days]. Which one feels right?',
  },
  {
    id: 'cheaper',
    tag: 'Objection',
    title: '"Last month it was cheaper"',
    body: "You're right that we updated our prices for 2027. The new list reflects the quality of the canvas and frame and the free mockup. Because you asked before 1 January, I'm happy to keep your earlier quote until 15 January. Shall I hold it for you?",
  },
  {
    id: 'tight',
    tag: 'Objection',
    title: '"It\'s expensive / money is tight"',
    body: 'I understand, January is a heavy month. Our pieces start at UGX 40,000 (30×40) and UGX 65,000 (40×60), and you pay only after you see it. Would a smaller piece or the Gift Duo at UGX 100,000 work better for you?',
  },
  {
    id: 'graduation',
    tag: 'Campaign',
    title: 'Graduation',
    body: "Congratulations on graduating, [name]! Frame the moment: a 40×60 portrait or art piece is UGX 65,000, a 50×70 is UGX 82,000, and the Gift Duo is UGX 100,000. Order by 12 January and we'll deliver by 15 January. Send me the photo and I'll show you a mockup.",
  },
  {
    id: 'valentine',
    tag: 'Campaign',
    title: "Valentine's",
    body: "Valentine's is on Sunday 14 February. Our Gift Duo is UGX 100,000, the Couple's Pair UGX 340,000 and a 30×40 gift piece UGX 40,000. Pre-order by 7 February and we'll deliver on 10 to 13 February. Shall I send you a mockup above your bed or console?",
  },
  {
    id: 'deposit',
    tag: 'Large or Set',
    title: 'Deposit request',
    body: "To start your [piece or set] we ask for a 40% commitment of UGX [amount] by mobile money, which counts towards the price. The balance is paid on delivery after you've seen it. Shall I send the details?",
  },
  {
    id: 'business-intro',
    tag: 'B2B Outreach',
    title: 'Business intro',
    body: "Hi [name], I'm [your name] from Foliar Frames. We make custom canvas art for cafés, salons and offices, framed in wood and delivered in days. For a space like yours, our Café & Lounge Trio is UGX 420,000 and I can send a free mockup of your wall. May I?",
  },
  {
    id: 'review',
    tag: 'After delivery',
    title: 'Review request',
    body: 'Thank you, [name]! Could you send a photo of your wall and a one-line review? If a friend orders, you both get UGX 10,000 credit. [review link]',
  },
];

export const SEVEN_RULES: RuleItem[] = [
  { number: 1, category: 'Pricing', text: 'Use the published price list. No improvising.' },
  { number: 2, category: 'Production', text: 'No custom piece starts without an approved mockup and a confirmed address.' },
  { number: 3, category: 'Payments', text: 'Large pieces and sets need a commitment fee or deposit.' },
  { number: 4, category: 'Proof', text: 'Every delivery is filmed (with permission) and every sale gets a review request.' },
  { number: 5, category: 'Speed', text: 'Reply to every message within 15 minutes between 8am and 9pm.' },
  { number: 6, category: 'Legal', text: 'Nothing from film studios, clubs or celebrities goes into designs or ads.' },
  { number: 7, category: 'Cash', text: 'Cash and mobile money are reconciled every evening.' },
];

export const NEVER_LIST = [
  'Never start a custom piece without a mockup approval and a confirmed address.',
  'Never promise a date you have not checked with production.',
  'Never give open credit to a business.',
  "Never use someone else's characters, logos or likeness.",
  'Never discount on the spot to close a chat; offer a perk or a smaller size.',
  'Never leave a delivery unfilmed (with permission) or unrecorded.',
];

export const STANDARD_RECT_PRICES: PriceRow[] = [
  { size: '30 × 40', price: 40000 },
  { size: '40 × 60', price: 65000 },
  { size: '50 × 70', price: 82000 },
  { size: '60 × 75', price: 92000 },
  { size: '60 × 80', price: 100000 },
  { size: '60 × 90', price: 120000 },
  { size: '60 × 120', price: 150000 },
  { size: '70 × 100', price: 150000 },
  { size: '80 × 100', price: 180000 },
  { size: '80 × 120', price: 220000 },
  { size: '90 × 120', price: 240000 },
  { size: '100 × 120', price: 260000 },
];

export const STANDARD_SQUARE_PRICES: PriceRow[] = [
  { size: '30 × 30', price: 35000 },
  { size: '40 × 40', price: 60000 },
  { size: '50 × 50', price: 70000 },
  { size: '60 × 60', price: 85000 },
  { size: '80 × 80', price: 180000 },
  { size: '100 × 100', price: 250000 },
  { size: '120 × 120', price: 300000 },
];

export const LARGE_PRICES: PriceRow[] = [
  { size: '150 × 100', price: 700000 },
  { size: '180 × 110', price: 900000 },
  { size: '180 × 120', price: 1000000 },
  { size: '200 × 120', price: 1100000 },
  { size: '180 × 150', price: 1200000 },
  { size: '200 × 150', price: 1300000 },
  { size: '240 × 120', price: 1300000 },
  { size: '240 × 150', price: 1500000 },
  { size: '300 × 120', price: 1500000 },
  { size: '240 × 180', price: 1700000 },
  { size: '300 × 150', price: 1800000 },
  { size: '300 × 180', price: 2000000 },
  { size: '100 × 150', price: 700000 },
  { size: '110 × 180', price: 900000 },
  { size: '120 × 180', price: 1000000 },
  { size: '150 × 150', price: 1000000 },
  { size: '180 × 180', price: 1400000 },
];

export const EIGHT_SETS: SetItem[] = [
  { name: 'Gift Duo', pieces: '30×40 + 40×60', price: 100000, separately: 105000 },
  { name: "Couple's Pair", pieces: '2 × 80×80', price: 340000, separately: 360000 },
  { name: 'Anchor Trio', pieces: '80×120 + 2 × 40×60', price: 320000, separately: 350000 },
  { name: 'L-Cluster 4', pieces: '80×60 + 2 × 40×40 + 30×40', price: 240000, separately: 260000 },
  { name: 'Statement Diptych', pieces: '2 × 100×120', price: 490000, separately: 520000 },
  { name: 'Café & Lounge Trio', pieces: '100×120 + 2 × 60×80', price: 420000, separately: 460000 },
  { name: 'Room Makeover 5', pieces: '80×120 + 2 × 60×80 + 2 × 80×80', price: 700000, separately: 780000 },
  { name: 'Show-House 6-Pack', pieces: '6 × 60×80 (3 × 2 grid)', price: 540000, separately: 600000 },
];

export const QUOTING_EXAMPLES: QuotingExample[] = [
  {
    request: '40 × 80 (not on the list)',
    quote: '80,000',
    how: 'Between the 40×60 (65,000) and 50×70 (82,000) by area. Delivery extra.',
  },
  {
    request: '3 pieces, each 50 × 70',
    quote: '230,000',
    how: '3 × 82,000 = 246,000, minus about 8% for a set. Delivery extra.',
  },
  {
    request: '150 × 80 with a black wooden frame',
    quote: '650,000',
    how: 'Natural frame 600,000 plus the black finish; delivered and installed in Kampala.',
  },
  {
    request: '180 × 110',
    quote: '900,000',
    how: 'From the large list. Delivered and installed in Kampala.',
  },
];

export const MARGIN_CHECK: MarginRow[] = [
  { size: '30 × 40', price: 40000, estCost20k: 31000, margin20k: '22%', margin5k: '60%' },
  { size: '40 × 60', price: 65000, estCost20k: 40000, margin20k: '39%', margin5k: '62%' },
  { size: '60 × 80', price: 100000, estCost20k: 55000, margin20k: '45%', margin5k: '60%' },
  { size: '80 × 120', price: 220000, estCost20k: 84000, margin20k: '62%', margin5k: '68%' },
  { size: '100 × 120', price: 260000, estCost20k: 98000, margin20k: '62%', margin5k: '68%' },
  { size: '150 × 100 (with delivery)', price: 700000, estCost20k: 295000, margin20k: '58%', margin5k: '60%' },
  { size: '180 × 110 (with delivery)', price: 900000, estCost20k: 328000, margin20k: '64%', margin5k: '65%' },
  { size: '300 × 180 (with delivery)', price: 2000000, estCost20k: 590000, margin20k: '70%', margin5k: '71%' },
];

export interface FullRuleItem {
  number: number;
  group:
    | 'Pricing'
    | 'Payments & deliveries'
    | 'Production & quality'
    | 'Content & communication'
    | 'Legal & compliance'
    | 'Cash & team';
  rule: string;
  why: string;
}

export const ALL_RULES_27: FullRuleItem[] = [
  { number: 1, group: 'Pricing', rule: 'The published price list is final. Only the founder changes a price.', why: 'Consistency is what makes it a brand.' },
  { number: 2, group: 'Pricing', rule: 'Unlisted sizes use the unlisted-size card or the quote cheat sheet. Never guess.', why: 'Protects margin.' },
  { number: 3, group: 'Pricing', rule: 'Allowed discounts: a free hanging kit on a first order; UGX 10,000 referral credit each side; set prices; business volume tiers.', why: 'No percentage-off posts.' },
  { number: 4, group: 'Pricing', rule: 'Never sell below 40% gross margin. Check the cost sheet.', why: 'Pays the team and the brand.' },
  { number: 5, group: 'Pricing', rule: 'Quotes sent before 1 January stay valid until 15 January.', why: 'Fair to early customers.' },
  { number: 6, group: 'Payments & deliveries', rule: 'Pure pay on delivery for standard pieces after a voice call and a location pin.', why: 'Your brand promise.' },
  { number: 7, group: 'Payments & deliveries', rule: 'A 40% commitment fee on large sizes (700,000+), custom portraits and sets of UGX 400,000 and above.', why: 'Covers materials if the client disappears.' },
  { number: 8, group: 'Payments & deliveries', rule: 'Businesses: purchase order and a 50–70% deposit above UGX 800,000. No open credit.', why: 'Protects cash.' },
  { number: 9, group: 'Payments & deliveries', rule: 'Standard sizes: delivery is charged separately (from UGX 10,000). Large sizes and Room Makeover 5: free delivery and installation in Kampala. Outside Kampala: quoted.', why: 'Matches the price lists.' },
  { number: 10, group: 'Payments & deliveries', rule: 'Call 30 minutes before arriving. Wait 10 minutes. The second failed delivery needs a commitment fee.', why: 'Cuts failed trips.' },
  { number: 11, group: 'Production & quality', rule: 'No custom piece is printed without an approved mockup saved as a screenshot.', why: 'Avoids remakes.' },
  { number: 12, group: 'Production & quality', rule: 'Every piece passes the quality checklist and gets a photo before it leaves.', why: 'Proof if anything is disputed.' },
  { number: 13, group: 'Production & quality', rule: 'Promise dates with a one-day buffer. If the queue passes five days, stop taking new custom orders until it clears.', why: 'Protects the promise.' },
  { number: 14, group: 'Production & quality', rule: 'Large frames need a brace. 150–180 cm heights need the right roll; 240–300 cm go as panels if the roll is too narrow.', why: 'Prevents warping and bad prints.' },
  { number: 15, group: 'Content & communication', rule: 'Reply to every message within 15 minutes between 8am and 9pm. Use the scripts.', why: 'Speed wins orders.' },
  { number: 16, group: 'Content & communication', rule: 'One call to action per post. Subtitles on. The size in cm in the caption.', why: 'Consistency.' },
  { number: 17, group: 'Content & communication', rule: "Film people only with permission. Never post a customer's address or phone number.", why: 'Trust and privacy.' },
  { number: 18, group: 'Content & communication', rule: 'Say only what is true about materials and ink. No fake reviews, ever.', why: 'Honesty is the brand.' },
  { number: 19, group: 'Content & communication', rule: 'Never argue in public. Move complaints to a private chat and fix them.', why: 'Protects the brand.' },
  { number: 20, group: 'Legal & compliance', rule: "Prize draws decided by chance may need a licence under Uganda's Lotteries and Gaming Act. Keep entry free, use a skill-based contest judged by a panel, publish rules, and email the gaming regulator first (verify).", why: 'Avoids an offence.' },
  { number: 21, group: 'Legal & compliance', rule: 'Original art only. No film-studio characters or logos, club badges, tournament marks (including AFCON), brand logos or celebrity likenesses.', why: 'Avoids copyright and trademark claims.' },
  { number: 22, group: 'Legal & compliance', rule: 'Get consent for phone numbers and photos, and say how you will use them (Data Protection and Privacy Act, 2019; verify).', why: 'Compliance and trust.' },
  { number: 23, group: 'Legal & compliance', rule: 'Keep clean sales and cost records. Ask an accountant about tax and e-invoicing.', why: 'Needed for growth and grants.' },
  { number: 24, group: 'Cash & team', rule: 'Reconcile orders against cash and mobile money every evening. Keep business and personal money apart.', why: 'Stops leaks.' },
  { number: 25, group: 'Cash & team', rule: 'Daily check-in at 8:30am (10 minutes). Friday scoreboard review (30 minutes).', why: 'Rhythm.' },
  { number: 26, group: 'Cash & team', rule: 'Each number has one owner. If two numbers are red, add no new work until one is fixed.', why: 'Focus.' },
  { number: 27, group: 'Cash & team', rule: 'Everyone has one rest day. Put ownership and pay rules in writing this month.', why: 'Prevents burnout and disputes.' },
];

export interface VerifyFlag {
  id: string;
  label: string;
  query: string;
}

export const VERIFY_FLAGS: VerifyFlag[] = [
  { id: 'hol-jan1', label: '1 Jan Holiday', query: 'Uganda public holidays January 2027 official calendar' },
  { id: 'mak-grad', label: 'Makerere Grad Dates', query: 'Makerere University 77th graduation dates January 2027' },
  { id: 'tef-2027', label: 'TEF 2027 Window', query: 'Tony Elumelu Foundation 2027 applications open dates' },
  { id: 'hol-jan26', label: '26 Jan Holiday', query: 'Uganda Liberation Day January 26 2027 public holiday' },
  { id: 'jumia-ug', label: 'Jumia UG Fees', query: 'Jumia Uganda seller center commission Home Living fees' },
  { id: 'gaming-ug', label: 'Lotteries & Gaming', query: 'Uganda Lotteries and Gaming Act promotional contest rules' },
  { id: 'dppa-ug', label: 'Data Protection Act', query: 'Uganda Data Protection and Privacy Act 2019 consent marketing' },
];

export const FEB_GATE_MANUAL_CHECKS = [
  { id: 'delivery-90', label: 'Delivery success 90% or more' },
  { id: 'margin-45', label: 'Gross margin 45% or more' },
  { id: 'fridays-4', label: 'Scoreboard reviewed on all four Fridays' },
  { id: 'cash-week', label: 'At least one week of costs in cash' },
] as const;

export interface PlaybookTask {
  kind: 'prep' | 'day';
  id: string;
  noteKey: string;
  dateLabel: string;
  title: string;
  post?: string;
  why?: string;
  lane: TeamLane;
  phase?: CampaignId;
  week?: string;
}

export interface SearchGuideQuery {
  title: string;
  q: string;
}

export function buildTaskSearchQueries(task: PlaybookTask): SearchGuideQuery[] {
  const base = `${task.dateLabel} ${task.title} ${task.post ?? ''} ${task.why ?? ''}`.toLowerCase();
  const queries: SearchGuideQuery[] = [];

  if (base.includes('tef')) {
    queries.push({
      title: 'Verify TEF 2027 Application',
      q: 'Tony Elumelu Foundation 2027 applications open requirements',
    });
  }
  if (base.includes('jumia')) {
    queries.push({
      title: 'Verify Jumia Uganda Commission',
      q: 'Jumia Uganda seller center commission Home Living fees',
    });
  }
  if (base.includes('graduation') || base.includes('makerere')) {
    queries.push({
      title: 'Verify Makerere 77th Grad Dates',
      q: 'Makerere University 77th graduation schedule January 2027',
    });
  }
  if (base.includes('holiday') || base.includes('26 jan') || base.includes('1 jan')) {
    queries.push({
      title: 'Verify Uganda Public Holidays',
      q: 'Uganda gazetted public holidays January 2027 official calendar',
    });
  }
  if (base.includes('contest') || base.includes('giveaway') || base.includes('gaming')) {
    queries.push({
      title: 'Uganda Lotteries & Gaming Act',
      q: 'Uganda Lotteries and Gaming Act 2016 promotional contest rules',
    });
  }
  if (base.includes('whatsapp') || base.includes('broadcast') || base.includes('consent') || base.includes('contacts')) {
    queries.push({
      title: 'Uganda Data Protection Consent',
      q: 'Uganda Data Protection and Privacy Act 2019 WhatsApp marketing consent',
    });
  }
  if (base.includes('google business')) {
    queries.push({
      title: 'Google Business Profile Setup',
      q: 'Google Business Profile setup Kampala Uganda small business',
    });
  }
  if (base.includes('film') || base.includes('video') || base.includes('asmr') || base.includes('reel')) {
    queries.push({
      title: 'Short-Form Video Execution',
      q: 'wall art canvas print TikTok Reels before after transformation guide',
    });
  }

  queries.push({
    title: 'Execution Playbook',
    q: `how to run ${task.post || task.title} small business marketing guide`,
  });
  queries.push({
    title: 'Kampala / UG Context',
    q: `${task.title} Kampala Uganda WhatsApp commerce best practices`,
  });

  // Deduplicate by q and limit to 5 focused queries
  const seen = new Set<string>();
  return queries.filter((item) => {
    if (seen.has(item.q)) return false;
    seen.add(item.q);
    return true;
  }).slice(0, 5);
}

export function getRelevantRules(task: PlaybookTask): FullRuleItem[] {
  const base = `${task.title} ${task.post ?? ''} ${task.why ?? ''}`.toLowerCase();
  const nums = new Set<number>();

  if (base.includes('price') || base.includes('quote') || base.includes('cost') || base.includes('nails') || base.includes('size')) {
    [1, 2, 4, 5].forEach((n) => nums.add(n));
  }
  if (base.includes('deposit') || base.includes('40%') || base.includes('set') || base.includes('large') || base.includes('b2b') || base.includes('proposal')) {
    [7, 8, 9].forEach((n) => nums.add(n));
  }
  if (base.includes('deliver') || base.includes('install') || base.includes('frame') || base.includes('roll') || base.includes('printer')) {
    [6, 10, 11, 12, 13, 14].forEach((n) => nums.add(n));
  }
  if (base.includes('film') || base.includes('post') || base.includes('drop') || base.includes('creator') || base.includes('video') || base.includes('review')) {
    [15, 16, 17, 18, 21, 22].forEach((n) => nums.add(n));
  }
  if (base.includes('tef') || base.includes('reconcil') || base.includes('cash') || base.includes('sheet')) {
    [23, 24, 25].forEach((n) => nums.add(n));
  }
  if (base.includes('rest') || base.includes('lane') || base.includes('review')) {
    [25, 26, 27].forEach((n) => nums.add(n));
  }
  if (base.includes('contest') || base.includes('giveaway')) {
    nums.add(20);
  }

  // Always include core baseline rules so drawer is always grounded
  if (nums.size === 0) {
    [1, 11, 15, 17, 24].forEach((n) => nums.add(n));
  } else if (nums.size < 3) {
    [1, 15, 24].forEach((n) => nums.add(n));
  }

  return ALL_RULES_27.filter((r) => nums.has(r.number)).slice(0, 6);
}

export function getLinkedScriptId(task: PlaybookTask): string | null {
  const base = `${task.title} ${task.post ?? ''}`.toLowerCase();
  if (base.includes('broadcast') || base.includes('price reveal') || base.includes('2027 prices')) return 'broadcast';
  if (base.includes('graduation')) return 'graduation';
  if (base.includes('valentine') || base.includes('couple')) return 'valentine';
  if (base.includes('b2b') || base.includes('proposal') || base.includes('foliar corner') || base.includes('café')) return 'business-intro';
  if (base.includes('deposit') || base.includes('40%')) return 'deposit';
  if (base.includes('review') || base.includes('proof day')) return 'review';
  if (base.includes('quote') || base.includes('size')) return 'quote';
  if (base.includes('cheaper') || base.includes('old quote')) return 'cheaper';
  if (base.includes('mockup') || base.includes('chat')) return 'first-reply';
  return null;
}

