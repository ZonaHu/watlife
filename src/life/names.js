import {msg} from '../locale.js';
// Name pools for the campus life simulation.
// Everything here is fictional: student names are random first/last combinations,
// instructors are random initials + surnames, and employers are invented.

export const FIRST_NAMES = [
  'Maya', 'Liam', 'Aisha', 'Noah', 'Priya', 'Ethan', 'Mei', 'Lucas', 'Fatima', 'Owen',
  'Hana', 'Daniel', 'Zoe', 'Arjun', 'Chloe', 'Omar', 'Emma', 'Jun', 'Sofia', 'Kwame',
  'Olivia', 'Ravi', 'Grace', 'Mateo', 'Yuna', 'Jacob', 'Leila', 'Wei', 'Amara', 'Nathan',
  'Ananya', 'Felix', 'Naomi', 'Tariq', 'Isla', 'Minh', 'Clara', 'Diego', 'Sana', 'Jonah',
  'Xin', 'Gabriel', 'Nadia', 'Kai', 'Élise', 'Samir', 'Ruby', 'Hiro', 'Ivy', 'Tomás',
  'Jia', 'Marcus', 'Zara', 'Anton', 'Layla', 'Kofi', 'Hazel', 'Vikram', 'Stella', 'Rohan',
  'Eun-ji', 'Caleb', 'Imani', 'Lars', 'Thuy', 'Simon', 'Noor', 'Declan', 'Anika', 'Bao',
  'Camille', 'Idris', 'Violet', 'Sanjay', 'Mira', 'Tobias', 'Farah', 'Julien', 'Lin', 'Evan',
  'Chidi', 'Tessa', 'Yusuf', 'Audrey', 'Haruto', 'Salma', 'Wyatt', 'Divya', 'Rémi', 'Keira',
  'Dmitri', 'Lucia', 'Jasper', 'Meera', 'Soren', 'Tala', 'Nikhil', 'Alice', 'Emeka', 'Yan',
];

export const LAST_NAMES = [
  'Chen', 'Singh', 'Tremblay', 'Nguyen', 'Patel', 'MacDonald', 'Wang', 'Okafor', 'Kim', 'Roy',
  'Zhang', 'Campbell', 'Ahmed', 'Gagnon', 'Li', 'Kaur', 'Martin', 'Liu', 'Hussain', 'Wilson',
  'Park', 'Bouchard', 'Sharma', 'Thompson', 'Tran', 'Mensah', 'Fraser', 'Yang', 'Khan', 'Côté',
  'Lin', 'Morrison', 'Gupta', 'Santos', 'Wu', 'Pelletier', 'Ali', 'Sinclair', 'Huang', 'Reid',
  'Das', 'Lavoie', 'Zhao', 'Adeyemi', 'Murray', 'Shah', 'Fortin', 'Xu', 'Rahman', 'Clarke',
  'Cho', 'Bergeron', 'Mehta', 'Russo', 'Sun', 'Whitehorse', 'Haddad', 'Leblanc', 'Iyer', 'Douglas',
  'Pham', 'Kowalski', 'Zhou', 'Osei', 'Stewart', 'Desai', 'Girard', 'Ma', 'Farouk', 'Graham',
  'Tanaka', 'Novak', 'Reddy', 'Castillo', 'Guo', 'Beaulieu', 'Malik', 'Henderson', 'Lam', 'Eze',
  'Petrov', 'Rao', 'Friesen', 'Jung', 'Abdi', 'Poirier', 'Lee', 'Fernando', 'Wood', 'Hoang',
];

// Surnames used only for fictional instructors ("Prof. A. Lindqvist").
export const STAFF_SURNAMES = [
  'Lindqvist', 'Abernathy', 'Okonjo', 'Vasquez', 'Thornbury', 'Nakagawa', 'Delacroix', 'Mbeki',
  'Halvorsen', 'Radcliffe', 'Banerjee', 'Kovalenko', 'Ashworth', 'Montoya', 'Fitzwilliam', 'Yamada',
  'Castellanos', 'Wetherby', 'Oyelaran', 'Brandvold', 'Chaudhry', 'Lachance', 'Pemberton', 'Sokolova',
  'Achterberg', 'Marchetti', 'Ellingham', 'Varga', 'Thistlewood', 'Nwosu', 'Hollingsworth', 'Arsenault',
  'Kaneshiro', 'Blackwood', 'Demirci', 'Rosenthal', 'Quesnel', 'Stavros', 'Winterbourne', 'Papadakis',
];

// Clearly fictional employers, grouped by the kind of program that applies to them.
export const EMPLOYERS = {
  tech: [
    'Grand River Robotics', 'Laurel Creek Software', 'Columbia Lake Analytics', 'Ring Road Systems',
    'Goose Crossing Games', 'Maple Byte Works', 'Tri-Pond Cloud', 'Northern Lantern AI',
    'Mossy Stone Data', 'Paper Canoe Apps', 'Snow Goose Security', 'Quiet Loon Labs',
  ],
  hardware: [
    'Grand River Robotics', 'Iron Heron Automation', 'Silver Birch Motors', 'Three Bridges Power',
    'Beaver Dam Hydraulics', 'Frostline Avionics', 'Red Caboose Rail Tech', 'Tamarack Semiconductors',
    'Snowshoe Mechatronics', 'Copper Kettle Circuits', 'Hollow Pine Instruments',
  ],
  finance: [
    'Loonie & Toonie Accountants', 'Blue Heron Capital Partners', 'Maple Ledger Advisory',
    'Trillium Hollow Insurance', 'Kettle Creek Assurance', 'Cedar & Quill Accountants',
    'Northern Pike Actuarial', 'Columbia Lake Analytics', 'Granite Shore Pensions', 'Wild Rice Credit Union',
  ],
};

export const PROGRAM_SECTOR = {
  cs: ['tech'], se: ['tech'], ece: ['hardware', 'tech'], me: ['hardware'],
  math: ['finance', 'tech'], afm: ['finance'], bio: ['tech'], psych: ['finance'],
};

export const ROLES = {
  cs: [msg("软件开发实习"), msg("后端开发实习"), msg("数据工程实习"), msg("测试开发实习"), msg("移动端开发实习"), msg("机器学习实习")],
  se: [msg("软件开发实习"), msg("全栈开发实习"), msg("基础设施实习"), msg("测试开发实习"), msg("嵌入式软件实习")],
  ece: [msg("嵌入式开发实习"), msg("硬件设计实习"), msg("固件开发实习"), msg("电路测试实习"), msg("软件开发实习")],
  me: [msg("机械设计实习"), msg("制造工艺实习"), msg("质量工程实习"), msg("产品测试实习")],
  math: [msg("数据分析实习"), msg("精算实习"), msg("量化分析实习"), msg("风险建模实习")],
  afm: [msg("审计实习"), msg("税务实习"), msg("财务分析实习"), msg("会计实习")],
  bio: [msg("实验室助理实习")], psych: [msg("研究助理实习")],
};

export const CITIES = ['Waterloo', 'Toronto', 'Toronto', 'Ottawa', 'Vancouver', 'Montréal', 'Calgary', 'Waterloo', msg("远程")];

// Co-op work-term ratings, best to worst (Chinese wording of the real scale).
export const RATINGS = [msg("杰出"), msg("优秀"), msg("很好"), msg("良好"), msg("合格")];
