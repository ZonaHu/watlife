// Co-op pay. The averages are the ones the University of Waterloo publishes for 2025 work terms, by work term:
// Canadian jobs in CAD, U.S. jobs as [average, highest] in USD. The employers are fictional.
const CANADA={
  math:[22.76,25.22,28.36,30.33,32.72,34.15],
  eng:[21.67,23.55,25.67,27.46,29.60,31.53],
  arts:[21.40,22.83,24.43,25.21,23.70],
  science:[20.34,21.61,21.64,22.56,23.33],
};
const US={
  math:[[27.67,57.21],[33.31,70],[45.38,73.56],[47.03,77],[48.43,67.5],[52.36,80]],
  eng:[[25.74,55],[31.43,65],[37.21,75],[39.09,69.24],[41.87,66],[44.09,75]],
};
const FACULTY={cs:'math',math:'math',se:'eng',ece:'eng',me:'eng',afm:'arts',psych:'arts',bio:'science'};
const BAY=['Palo Alto','San Francisco'];
/** Canadian dollars for one U.S. dollar in the simulated wallet. */
export const USD=1.4;
/** Hourly pay for a job after `terms` finished work terms. The same employer always pays the same. */
export function payOf(job,program,terms){
  if(job.research)return {hourly:19,currency:'CAD'};
  const at=list=>list[Math.min(Math.max(terms,0),list.length-1)];
  let h=7;
  for(const ch of job.employer)h=(h*31+ch.charCodeAt(0))%9973;
  const step=h%9,half=v=>Math.round(v*2)/2,faculty=FACULTY[program]||'math';
  if(BAY.includes(job.city)){
    // Bay Area pay sits between the U.S. average and the highest reported.
    const [average,top]=at(US[faculty]||US.eng);
    return {hourly:half(average+(top-average)*(.4+.04*step)),currency:'USD'};
  }
  return {hourly:half(at(CANADA[faculty])*(.92+.03*step)),currency:'CAD'};
}
