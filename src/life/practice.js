import {pulse} from '../pulse.js'
import {msg} from '../locale.js';
import './practice.css';

// Same public destination as the interview results. No player-specific parameters.
export const LAB_URL = 'https://sola-spin.com/career-lab?from=campus-sandbox';

const prompts = [
  {
    title: msg("小组项目里，你具体负责什么？"),
    choices: [
      [msg("我们做了一个校园地图。"), msg("项目背景清楚了。你亲手做的部分是什么？")],
      [msg("我负责把课表里的教室标到地图上。"), msg("分工很具体。再说说你怎么知道它有用。")],
      [msg("我和组员一起做完了演示。"), msg("可以举一个你在演示前发现并解决的问题。")],
    ],
    example: msg("我做了从课表到教室的路线。找了三位新生试走，有两位走错门，我就把入口也标了出来。"),
  },
  {
    title: msg("讲一次你根据反馈改进作品的经历。"),
    choices: [
      [msg("我们收到了很多有用的建议。"), msg("挑一条建议，说说你为此做了什么。")],
      [msg("同学说地图难找，我把它放进课表。"), msg("说清了反馈和改动。对方再用时有什么不同？")],
      [msg("我又花了一个周末打磨项目。"), msg("投入的时间是背景。试着把前后的差别讲出来。")],
    ],
    example: msg("同学找不到路线入口。我在每节课旁加了地图按钮。第二次试用时，他们自己就找到了路线。"),
  },
];

export function practiceHTML(index, picked = -1) {
  const q = prompts[index];
  if (picked < 0) return `<div class="case-label">${msg("CO-OP　/　模拟面试")}</div><h2>${q.title}</h2>
    ${q.choices.map(([text], i) => `<button data-answer="${i}"><b>${'ABC'[i]}</b>${text}</button>`).join('')}`;
  return `<div class="case-label">${msg("回答 {1}　/　复盘", 'ABC'[picked])}</div><p>${q.choices[picked][1]}</p>
    <blockquote><b>${msg("举个例子")}</b>${q.example}</blockquote>
    <div class="case-actions"><button data-retry>${msg("换个回答")}</button><button data-next>${msg("再练一题 →")}</button></div>
    <details><summary>${msg("想练自己的项目经历？")}</summary>
    <small>${msg("推广 · 制作方 SOLA 的课程，与滑铁卢大学无关")}</small>
    <a href="${LAB_URL}" target="_blank" rel="noopener noreferrer">${msg("了解 SOLA Career Lab ↗")}</a></details>`;
}

// The answer lives only in this view. No game input, analytics, or storage.
export function practice(root) {
  let index = 0;
  const render = (picked = -1) => {
    root.innerHTML = practiceHTML(index, picked);
    root.scrollTop = 0;
  };
  root.onclick = e => {
    const b = e.target.closest('button');
    if (!b) return;
    if (b.hasAttribute('data-next')) index = (index + 1) % prompts.length;
    render(b.dataset.answer === undefined ? -1 : +b.dataset.answer);
    root.querySelector('button')?.focus({ preventScroll: true });
  };
  render();
}

export function practiceDialog() {
  const dialog = document.createElement('dialog');
  dialog.id = 'practice-dialog';
  dialog.setAttribute('aria-label', msg("面试热身"));
  dialog.innerHTML = `<div class="case" aria-live="polite"></div><form method="dialog"><button>${msg("结束练习 · 返回求职")}</button></form><small>${msg("练习时游戏暂停，不影响匹配结果。")}</small>`;
  document.body.append(dialog);
  practice(dialog.querySelector('.case'));
  dialog.onkeydown = e => e.stopPropagation();
  dialog.onclose = () => dialog.remove();
  dialog.showModal();pulse('practice');
  return dialog;
}
