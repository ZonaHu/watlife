// Written for this project. Not taken from any real employer, course or interview.
// `listenFor` goes to Mr. Goose as a private note, never to the caller.

const Q = (ask, listenFor) => ({ ask, listenFor });

export const OPENERS = [
  Q('Tell me who you are and why you want this job. You have thirty seconds. I have a pond to get back to.',
    'a short answer aimed at the job, not a life story'),
  Q('Your résumé is one of four hundred in this pile. I am sitting on the pile. Why should I stand up?',
    'one concrete thing they built or did, linked to this job'),
];

export const BEHAVIOURAL = [
  Q('Tell me about a time you disagreed with a teammate. What did you do about it?',
    'the situation, what they personally did, how it ended, and no trashing of the teammate'),
  Q('Tell me about a project that did not work. I collect these.',
    'what went wrong, their own share of it, and what they changed afterwards'),
  Q('Three deadlines land in the same week. Walk me through your Monday.',
    'how they rank the work, and that they warn people early'),
  Q('Tell me about a time you had to learn something quickly. How did you know you had learned it?',
    'a real example with a way of checking, not just effort'),
  Q('What is a real weakness of yours? If you say perfectionism, I will honk.',
    'something true, and what they are doing about it'),
];

export const BY_ROLE = {
  software: [
    Q('Users say your app is slow, but it is fast on your machine. What do you do first?',
      'measuring and reproducing before changing anything'),
    Q('You are about to merge, and a teammate has rewritten the same file. What happens next?',
      'reading both changes and talking to the teammate, not forcing theirs through'),
    Q('You find a bug in production at five on a Friday. Take me through the next hour.',
      'limiting the damage, telling someone, finding the cause, and a test so it stays fixed'),
  ],
  data: [
    Q('A tenth of the values in your data set are missing. What do you do before you touch the model?',
      'asking why the values are missing before dropping or filling them'),
    Q('Your model is excellent on old data and terrible on new data. Explain that to me as if I were a goose.',
      'overfitting or a change in the data, in plain words, plus how they would check'),
    Q('My chart says bread sales cause ponds. What would you ask me?',
      'correlation, a third cause, how the data was collected'),
  ],
  product: [
    Q('Two customers want opposite things and you can build one. How do you choose?',
      'evidence about the need behind each request, and what they would tell the loser'),
    Q('Pick something you use every day and tell me the one thing you would remove from it.',
      'a specific product, who is hurt or helped by the change, how they would know it worked'),
    Q('Engineering says it takes six weeks. You promised three. What do you say, and to whom?',
      'cutting scope, telling people early, not blaming engineering'),
  ],
  hardware: [
    Q('A board arrives and it is completely dead. What do you check, in order?',
      'power and ground first, then narrowing it down step by step'),
    Q('Your test result is nowhere near the calculation. Which one do you believe, and why?',
      'checking the measurement and the assumptions before trusting either'),
    Q('A part keeps cracking in the same place. How do you find out why?',
      'looking at the load, the material and the geometry, and one test that separates them'),
  ],
  finance: [
    Q('Two reports should match and they differ by nine dollars. Do you care, and what do you do?',
      'tracing it to a source document and telling whoever owns it'),
    Q('Explain to a manager who hates numbers why a profitable company can run out of cash.',
      'timing of cash compared with profit, in plain words'),
    Q('Somebody senior asks you to move a cost into next month. What do you say?',
      'asking why, saying no to misreporting, and who they would go to'),
  ],
};

export const ROLES = {
  software: 'software',
  data: 'data',
  product: 'product',
  hardware: 'hardware',
  finance: 'finance',
  other: 'the job they named',
};

export const KEYPAD = { 1: 'software', 2: 'data', 3: 'product', 4: 'hardware', 5: 'finance' };

const pick = (list, rnd) => list[Math.floor(rnd() * list.length)];

/** The questions for one call: an opener, then job and behavioural questions in turn. */
export function questionSet(role, count, rnd = Math.random) {
  const job = [...(BY_ROLE[role] ?? [])];
  const behavioural = [...BEHAVIOURAL];
  const draw = (list) => list.splice(Math.floor(rnd() * list.length), 1)[0];
  const set = [pick(OPENERS, rnd)];
  while (set.length < count) {
    const wantsJob = set.length % 2 === 1;
    if (wantsJob) {
      set.push(job.length ? draw(job) : Q('',
        'a specific, practical answer that shows they know what this job involves day to day'));
    } else {
      set.push(draw(behavioural));
    }
  }
  return set.slice(0, count);
}
