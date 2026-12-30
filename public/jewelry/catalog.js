/**
 * Fictional catalogue. Everything the host claims is checked against these facts.
 * `gem` + `kinds` (see stock.js) make the spoken name; `accent` marks a stone that other pieces also carry.
 */
export const CATALOG = [
  {
    id: 'ruby', name: '绛雪', type: '红宝石戒指', gem: '(?:鸽血)?红宝石?', kinds: ['ring'], alias: '[绛降江将]雪', tone: /红/, metal: /白金|[Kk]金/, list: 15800, price: 12800, carat: 2.03, stock: 6, silk: ['#06262b', '#2b7f82'],
    points: [
      { id: 'color', title: '鸽血红', note: '浓郁纯正的红，附宝石鉴定证书', heard: /鸽血|鸽子血|血红/, at: [0, 1.42, 0], view: [0.35, 1.02, 0.6] },
      { id: 'carat', title: '2.03 克拉', note: '椭圆形明亮式切割主石', heard: /克拉/, at: [0.3, 1.46, 0.1], view: [0.9, 0.55, 0.62] },
      { id: 'halo', title: '小钻围镶', note: '22 颗圆钻环绕主石', heard: /围镶|小钻|碎钻|一圈/, at: [0.56, 1.24, 0.3], view: [-0.5, 0.75, 0.58] },
      { id: 'metal', title: '18K 白金', note: '戒臂内弧抛光，贴合手指', heard: /18\s*[Kk]|十八[Kk开]|白金|戒托|戒臂/, at: [0.86, -0.1, 0.1], view: [0.6, 0.1, 0.95] },
    ],
  },
  {
    id: 'diamond', name: '星落', type: '钻石项链', gem: '(?<!镶[着了嵌满]?[小碎]?)(?:白色?|小|碎)?钻石?', kinds: ['necklace', 'pendant', 'chain'], alias: '[星心]落', tone: /白|银/, metal: /白金|[Kk]金/, accent: true, list: 32800, price: 26800, carat: 1.01, stock: 3, silk: ['#0a1233', '#3d58a8'],
    points: [
      { id: 'fire', title: '火彩', note: '白光被切面拆成彩色闪光', heard: /火彩|闪|璀璨/, at: [0.1, 0.1, 0.35], view: [0.25, 0.1, 0.68] },
      { id: 'carat', title: '1.01 克拉', note: '圆形明亮式切割', heard: /克拉/, at: [-0.45, -0.2, 0.2], view: [-0.45, 0.2, 0.62] },
      { id: 'claw', title: '四爪镶', note: '让更多光从侧面进入', heard: /四爪|爪镶|镶嵌/, at: [0.42, 0.08, 0.2], view: [0.6, 0.35, 0.6] },
      { id: 'chain', title: 'O 字链', note: '18K 白金，长 40 至 45 厘米可调', heard: /链子|链条|字链|锁骨/, at: [0.55, 1.3, -0.15], view: [0, 0.1, 1.1] },
    ],
  },
  {
    id: 'jade', name: '春水', type: '翡翠手镯', gem: '绿?翡翠|玉(?=手?镯)', kinds: ['bangle'], alias: '春水', tone: /绿/, list: 39800, price: 32800, stock: 1, silk: ['#3c1c12', '#a8643f'],
    points: [
      { id: 'water', title: '冰种', note: '质地细腻，透光柔和', heard: /冰种|种水|水头|通透/, at: [0.9, 0.75, 0.2], view: [0.4, 0.25, 0.7] },
      { id: 'flower', title: '飘绿花', note: '每一只的花纹都不同', heard: /飘花|飘绿|绿花|花纹/, at: [-1.05, 0.5, 0.2], view: [-0.6, 0.3, 0.7] },
      { id: 'grade', title: '天然 A 货', note: '未经充填与染色处理', heard: /[Aa]\s*货|天然|证书/, at: [0, -1.18, 0.25], view: [0.1, -0.1, 0.8] },
      { id: 'size', title: '圈口 56 毫米', note: '圆条，条径 10 毫米', heard: /圈口|尺寸|毫米/, at: [1.18, 0, 0.1], view: [0, 0.05, 1] },
    ],
  },
  {
    id: 'pearl', name: '潮汐', type: '海水珍珠项链', gem: '(?:海水|白色?|粉白色?)?珍珠', kinds: ['necklace', 'chain'], alias: '潮[汐夕]|朝夕', tone: /白|粉/, list: 5680, price: 4580, stock: 12, silk: ['#23182f', '#7d6496'],
    points: [
      { id: 'round', title: '正圆', note: '7.5 至 8 毫米，逐颗配珠', heard: /正圆|很圆|圆度/, at: [0, -1.1, 0.4], view: [0.2, -0.05, 0.85] },
      { id: 'luster', title: '强光泽', note: '表面能映出人影', heard: /光泽|亮|人影|镜面/, at: [0.6, -0.5, 0.3], view: [0.5, 0, 0.75] },
      { id: 'tone', title: '粉白伴色', note: '转动时泛出淡粉与淡绿', heard: /伴色|粉|晕彩/, at: [-0.6, -0.5, 0.3], view: [-0.5, 0.1, 0.75] },
    ],
  },
  {
    id: 'emerald', name: '雨林', type: '祖母绿耳坠', gem: '祖母绿(?:宝石)?', kinds: ['earring'], alias: '雨[林淋]', tone: /绿/, metal: /黄金|[Kk]金/, list: 11800, price: 9680, carat: 1.6, stock: 5, silk: ['#350a19', '#a13a57'],
    points: [
      { id: 'cut', title: '阶梯式切割', note: '长方形切面像一级级台阶', heard: /切割|阶梯|切面/, at: [0.72, -0.17, 0.15], view: [0.35, 0.1, 0.62] },
      { id: 'carat', title: '共 1.60 克拉', note: '两颗主石颜色相配', heard: /克拉/, at: [-0.72, -0.17, 0.15], view: [-0.4, 0.1, 0.62] },
      { id: 'metal', title: '18K 黄金', note: '耳针同材质', heard: /18\s*[Kk]|黄金|耳针/, at: [0.72, 0.62, 0.05], view: [0.3, 0.25, 0.8] },
    ],
  },
  {
    id: 'sapphire', name: '夜航', type: '蓝宝石手链', gem: '(?:皇家蓝)?蓝宝石?', kinds: ['bracelet', 'chain'], alias: '夜航', tone: /蓝/, list: 19800, price: 15800, carat: 6.4, stock: 4, silk: ['#4a3310', '#c49a52'],
    points: [
      { id: 'color', title: '皇家蓝', note: '蓝宝石与白钻交替排列', heard: /皇家蓝|颜色|蓝色/, at: [0.3, 0.05, 1.1], view: [0.2, 0.45, 0.78] },
      { id: 'carat', title: '共 6.40 克拉', note: '14 颗蓝宝石合计', heard: /克拉/, at: [-0.6, 0.05, 1], view: [-0.4, 0.5, 0.78] },
      { id: 'joint', title: '节节可弯', note: '每一节独立活动，顺着手腕走', heard: /弯|贴合|手腕|活动/, at: [1.3, 0, 0.2], view: [0.7, 0.7, 0.8] },
    ],
  },
];
