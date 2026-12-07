// All copy and figures in one place. Every figure names its source (see SOURCES).

// Demo cut: open the page with ?demo for a shorter problem section (2 slides: 850 and 53%).
export const DEMO = typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('demo');
const DEMO_CUT = ['The bottleneck', 'The shortage', 'Supply vs demand'];
export const SOURCES = [
  { id: 1, cite: 'ACGME 2026', text: 'ACGME. Program Requirements for Graduate Medical Education in General Surgery, effective July 2026.', url: 'https://www.acgme.org/globalassets/pfassets/programrequirements/2026-prs/440_generalsurgery_2026.pdf' },
  { id: 2, cite: 'Moore & Bennett 1995', text: 'Moore MJ, Bennett CL. The learning curve for laparoscopic cholecystectomy. Am J Surg. 1995;170:55–59.', url: 'https://doi.org/10.1016/s0002-9610(99)80252-9' },
  { id: 3, cite: 'Mattar et al. 2013', text: 'Mattar SG, et al. General surgery residency inadequately prepares trainees for fellowship. Ann Surg. 2013;258:440–449.', url: 'https://doi.org/10.1097/SLA.0b013e3182a191ca' },
  { id: 4, cite: 'NRMP 2026', text: 'NRMP. Results and Data: 2026 Main Residency Match, Table 4.', url: 'https://www.nrmp.org/wp-content/uploads/2026/05/Main_Match_Results_and_Data-2026.pdf' },
  { id: 5, cite: 'GAO 2025', text: 'GAO. Graduate Medical Education (GAO-26-107686), December 2025.', url: 'https://files.gao.gov/reports/GAO-26-107686/index.html' },
  { id: 6, cite: 'AAMC 2024', text: 'AAMC. The Complexities of Physician Supply and Demand: Projections From 2021 to 2036, March 2024.', url: 'https://www.aamc.org/media/75236/download' },
  { id: 7, cite: 'ACGME 2025', text: 'ACGME. Data Resource Book, Academic Year 2024–2025.', url: 'https://www.acgme.org/globalassets/pfassets/publicationsbooks/2024-2025_acgme_databook_document.pdf' },
  { id: 8, cite: 'Fortune Business Insights 2026', text: 'Fortune Business Insights. Surgical Simulation Market, updated November 2026 (market-research estimate).', url: 'https://www.fortunebusinessinsights.com/surgical-simulation-market-117907' },
  { id: 9, cite: 'Hardiman 2026 (AMA)', text: 'Hardiman A. Medical liability claim frequency among U.S. physicians. AMA Policy Research Perspectives, April 2026.', url: 'https://www.ama-assn.org/system/files/prp-medical-liability-claim-frequency-2026.pdf' },
  { id: 10, cite: 'Regenbogen et al. 2007', text: 'Regenbogen SE, et al. Patterns of technical error among surgical malpractice claims. Ann Surg. 2007;246:705–711.', url: 'https://doi.org/10.1097/SLA.0b013e31815865f8' },
  { id: 12, cite: 'AAMC 2016', text: 'IHS Inc. for the AAMC. The Complexities of Physician Supply and Demand, 2016 Update: Projections from 2014 to 2025. April 2016. Chart redrawn from its projected total supply and demand figure; values approximate.', url: 'https://www.aamc.org/data-reports/workforce/report/physician-workforce-projections' },
  { id: 11, cite: 'Gartland et al. 2019', text: 'Gartland RM, et al. What have we learned from malpractice claims involving the surgical management of benign biliary disease? Ann Surg. 2019.', url: 'https://doi.org/10.1097/SLA.0000000000003155' },
];
export const cite = (id) => SOURCES.find((s) => s.id === id);

export const HERO = {
  top: 'Predictive surgical risk and adaptive education of more doctors, better doctors.',
  // Shown first, same size as `line`; flips to `line` after a slight scroll. `line` stays the h1.
  intro: [['Predict', 1], [' how you will ', 0], ['perform', 1], [' in surgery.', 0]],
  line: [['Dextra turns ', 0], ['2D medical scans', 1], [' into ', 0], ['operations you can rehearse in VR', 1], [', so that we can ', 0], ['predict where a surgeon will struggle', 1], [' and help them improve years before they cut.', 0]],
};

