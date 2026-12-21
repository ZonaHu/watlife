import {msg} from '../locale.js';
// Program definitions for the campus life simulation (unofficial fan project).
//
// Real course codes are used only where they are well-known core courses of the
// program. Everything else is an explicit elective slot ("CS 3xx", "选修 A") so
// that no specific course number is ever invented. Term-by-term placement is a
// simplification of the real calendars.

const c = (code, title, extra) => ({ code, title, hours: 3, ...extra });
const TUT = { tut: true };
const LAB = { lab: true };

// Subject elective slot, e.g. el('CS', 3, 'A') -> code "CS 3xx A", title "CS 选修".
const el = (subj, lvl, tag) => ({
  code: `${subj} ${lvl}xx${tag ? ' ' + tag : ''}`, title: msg("{1} 选修", subj), hours: 3, elective: true,
});
// Free (breadth) elective slot.
const free = (tag) => ({ code: msg("选修 {1}", tag), title: msg("自由选修"), hours: 3, elective: true, free: true });

// Shared first/second-year courses.
const MATH135 = c('MATH 135', msg("代数与证明"));
const MATH136 = c('MATH 136', msg("线性代数 1"));
const MATH137 = c('MATH 137', msg("微积分 1"), TUT);
const MATH138 = c('MATH 138', msg("微积分 2"), TUT);
const MATH239 = c('MATH 239', msg("组合数学导论"), TUT);
const STAT230 = c('STAT 230', msg("概率"));
const STAT231 = c('STAT 231', msg("统计"));
const MATH115 = c('MATH 115', msg("工程线性代数"));
const MATH117 = c('MATH 117', msg("工程微积分 1"), TUT);
const MATH119 = c('MATH 119', msg("工程微积分 2"), TUT);
const ECE105 = c('ECE 105', msg("经典力学"), TUT);
const ECE106 = c('ECE 106', msg("电磁学"), LAB);
const ECE124 = c('ECE 124', msg("数字电路与系统"), LAB);
const ECE140 = c('ECE 140', msg("线性电路"), TUT);
const ECE222 = c('ECE 222', msg("数字计算机"), LAB);
const CS240 = c('CS 240', msg("数据结构与数据管理"), TUT);
const CS241 = c('CS 241', msg("编译基础"), TUT);
const CS341 = c('CS 341', msg("算法"));

