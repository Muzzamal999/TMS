// Original NSCT Part B practice scenarios (prompt writing, 30 minutes, 300-600 words).
// Each asks the student to write ONE prompt for an AI assistant; the prompt itself is marked.

export const PROMPT_RUBRIC = [
  { key: 'c1', weight: 20, name: 'Knowledge application & abstraction', hint: 'Uses relevant computing concepts and abstracts the real problem into a clear computational task.' },
  { key: 'c2', weight: 25, name: 'Problem identification & formulation', hint: 'States the goal, users, inputs, outputs, constraints and success criteria precisely.' },
  { key: 'c3', weight: 25, name: 'Design & evaluation', hint: 'Asks for a sensible design or plan and says how alternatives and results should be evaluated.' },
  { key: 'c4', weight: 20, name: 'Tools, techniques & limitations', hint: 'Names suitable tools, data and techniques, and asks the AI to state risks, assumptions and limitations.' },
  { key: 'c5', weight: 10, name: 'Prompt craft & verifiability', hint: 'Well structured (role, context, task, steps, output format) and asks for output that can be checked.' },
] as const;

export const PROMPT_LEVELS = ['0 · Missing', '1 · Weak', '2 · Adequate', '3 · Good', '4 · Excellent'];

export function band(marks: number | null | undefined): string {
  if (marks == null) return '–';
  if (marks >= 80) return 'Distinguished';
  if (marks >= 65) return 'Proficient';
  if (marks >= 50) return 'Competent';
  return 'Not yet competent';
}

export function marksFrom(levels: Record<string, number> | null | undefined): number | null {
  if (!levels) return null;
  let t = 0;
  for (const c of PROMPT_RUBRIC) {
    const l = levels[c.key];
    if (l == null) return null;
    t += (c.weight * l) / 4;
  }
  return Math.round(t * 100) / 100;
}

const INSTRUCTIONS =
  'Write ONE prompt (300 to 600 words) that you would give to an AI assistant to help solve this problem. ' +
  'Your prompt is marked, not the AI\'s answer. A strong prompt gives the assistant a role and context, states the exact problem, ' +
  'inputs, constraints and users, asks for a design with alternatives and an evaluation plan, names suitable tools and data, ' +
  'asks the assistant to state assumptions and limitations, and fixes a clear, checkable output format.';

export const PROMPT_TASKS = [
  {
    title: 'Hospital OPD queue in a district headquarters hospital',
    scenario:
      'A district headquarters hospital in southern Punjab sees about 2,500 outpatients a day. Patients arrive from 6 am, collect a paper token, and often wait four to six hours; many leave without seeing a doctor. ' +
      'The hospital has 14 OPD rooms across 6 specialities, a basic computer at the registration desk, unreliable internet, and most patients have only a basic mobile phone (SMS, no smartphone). ' +
      'The medical superintendent wants a low-cost system that reduces waiting time, prioritises urgent cases fairly, and gives management daily statistics, without excluding patients who cannot read.\n\n' + INSTRUCTIONS,
  },
  {
    title: 'University admission merit list',
    scenario:
      'A public university receives 40,000 online applications for 3,200 undergraduate seats across 45 programmes. The merit formula combines matric, intermediate and entry-test marks with different weights per programme, ' +
      'plus quotas (e.g. sports, disabled, overseas, specific districts). Last year a spreadsheet error put 300 students on the wrong list and caused court cases. ' +
      'The admissions office wants a system that computes merit lists correctly, handles ties and quota rules, publishes lists in rounds as seats are vacated, and can prove its results are correct to an auditor.\n\n' + INSTRUCTIONS,
  },
  {
    title: 'Crop disease reporting for small farmers',
    scenario:
      'The agriculture extension department of a province wants to detect outbreaks of cotton and wheat diseases early. There are about 600 field assistants and hundreds of thousands of small farmers; many farmers speak only Punjabi, Saraiki or Sindhi, ' +
      'and coverage is mostly 2G/3G. Farmers could send photos or voice notes through a common messaging app. The department wants to identify likely diseases, map hotspots by tehsil each week, ' +
      'send advice back to farmers in their language, and avoid wrong advice that could make farmers spray the wrong pesticide.\n\n' + INSTRUCTIONS,
  },
  {
    title: 'Load-shedding schedule communication',
    scenario:
      'An electricity distribution company serves 3 million customers on 1,200 feeders. Load-shedding hours change daily depending on losses, demand and generation, and customers complain that published schedules are wrong. ' +
      'Feeder data comes from SCADA for some grid stations and manual phone reports for others. The company wants customers to know their next outage time for their own feeder (found from their bill reference number), ' +
      'by SMS, website and a helpline, and wants to measure how accurate the published schedule was each day.\n\n' + INSTRUCTIONS,
  },
  {
    title: 'Bank fraud alerts for mobile wallet users',
    scenario:
      'A mid-sized bank runs a mobile wallet with 5 million users, many first-time digital users in small towns. Fraudsters call users pretending to be bank staff and trick them into sharing OTPs, then move money through chains of wallets within minutes. ' +
      'The bank has transaction logs, device IDs, login locations and call-centre complaints. It wants to detect and stop suspicious transfers in near real time, warn users in Urdu without annoying honest customers, ' +
      'and meet the State Bank\'s requirements for explaining why a transaction was blocked.\n\n' + INSTRUCTIONS,
  },
  {
    title: 'Monsoon urban flooding response for a city',
    scenario:
      'A large city\'s municipal corporation struggles with urban flooding during monsoon: underpasses fill within an hour, drains are blocked, and rescue teams do not know which roads are passable. ' +
      'It has 40 rain gauges, CCTV at major junctions, citizen complaints through a helpline and social media, and a fleet of 120 de-watering pumps. ' +
      'The corporation wants a system that predicts which areas will flood in the next few hours, decides where to send pumps and staff, and tells citizens which routes to avoid, while working when mobile networks are congested.\n\n' + INSTRUCTIONS,
  },
];