const PROBLEM_ALL = [
  {
    label: 'The problem',
    big: '850',
    head: [['Surgery is still ', 0], ['learned on patients.', 1]],
    body: [['A general surgery resident must log ', 0], ['850 operations', 1], [' to graduate, inside an ', 0], ['80-hour week', 1], ['.', 0]],
    note: [['In gallbladder removal, ', 0], ['90% of bile duct injuries', 1], [' came in a surgeon’s first 30 cases.', 0]],
    refs: [1, 2],
  },
  {
    label: 'The bottleneck',
    big: '1 in 5',
    head: [['Training seats ', 0], ['run out.', 1]],
    body: [['In the 2026 Match, ', 0], ['9,696 of 48,050', 1], [' applicants did not match to a first-year residency position.', 0]],
    note: [['Medicare pays for residents at each hospital up to its ', 0], ['1996 count', 1], [', a cap set in 1997.', 0]],
    refs: [4, 5],
    cohort: { total: 200, seats: 160 }, // 20% of figures fall away, as in the Match figure above
  },
  {
    label: 'The shortage',
    big: '86,000',
    head: [['And the shortage ', 0], ['keeps growing.', 1]],
    body: [['The US could be short of up to ', 0], ['86,000 physicians', 1], [' by 2036, including up to ', 0], ['19,900 surgeons', 1], ['.', 0]],
    stats: [
      { n: '$2.17B', t: 'surgical simulation market projected by 2034, from $0.63B in 2026', ref: 8, lead: true },
      { n: '167,083', t: 'residents and fellows in US training programs', ref: 7 },
    ],
    refs: [6, 7, 8],
  },
  {
    label: 'Supply vs demand',
    chart: 'supplyDemand',
    head: [['Demand ', 0], ['outruns supply.', 1]],
    // Beside the 2025 gap: what is being spent on training to close it (not a dollar value of the gap)
    callout: { k: 'Market to close the gap', n: '$2.17B', t: 'surgical simulation, projected for 2034, up from $0.63B in 2026' },
    refs: [12, 8],
  },
  {
    label: 'The liability',
    big: '53%',
    head: [['Mistakes ', 0], ['end up in court.', 1]],
    body: [['53.1% of general surgeons', 1], [' have been sued for malpractice at least once.', 0]],
    note: [['Technical errors were behind ', 0], ['52%', 1], [' of surgical claims where an error harmed the patient. In gallbladder claims, ', 0], ['bile duct injury', 1], [' came up in 397 of 745.', 0]],
    refs: [9, 10, 11],
  },
];
export const PROBLEM = DEMO ? PROBLEM_ALL.filter((s) => !DEMO_CUT.includes(s.label)) : PROBLEM_ALL;
// The 3D cohort is always built from the bottleneck slide, even when the demo hides that slide.
export const COHORT = PROBLEM_ALL.find((s) => s.cohort).cohort;

export const WHATIF = { lead: 'What if…', line: [['we could train ', 0], ['more', 1], [' doctors, ', 0], ['better', 1], [' doctors?', 0]] };

export const DEX = {
  kicker: 'Introducing',
  name: 'Dex',
  line: [['Dex tracks ', 0], ['instrument kinematics', 1], [' frame by frame, flagging inefficient trajectories and poorly calibrated force application in real time.', 0]],
  // Under the name from the 'Scrub in' line on, in place of the line above.
  lineLater: { from: 'Scrub in', parts: [['Dex is trained on ', 0], ['30M+ frames of operative video', 1], [', then fine-tuned to deliver ', 0], ['adaptive feedback', 1], [' to your operative simulations so you can fine-tune your skills before the real op.', 0]] },
  // Slide 1: Dex says hello, large in the middle; on the way to the corner the hello gives way to the case.
  // The scan is real; the story is illustrative.
  hello: 'Hi, I’m Dex!',
  vignette: 'Meet Ana Rivera, 52, with two days of right upper quadrant pain, fever and a positive Murphy’s sign. We suspect acute cholecystitis, so she had a CT. Let’s enter the surgical theater.',
  vignetteNote: 'Illustrative case, real de-identified CT.',
  // Then three short lines in Dex's voice while the scan becomes 3D.
  features: [
    { t: 'CT to 3D', d: 'A de-identified CT scan becomes that patient’s anatomy, ducts and vessels in place, ready to operate on.' },
    { t: 'Scrub in', d: 'You operate in VR, step by step, in a headset or at a laptop.' },
    { t: 'Adaptive', d: 'I watch quietly and step in only when you need me, like before you clip the wrong duct.' },
  ],
};

export const INSIM = {
  head: [['Dex works ', 0], ['beside you.', 1]],
  sub: 'Hold a button and ask. Dex also watches for when you deviate from your predefined surgical plan or get near critical structures.',
  captions: [
    { kind: 'caption', text: 'Lift the fundus up and toward the right shoulder.' },
    { kind: 'caption', text: 'Good exposure. Now clear the triangle.' },
    { kind: 'caution', text: 'That is the common bile duct. Stay lateral.' },
    { kind: 'caption', text: 'Two structures enter the gallbladder. Clip when you are ready.' },
  ],
};

export const CLOSING = {
  head: [['Train more surgeons, ', 0], ['better surgeons.', 1]],
  // Specialties as in the instructor app's specialty list (website/app/instructor.html).
  specialties: ['General surgery', 'Hepatobiliary', 'Colorectal', 'Urology', 'Gynecology'],
  operations: '50+ operations, custom curricula',
  pitch: 'Try Dex, an attending that teaches you before you make the first cut.',
  cta: { label: 'Email us', href: 'mailto:contactwilliamshiu@gmail.com?subject=Trying%20Dex' },
  team: [
    { name: 'Chang Lu', href: 'https://www.linkedin.com/in/changxianlu/', bio: 'Brown BS/MD, Co-Founder Insurf (YC S26, exited)' },
    { name: 'William Shiu', href: 'https://www.linkedin.com/in/williamshiu1/', bio: 'Yale Math, Team USA IYPT' },
    { name: 'Yohan Kim', href: 'https://www.linkedin.com/in/yohan-kim-harvard/', bio: 'Harvard Biology, Premed' },
    { name: 'Kate D’Orazio', href: 'https://www.linkedin.com/in/kddorazio/', bio: 'Harvard' },
  ],
  // Typeset wordmarks in one color, not the schools' official logo files.
  schools: [{ name: 'Harvard', mark: 'HARVARD' }, { name: 'Yale', mark: 'Yale' }, { name: 'Brown PLME', mark: 'Brown', sub: 'PLME' }],
};