export const PROGRAMS = {
  cs: {
    key: 'cs', name: 'Computer Science', zh: msg("计算机科学"), faculty: 'Mathematics', coop: true, minTermAvg: 60,
    buildings: ['MC', 'DC', 'M3', 'STC', 'RCH'],
    terms: {
      '1A': [c('CS 135', msg("程序设计入门"), TUT), MATH135, MATH137, free('A'), free('B')],
      '1B': [c('CS 136', msg("算法设计与数据抽象"), TUT), MATH136, MATH138, free('A'), free('B')],
      '2A': [c('CS 245', msg("逻辑与计算")), c('CS 246', msg("面向对象软件开发"), TUT), MATH239, STAT230, free('A')],
      '2B': [CS240, CS241, c('CS 251', msg("计算机组成与设计")), STAT231, free('A')],
      '3A': [CS341, c('CS 350', msg("操作系统")), el('CS', 3), free('A'), free('B')],
      '3B': [el('CS', 3, 'A'), el('CS', 3, 'B'), el('CS', 4), free('A'), free('B')],
      '4A': [el('CS', 4, 'A'), el('CS', 4, 'B'), el('CS', 4, 'C'), free('A'), free('B')],
      '4B': [el('CS', 4, 'A'), el('CS', 4, 'B'), free('A'), free('B'), free('C')],
    },
  },
  se: {
    key: 'se', name: 'Software Engineering', zh: msg("软件工程"), faculty: 'Engineering', coop: true, minTermAvg: 60,
    buildings: ['E5', 'MC', 'DC', 'RCH', 'E2', 'E6'],
    terms: {
      '1A': [c('CS 137', msg("编程原理"), TUT), ECE105, MATH115, MATH117, MATH135],
      '1B': [c('CS 138', msg("数据抽象与实现"), TUT), ECE106, ECE124, ECE140, MATH119],
      '2A': [CS241, c('SE 212', msg("逻辑与计算")), ECE222, c('STAT 206', msg("工程统计")), free('A')],
      '2B': [CS240, c('CS 247', msg("软件工程原理"), TUT), c('CS 348', msg("数据库管理导论")), MATH239, free('A')],
      '3A': [CS341, c('CS 349', msg("用户界面")), c('SE 350', msg("操作系统"), LAB), c('MATH 213', msg("信号、系统与微分方程")), free('A')],
      '3B': [c('CS 343', msg("并发与并行程序设计")), c('ECE 358', msg("计算机网络"), LAB), c('SE 380', msg("反馈控制系统导论"), LAB), el('SE', 4), free('A')],
      '4A': [c('SE 490', msg("毕业设计 1")), el('SE', 4, 'A'), el('SE', 4, 'B'), free('A'), free('B')],
      '4B': [c('SE 491', msg("毕业设计 2")), el('SE', 4, 'A'), free('A'), free('B'), free('C')],
    },
  },
  ece: {
    key: 'ece', name: 'Electrical & Computer Engineering', zh: msg("电气与计算机工程"), faculty: 'Engineering', coop: true, minTermAvg: 60,
    buildings: ['E5', 'E6', 'EIT', 'RCH', 'E2', 'E3', 'CPH'],
    terms: {
      '1A': [ECE105, c('ECE 150', msg("编程基础"), LAB), c('ECE 190', msg("工程职业与实践")), MATH115, MATH117],
      '1B': [ECE106, c('ECE 108', msg("离散数学与逻辑 1")), ECE124, ECE140, MATH119],
      '2A': [c('ECE 204', msg("数值方法")), c('ECE 205', msg("高等微积分 1"), TUT), ECE222, c('ECE 240', msg("电子电路 1"), LAB), c('ECE 250', msg("算法与数据结构"))],
      '2B': [c('ECE 203', msg("概率论与统计 1")), c('ECE 207', msg("信号与系统"), TUT), el('ECE', 2, 'A'), el('ECE', 2, 'B'), free('A')],
      '3A': [c('ECE 318', msg("通信系统 1"), LAB), c('ECE 380', msg("模拟控制系统"), LAB), el('ECE', 3, 'A'), el('ECE', 3, 'B'), free('A')],
      '3B': [el('ECE', 3, 'A'), el('ECE', 3, 'B'), el('ECE', 3, 'C'), free('A'), free('B')],
      '4A': [c('ECE 498A', msg("毕业设计 1")), el('ECE', 4, 'A'), el('ECE', 4, 'B'), free('A'), free('B')],
      '4B': [c('ECE 498B', msg("毕业设计 2")), el('ECE', 4, 'A'), el('ECE', 4, 'B'), free('A'), free('B')],
    },
  },
  me: {
    key: 'me', name: 'Mechanical Engineering', zh: msg("机械工程"), faculty: 'Engineering', coop: true, minTermAvg: 60,
    buildings: ['E3', 'E5', 'E2', 'RCH', 'CPH', 'DWE'],
    terms: {
      '1A': [c('ME 100', msg("机械工程实践导论"), LAB), c('ME 115', msg("材料结构与性能")), MATH115, c('MATH 116', msg("工程微积分 1"), TUT), c('PHYS 115', msg("力学"), TUT)],
      '1B': [c('MATH 118', msg("工程微积分 2"), TUT), c('ME 101', msg("机械工程实践 2"), LAB), c('ME 123', msg("机械工程师的电气工程"), LAB), el('ME', 1), free('A')],
      '2A': [c('ME 201', msg("高等微积分")), c('ME 202', msg("工程统计")), c('ME 219', msg("可变形固体力学 1"), TUT), c('ME 230', msg("材料性能控制"), LAB), c('ME 269', msg("机电设备与电力处理"), LAB)],
      '2B': [c('ME 203', msg("常微分方程")), c('ME 212', msg("动力学"), TUT), c('ME 220', msg("可变形固体力学 2")), c('ME 250', msg("热力学 1"), TUT), c('ME 262', msg("微处理器与数字逻辑导论"), LAB)],
      '3A': [c('ME 303', msg("高等工程数学")), c('ME 321', msg("机械运动学与动力学")), c('ME 340', msg("制造工艺"), LAB), c('ME 351', msg("流体力学 1"), TUT), c('ME 354', msg("热力学 2"))],
      '3B': [c('ME 322', msg("机械设计 1")), c('ME 353', msg("传热学 1")), c('ME 360', msg("控制系统导论"), LAB), c('ME 362', msg("流体力学 2")), c('ME 380', msg("机械工程设计工坊"))],
      '4A': [c('ME 481', msg("毕业设计 1")), el('ME', 4, 'A'), el('ME', 4, 'B'), free('A'), free('B')],
      '4B': [c('ME 482', msg("毕业设计 2")), el('ME', 4, 'A'), el('ME', 4, 'B'), free('A'), free('B')],
    },
  },
  math: {
    key: 'math', name: 'Mathematics', zh: msg("数学"), faculty: 'Mathematics', coop: true, minTermAvg: 60,
    buildings: ['MC', 'M3', 'DC', 'QNC', 'STC'],
    terms: {
      '1A': [MATH135, MATH137, c('CS 115', msg("计算机科学导论 1"), TUT), free('A'), free('B')],
      '1B': [MATH136, MATH138, c('CS 116', msg("计算机科学导论 2"), TUT), free('A'), free('B')],
      '2A': [c('MATH 235', msg("线性代数 2")), c('MATH 237', msg("微积分 3"), TUT), STAT230, free('A'), free('B')],
      '2B': [MATH239, STAT231, el('MATH', 2), free('A'), free('B')],
      '3A': [el('MATH', 3, 'A'), el('MATH', 3, 'B'), el('MATH', 3, 'C'), free('A'), free('B')],
      '3B': [el('MATH', 3, 'A'), el('MATH', 3, 'B'), el('MATH', 3, 'C'), free('A'), free('B')],
      '4A': [el('MATH', 4, 'A'), el('MATH', 4, 'B'), el('MATH', 4, 'C'), free('A'), free('B')],
      '4B': [el('MATH', 4, 'A'), el('MATH', 4, 'B'), free('A'), free('B'), free('C')],
    },
  },
  afm: {
    key: 'afm', name: 'Accounting & Financial Management', zh: msg("会计与财务管理"), faculty: 'Arts', coop: true, minTermAvg: 50,
    buildings: ['HH', 'AL', 'PAS', 'STC', 'ML'],
    terms: {
      '1A': [c('AFM 101', msg("财务会计导论"), TUT), c('ECON 101', msg("微观经济学导论")), el('AFM', 1, 'A'), el('AFM', 1, 'B'), free('A')],
      '1B': [c('AFM 102', msg("管理会计导论"), TUT), c('ECON 102', msg("宏观经济学导论")), el('AFM', 1, 'A'), el('AFM', 1, 'B'), free('A')],
      '2A': [el('AFM', 2, 'A'), el('AFM', 2, 'B'), el('AFM', 2, 'C'), free('A'), free('B')],
      '2B': [el('AFM', 2, 'A'), el('AFM', 2, 'B'), el('AFM', 2, 'C'), free('A'), free('B')],
      '3A': [el('AFM', 3, 'A'), el('AFM', 3, 'B'), el('AFM', 3, 'C'), free('A'), free('B')],
      '3B': [el('AFM', 3, 'A'), el('AFM', 3, 'B'), el('AFM', 3, 'C'), free('A'), free('B')],
      '4A': [el('AFM', 4, 'A'), el('AFM', 4, 'B'), el('AFM', 4, 'C'), free('A'), free('B')],
      '4B': [el('AFM', 4, 'A'), el('AFM', 4, 'B'), free('A'), free('B'), free('C')],
    },
  },
  bio: {
    key: 'bio', name: 'Biology', zh: msg("生物学"), faculty: 'Science', coop: false, minTermAvg: 50,
    buildings: ['B1', 'B2', 'STC', 'ESC', 'C2', 'PHY'],
    terms: {
      '1A': [c('BIOL 130', msg("细胞生物学导论"), LAB), c('CHEM 120', msg("物质的物理与化学性质"), LAB), el('MATH', 1), free('A'), free('B')],
      '1B': [c('BIOL 150', msg("生物与进化生态学")), c('BIOL 165', msg("生命多样性")), c('CHEM 123', msg("化学反应、平衡与动力学"), LAB), free('A'), free('B')],
      '2A': [c('BIOL 239', msg("遗传学")), c('BIOL 240', msg("微生物学基础"), LAB), c('CHEM 266', msg("基础有机化学 1")), free('A'), free('B')],
      '2B': [c('BIOL 273', msg("人体生理学原理 1")), c('CHEM 237', msg("生物化学导论")), el('BIOL', 2), free('A'), free('B')],
      '3A': [c('BIOL 308', msg("分子生物学原理")), el('BIOL', 3, 'A'), el('BIOL', 3, 'B'), free('A'), free('B')],
      '3B': [c('BIOL 359', msg("进化论")), el('BIOL', 3, 'A'), el('BIOL', 3, 'B'), free('A'), free('B')],
      '4A': [el('BIOL', 4, 'A'), el('BIOL', 4, 'B'), el('BIOL', 4, 'C'), free('A'), free('B')],
      '4B': [el('BIOL', 4, 'A'), el('BIOL', 4, 'B'), free('A'), free('B'), free('C')],
    },
  },
  psych: {
    key: 'psych', name: 'Psychology', zh: msg("心理学"), faculty: 'Arts', coop: false, minTermAvg: 50,
    buildings: ['PAS', 'AL', 'HH', 'ML', 'EV3'],
    terms: {
      '1A': [c('PSYCH 101', msg("心理学导论")), free('A'), free('B'), free('C'), free('D')],
      '1B': [c('PSYCH 211', msg("发展心理学")), c('PSYCH 253', msg("社会心理学")), free('A'), free('B'), free('C')],
      '2A': [c('PSYCH 207', msg("认知过程")), c('PSYCH 257', msg("精神病理学")), c('PSYCH 291', msg("基础研究方法"), TUT), free('A'), free('B')],
      '2B': [c('PSYCH 261', msg("生理心理学")), c('PSYCH 292', msg("基础数据分析"), TUT), el('PSYCH', 2), free('A'), free('B')],
      '3A': [c('PSYCH 391', msg("高级数据分析"), TUT), el('PSYCH', 3, 'A'), el('PSYCH', 3, 'B'), free('A'), free('B')],
      '3B': [el('PSYCH', 3, 'A'), el('PSYCH', 3, 'B'), el('PSYCH', 3, 'C'), free('A'), free('B')],
      '4A': [el('PSYCH', 4, 'A'), el('PSYCH', 4, 'B'), free('A'), free('B'), free('C')],
      '4B': [el('PSYCH', 4, 'A'), el('PSYCH', 4, 'B'), free('A'), free('B'), free('C')],
    },
  },
};

export const PROGRAM_KEYS = ['cs', 'se', 'ece', 'me', 'math', 'afm', 'bio', 'psych'];

export const STUDY_LEVELS = ['1A', '1B', '2A', '2B', '3A', '3B', '4A', '4B'];

// Co-op sequence: 14 terms starting in a Fall term (terms cycle F, W, S).
export const SEQUENCE_COOP = ['1A', '1B', 'WT1', '2A', 'WT2', '2B', 'WT3', '3A', 'WT4', '3B', 'WT5', '4A', 'WT6', '4B'];

// Regular sequence: study in Fall and Winter, off in Spring, 8 study terms.
export const SEQUENCE_REGULAR = ['1A', '1B', 'OFF', '2A', '2B', 'OFF', '3A', '3B', 'OFF', '4A', '4B'];

// Where a subject's lectures usually sit (only codes that exist on the map).
export const SUBJECT_BUILDINGS = {
  CS: ['MC', 'DC', 'M3'], MATH: ['MC', 'M3', 'STC', 'DC', 'RCH'], STAT: ['M3', 'MC', 'STC'],
  SE: ['E5', 'DC', 'MC', 'RCH'], ECE: ['E5', 'E6', 'EIT', 'RCH', 'E2'],
  ME: ['E3', 'E5', 'E2', 'RCH', 'CPH', 'DWE'], PHYS: ['PHY', 'STC', 'RCH'],
  CHEM: ['C2', 'ESC', 'STC', 'B1'], BIOL: ['B1', 'B2', 'STC', 'ESC'],
  PSYCH: ['PAS', 'AL', 'HH'], AFM: ['HH', 'AL', 'STC'], ECON: ['AL', 'HH', 'ML'],
  [msg("选修 {1}", "").trim()]: ['AL', 'HH', 'ML', 'PAS', 'EV1', 'EV2', 'EV3', 'STC', 'RCH', 'AHS', 'BMH', 'LHI'],
};

export const LAB_BUILDINGS = {
  ECE: ['E2', 'E3', 'E5', 'E6'], ME: ['E3', 'E5', 'DWE', 'E2'], SE: ['E5', 'E2', 'MC'],
  BIOL: ['B1', 'B2'], CHEM: ['C2', 'ESC'],
};

// Large halls used for final exams.
export const EXAM_BUILDINGS = ['PAC', 'PAC', 'PAC', 'STC', 'RCH', 'DC', 'MC', 'M3', 'AL', 'E5', 'QNC', 'HH'];
