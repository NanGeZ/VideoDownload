/**
 * 枫友圈 · 数据库初始化种子
 *
 * 说明：
 *  - 本脚本用于「首次部署」初始化：分类 / 板块 / 配置 / 演示内容。
 *  - 品种资料均标注「待核实」，需由专业编辑审核后在后台更新 verificationStatus。
 *  - 企业介绍内容为示例文案，正式上线前必须在后台替换为贵司真实信息。
 *  - 重复执行时，若库中已有用户则跳过（FORCE_SEED=1 强制重建演示数据）。
 */
import { PrismaClient } from '@prisma/client';
import { randomBytes, scryptSync } from 'crypto';

const db = new PrismaClient();

function hashPassword(password: string) {
  const salt = randomBytes(16).toString('hex');
  return `scrypt$${salt}$${scryptSync(password, salt, 64).toString('hex')}`;
}

const PENDING_NOTE = '由枫友圈编辑部根据公开园艺资料整理，尚未经专业审核，仅供参考。';

async function main() {
  const userCount = await db.user.count();
  if (userCount > 0 && process.env.FORCE_SEED !== '1') {
    console.log('数据库已有用户，跳过种子初始化（如需重建演示数据请设置 FORCE_SEED=1）');
    return;
  }

  console.log('清空旧数据…');
  await db.$transaction([
    db.operationLog.deleteMany(),
    db.event.deleteMany(),
    db.orderItem.deleteMany(),
    db.order.deleteMany(),
    db.cartItem.deleteMany(),
    db.productSku.deleteMany(),
    db.productImage.deleteMany(),
    db.product.deleteMany(),
    db.plantLog.deleteMany(),
    db.plantRecord.deleteMany(),
    db.notification.deleteMany(),
    db.report.deleteMany(),
    db.follow.deleteMany(),
    db.favorite.deleteMany(),
    db.like.deleteMany(),
    db.comment.deleteMany(),
    db.postImage.deleteMany(),
    db.post.deleteMany(),
    db.article.deleteMany(),
    db.speciesCorrection.deleteMany(),
    db.speciesImage.deleteMany(),
    db.species.deleteMany(),
    db.tagging.deleteMany(),
    db.tag.deleteMany(),
    db.category.deleteMany(),
    db.banner.deleteMany(),
    db.homeModule.deleteMany(),
    db.page.deleteMany(),
    db.mediaAsset.deleteMany(),
    db.session.deleteMany(),
    db.siteSetting.deleteMany(),
    db.user.deleteMany(),
  ]);

  // ========================= 站点配置 =========================
  console.log('写入站点配置…');
  const settings: Array<[string, string, string]> = [
    ['siteName', '枫友圈', 'general'],
    ['logoUrl', '/images/logo-mark.svg', 'general'],
    ['company', '亿园生态农业有限公司', 'general'],
    ['icp', '', 'general'],
    ['police', '', 'general'],
    ['email', '', 'contact'],
    ['phone', '', 'contact'],
    ['address', '', 'contact'],
    ['douyinName', '', 'live'],
    ['douyinUrl', '', 'live'],
    ['douyinLiveUrl', '', 'live'],
    ['liveStatus', 'OFF', 'live'],
    ['liveCover', '/images/live-cover.svg', 'live'],
    ['liveTitle', '枫友圈 · 日本枫树品种讲解与组培苗上新', 'live'],
    ['wechatQr', '', 'contact'],
    ['wechatName', '', 'contact'],
    ['seoTitle', '枫友圈 - 日本枫树品种百科 · 种植养护社区 · 组培枫树苗', 'seo'],
    ['seoDescription', '枫友圈是亿园生态农业有限公司运营的专业植物社区，提供日本枫树品种百科、种植养护教程、品种鉴定交流与组培枫树苗选购。', 'seo'],
    ['seoKeywords', '日本枫树,枫树品种,组培枫树苗,枫树养护,盆景,园艺社区', 'seo'],
    ['verifyBaidu', '', 'verify'],
    ['verifyGoogle', '', 'verify'],
    ['verifyBing', '', 'verify'],
    ['aiCrawlerPolicy', 'allow', 'verify'],
    ['hot_searches', JSON.stringify([
      '日本枫树有哪些品种',
      '日本枫树怎么养',
      '枫树叶子焦边怎么办',
      '组培枫树苗是什么',
      '红舞姬和橙之梦的区别',
      '枫树盆景修剪时间',
      '枫树用什么土',
      '新手适合养的枫树',
    ]), 'seo'],
  ];
  for (const [key, value, group] of settings) {
    await db.siteSetting.create({ data: { key, value, group } });
  }

  // ========================= 首页模块（可配置显示/排序） =========================
  const homeModules: Array<{ key: string; title: string; sortOrder: number; config?: string }> = [
    { key: 'hero', title: '首屏焦点', sortOrder: 0 },
    { key: 'hot_species', title: '热门品种推荐', sortOrder: 1, config: JSON.stringify({ count: 6 }) },
    { key: 'wiki', title: '枫树百科', sortOrder: 2 },
    { key: 'care', title: '种植养护', sortOrder: 3, config: JSON.stringify({ count: 6 }) },
    { key: 'community', title: '社区热门', sortOrder: 4, config: JSON.stringify({ count: 6 }) },
    { key: 'identify', title: '品种鉴定', sortOrder: 5 },
    { key: 'products', title: '精选商品', sortOrder: 6, config: JSON.stringify({ count: 4 }) },
    { key: 'nursery', title: '苗圃与企业', sortOrder: 7 },
    { key: 'live', title: '直播入口', sortOrder: 8 },
    { key: 'seo', title: '搜索与专题', sortOrder: 9 },
  ];
  for (const m of homeModules) {
    await db.homeModule.create({ data: { ...m, enabled: true } });
  }

  await db.banner.createMany({
    data: [
      {
        position: 'HOME_HERO',
        title: '让每一位植物爱好者，都能找到属于自己的绿色世界',
        subtitle: '枫友圈 —— 专注日本枫树的专业知识社区：品种百科、种植养护、品种鉴定与爱好者交流，由亿园生态农业有限公司倾力打造。',
        imageUrl: '/images/hero-1.svg',
        linkUrl: '/wiki',
        sortOrder: 0,
      },
      {
        position: 'HOME_HERO',
        title: '组培枫树苗 · 品种纯正 · 苗情透明',
        subtitle: '从组培实验室到您的庭院，全程可追溯。直播间看苗选苗，规格价格公开透明。',
        imageUrl: '/images/hero-2.svg',
        linkUrl: '/shop',
        sortOrder: 1,
      },
      {
        position: 'HOME_HERO',
        title: '记录每一棵枫树的四季变化',
        subtitle: '在社区晒出你的枫树，建立成长日记，与同好交流养护心得。',
        imageUrl: '/images/hero-3.svg',
        linkUrl: '/forum',
        sortOrder: 2,
      },
    ],
  });

  // ========================= 分类（全部数据驱动，可后台扩展） =========================
  console.log('写入分类…');
  const wikiCats = await Promise.all(
    ['红叶品种', '青叶品种', '斑叶品种', '矮生与盆景品种'].map((name, i) =>
      db.category.create({ data: { type: 'wiki', name, slug: ['red', 'green', 'variegated', 'dwarf'][i], sortOrder: i } }),
    ),
  );

  const forumBoards = [
    ['综合交流', 'general'], ['枫树品种交流', 'cultivars'], ['组培苗交流', 'tissue-culture'],
    ['枫树种植养护', 'cultivation'], ['病虫害讨论', 'pests'], ['枫树盆景', 'bonsai'],
    ['庭院园艺', 'garden'], ['品种鉴定', 'identify'], ['苗圃同行交流', 'nursery'],
    ['买卖交流', 'trade'], ['其他植物交流', 'other-plants'],
  ];
  const forumCats = await Promise.all(
    forumBoards.map(([name, slug], i) =>
      db.category.create({ data: { type: 'forum', name, slug, sortOrder: i } }),
    ),
  );

  const guideCats = [
    ['新手入门', 'beginner'], ['组培苗知识', 'tissue-culture'], ['上盆与换盆', 'repotting'],
    ['土壤与基质', 'soil'], ['浇水管理', 'watering'], ['光照与温度', 'light-temperature'],
    ['施肥管理', 'fertilizer'], ['修剪整形', 'pruning'], ['病虫害防治', 'pest-control'],
    ['四季养护', 'seasonal'], ['繁殖技术', 'propagation'], ['盆景制作', 'bonsai-making'],
    ['庭院种植', 'garden-planting'],
  ];
  const guideCatList = await Promise.all(
    guideCats.map(([name, slug], i) =>
      db.category.create({ data: { type: 'guide', name, slug, sortOrder: i } }),
    ),
  );

  const shopCats = [
    ['日本枫树', 'japanese-maple'], ['组培枫树苗', 'tissue-culture-maple'], ['原生枫树苗', 'seedling-maple'],
    ['枫树盆景', 'maple-bonsai'], ['观赏花卉', 'flowers'], ['庭院植物', 'garden-plants'],
    ['园艺工具', 'tools'], ['种植用品', 'supplies'], ['其他商品', 'others'],
  ];
  const shopCatList = await Promise.all(
    shopCats.map(([name, slug], i) =>
      db.category.create({ data: { type: 'shop', name, slug, sortOrder: i } }),
    ),
  );

  const tags = await Promise.all(
    ['日本枫树', '组培苗', '秋色', '盆景', '新手入门', '病虫害', '修剪', '庭院造景'].map((name) =>
      db.tag.create({ data: { name, slug: name.toLowerCase().replace(/\s/g, '-') } }),
    ),
  );

  // ========================= 用户 =========================
  console.log('写入用户…');
  const admin = await db.user.create({
    data: {
      email: 'admin@fengyouquan.com',
      passwordHash: hashPassword('admin123456'),
      nickname: '枫友圈编辑部',
      role: 'SUPER_ADMIN',
      bio: '枫友圈官方账号，负责品种百科与养护知识的编辑与审核。',
    },
  });

  const demoUsers = await Promise.all(
    [
      ['清风徐来', '枫树爱好者，阳台党第八年，主玩红舞姬和橙之梦。'],
      ['庭院秋色', '庭院种植玩家，坐标江浙，记录枫树四季变化。'],
      ['盆景老张', '做了二十年盆景，最爱掌之园和山红叶。'],
      ['苗圃小李', '苗圃从业者，关注组培苗繁育与品种推广。'],
      ['新手小柚', '刚入坑的园艺新手，正在学习枫树养护。'],
    ].map(([nickname, bio], i) =>
      db.user.create({
        data: {
          email: `demo${i + 1}@example.com`,
          passwordHash: hashPassword('demo123456'),
          nickname,
          bio,
          points: 50 + i * 30,
          level: 1 + (i % 3),
        },
      }),
    ),
  );
  const [u1, u2, u3, u4, u5] = demoUsers;

  // ========================= 枫树百科（品种资料均标注待核实） =========================
  console.log('写入品种百科…');
  const speciesData = [
    {
      slug: 'aoishigure',
      nameZh: '涟波',
      nameEn: 'Aoishigure',
      alias: '青时雨',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '日本园艺品种',
      intro: '涟波是日本枫中叶形优美的细叶品种，新叶绿色带红晕，叶裂深、叶缘细锯齿，整体姿态飘逸，适合庭院点缀与盆景造型。',
      leafTrait: '掌状深裂，裂片狭长，叶缘具细锯齿，叶面略具光泽。',
      springColor: '新叶绿色，叶缘与叶尖带红晕',
      summerColor: '叶色转为清爽的翠绿色',
      autumnColor: '秋叶转为金黄至橙黄色',
      branchTrait: '枝条细长柔软，分枝角度开张。',
      growthHabit: '中等生长速度，树势开张。',
      plantShape: '树冠伞形，姿态飘逸。',
      suitableEnv: '温暖湿润、通风良好的半阴环境。',
      hardiness: '成株耐寒性中等，幼苗冬季需防风保护（具体耐寒温度待核实）。',
      lightNeed: '喜光，盛夏需适当遮阴避免焦叶。',
      growthRate: '中等',
      careDifficulty: '中等',
      propagation: '嫁接、扦插繁殖；亦可组培快繁（以实际生产为准）。',
      tissueCulture: '涟波的组培快繁可实现优良单株的规模化扩繁，苗木一致性好。',
      isRecommended: true,
      catIndex: 1,
    },
    {
      slug: 'beni-shichihenge',
      nameZh: '橙色蕾丝',
      nameEn: 'Orange Lace',
      alias: '橙之蕾',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '日本园艺品种',
      intro: '橙色蕾丝以春季橙红色新叶著称，叶形纤细如蕾丝边，是日本枫中辨识度很高的观叶品种。',
      leafTrait: '掌状裂，裂片细长，叶缘锯齿细密。',
      springColor: '新叶橙红色，十分夺目',
      summerColor: '夏季转为橙绿渐变',
      autumnColor: '秋季转为明亮的橙红色',
      branchTrait: '枝条直立性较好，树形紧凑。',
      growthHabit: '生长速度中等偏慢。',
      plantShape: '直立卵圆形，适合盆栽与小庭院。',
      suitableEnv: '光照充足、排水良好的环境。',
      hardiness: '耐寒性中等（具体温度区间待核实）。',
      lightNeed: '全光照至半阴，光照充足时叶色更艳。',
      growthRate: '中等偏慢',
      careDifficulty: '中等',
      propagation: '嫁接为主。',
      tissueCulture: '可通过组培技术扩繁优良株系。',
      isRecommended: true,
      catIndex: 0,
    },
    {
      slug: 'sango-kaku',
      nameZh: '珊瑚阁',
      nameEn: 'Sango-kaku',
      alias: '珊瑚扇',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '日本园艺品种',
      intro: '珊瑚阁以冬季与早春鲜红色的枝条闻名，被称为「珊瑚树皮枫」，观枝观叶兼备，是庭院冬季景观的优秀品种。',
      leafTrait: '掌状浅裂，叶缘重锯齿，叶形舒展。',
      springColor: '新叶黄绿色，叶缘带粉红',
      summerColor: '叶色清爽翠绿',
      autumnColor: '秋叶金黄色，极为明亮',
      branchTrait: '幼枝冬季呈鲜红色至珊瑚红色，观赏性强。',
      growthHabit: '生长旺盛，树势较高大。',
      plantShape: '卵形至圆形树冠。',
      suitableEnv: '排水良好的半阴至全光环境。',
      hardiness: '耐寒性较好（具体温度区间待核实）。',
      lightNeed: '喜光也耐半阴。',
      growthRate: '中等偏快',
      careDifficulty: '较易',
      propagation: '嫁接繁殖。',
      tissueCulture: '可组培扩繁，保持母本优良性状。',
      isRecommended: true,
      catIndex: 1,
    },
    {
      slug: 'momiji',
      nameZh: '鸡爪槭',
      nameEn: 'Japanese Maple',
      alias: '青枫、槭树',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '中国、日本、朝鲜半岛',
      intro: '鸡爪槭是日本枫（Acer palmatum）的原种，也是众多园艺品种的亲本。适应性强、树姿优美，是庭院绿化与盆景的常用树种。',
      leafTrait: '掌状 5-9 深裂，裂片卵状披针形，叶缘具重锯齿。',
      springColor: '新叶常带红晕',
      summerColor: '绿色',
      autumnColor: '橙红至深红色，秋色绚丽',
      branchTrait: '枝条细长，树皮灰褐色。',
      growthHabit: '中速生长，寿命长。',
      plantShape: '树冠伞形，自然树姿优美。',
      suitableEnv: '适应性较强，喜温暖湿润气候。',
      hardiness: '耐寒性较好（不同种源差异较大，待核实）。',
      lightNeed: '幼树耐阴，成树喜光。',
      growthRate: '中等',
      careDifficulty: '较易',
      propagation: '种子、嫁接、扦插均可繁殖。',
      tissueCulture: '原种组培研究较多，可用于规模化育苗。',
      isRecommended: true,
      catIndex: 1,
    },
    {
      slug: 'beni-maiko',
      nameZh: '红舞姬',
      nameEn: 'Beni-maiko',
      alias: '红舞女',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '日本园艺品种',
      intro: '红舞姬是经典的红叶日本枫品种，新叶鲜红、夏叶深红，株型紧凑，是新手入门与盆栽的热门选择。',
      leafTrait: '掌状 5-7 深裂，叶片较小，叶色浓红。',
      springColor: '鲜红色',
      summerColor: '深红色（高温期略转暗红）',
      autumnColor: '深红色至紫红色',
      branchTrait: '枝条密集，节间短。',
      growthHabit: '生长较慢，树势紧凑。',
      plantShape: '矮生圆头形，适合盆栽。',
      suitableEnv: '通风良好、排水顺畅的环境。',
      hardiness: '耐寒性中等（幼苗需保护，待核实）。',
      lightNeed: '喜充足光照，光照不足叶色会变淡。',
      growthRate: '较慢',
      careDifficulty: '较易',
      propagation: '嫁接繁殖为主。',
      tissueCulture: '组培快繁可批量供应一致性强的苗木。',
      isRecommended: true,
      catIndex: 0,
    },
    {
      slug: 'orange-dream',
      nameZh: '橙之梦',
      nameEn: 'Orange Dream',
      alias: '橙梦',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '欧洲选育的日本枫园艺品种',
      intro: '橙之梦以春季橙黄色新叶著称，夏季转绿，秋季金橙色，三季景观变化丰富，适合庭院主景与盆栽。',
      leafTrait: '掌状裂，裂片宽，叶缘具锯齿。',
      springColor: '橙黄色，边缘带红晕',
      summerColor: '黄绿色至绿色',
      autumnColor: '金橙色至橙红色',
      branchTrait: '枝条开展，树形开阔。',
      growthHabit: '中等生长速度。',
      plantShape: '开阔卵圆形。',
      suitableEnv: '全光至半阴，忌积水。',
      hardiness: '耐寒性中等偏上（待核实）。',
      lightNeed: '喜光，夏季高温地区午后遮阴更佳。',
      growthRate: '中等',
      careDifficulty: '中等',
      propagation: '嫁接繁殖。',
      tissueCulture: '可组培扩繁。',
      isRecommended: true,
      catIndex: 0,
    },
    {
      slug: 'shirazz',
      nameZh: '女神枫',
      nameEn: 'Shirazz',
      alias: '夏拉兹',
      scientificName: 'Acer palmatum',
      family: '槭树科',
      genus: '槭属',
      origin: '美国选育的日本枫园艺品种',
      intro: '女神枫（Shirazz）是花叶类日本枫的代表品种之一，新叶粉红、白、绿三色交织，观赏性突出，是花叶枫爱好者的心头好。',
      leafTrait: '掌状裂，叶面具乳白至粉红色斑纹，色彩层次丰富。',
      springColor: '粉红、乳白与绿色交织',
      summerColor: '以绿白花叶为主，粉晕减退',
      autumnColor: '橙红至红色',
      branchTrait: '枝条直立，株型中等。',
      growthHabit: '生长较慢，喜稳定环境。',
      plantShape: '直立卵形。',
      suitableEnv: '避免强光暴晒与干热风，明亮散射光更利于斑纹表现。',
      hardiness: '耐寒性中等（待核实）。',
      lightNeed: '明亮光照至半阴，夏季需遮阴。',
      growthRate: '较慢',
      careDifficulty: '偏难（花叶品种对环境更敏感）',
      propagation: '嫁接繁殖为主。',
      tissueCulture: '组培扩繁可保持斑纹特性，需注意变异筛选。',
      isRecommended: true,
      catIndex: 2,
    },
    {
      slug: 'dissectum',
      nameZh: '红叶细裂（细叶枫）',
      nameEn: 'Dissectum Group',
      alias: '羽毛枫',
      scientificName: 'Acer palmatum var. dissectum',
      family: '槭树科',
      genus: '槭属',
      origin: '日本园艺品种群',
      intro: '细叶枫（Dissectum 群）叶裂极深、叶缘细碎如羽毛，树形低矮开展，是盆景与岩石园的经典材料。',
      leafTrait: '掌状深裂至基部，裂片羽状细裂，质感柔软。',
      springColor: '红叶品种深红，绿叶品种鲜绿',
      summerColor: '红叶品种暗红，绿叶品种翠绿',
      autumnColor: '橙红至猩红色',
      branchTrait: '枝条下垂开展，形成伞盖状树冠。',
      growthHabit: '生长缓慢。',
      plantShape: '低矮伞形，枝条拱垂。',
      suitableEnv: '半阴、湿润、避风环境表现最佳。',
      hardiness: '耐寒性中等（待核实）。',
      lightNeed: '喜半阴，忌强光暴晒。',
      growthRate: '慢',
      careDifficulty: '中等',
      propagation: '嫁接繁殖（以实生苗为砧木）。',
      tissueCulture: '细叶类组培难度相对较高，需针对品种优化配方。',
      isRecommended: false,
      catIndex: 3,
    },
  ];

  const speciesList = [];
  for (const [i, s] of speciesData.entries()) {
    const created = await db.species.create({
      data: {
        slug: s.slug,
        nameZh: s.nameZh,
        nameEn: s.nameEn,
        alias: s.alias,
        scientificName: s.scientificName,
        family: s.family,
        genus: s.genus,
        origin: s.origin,
        intro: s.intro,
        leafTrait: s.leafTrait,
        springColor: s.springColor,
        summerColor: s.summerColor,
        autumnColor: s.autumnColor,
        branchTrait: s.branchTrait,
        growthHabit: s.growthHabit,
        plantShape: s.plantShape,
        suitableEnv: s.suitableEnv,
        hardiness: s.hardiness,
        lightNeed: s.lightNeed,
        growthRate: s.growthRate,
        careDifficulty: s.careDifficulty,
        propagation: s.propagation,
        tissueCulture: s.tissueCulture,
        faq: JSON.stringify([
          { q: `${s.nameZh}适合新手养吗？`, a: `${s.careDifficulty === '较易' ? '相对容易上手' : '需要一定的养护经验'}，重点是保证排水、通风与适度遮阴。` },
          { q: `${s.nameZh}叶子焦边怎么办？`, a: '常见原因是强光暴晒、空气干燥或肥害，应逐步调整光照并保持环境湿度，剪除焦枯叶后观察新叶。' },
        ]),
        verificationStatus: 'PENDING',
        sourceNote: PENDING_NOTE,
        coverUrl: '/images/placeholder-plant.svg',
        isRecommended: s.isRecommended,
        sortOrder: i,
        status: 'PUBLISHED',
        seoTitle: `${s.nameZh}（${s.nameEn}）- 品种特征、叶色与养护要点`,
        seoDescription: `${s.nameZh}品种介绍：${s.intro.slice(0, 60)}…`,
      },
    });
    await db.speciesImage.createMany({
      data: [0, 1, 2].map((n) => ({
        speciesId: created.id,
        url: '/images/placeholder-plant.svg',
        alt: `${s.nameZh} 实景图 ${n + 1}（示例占位图，待替换为苗圃实拍）`,
        caption: '示例占位图，正式图片由管理员在后台上传替换',
        isCover: n === 0,
        sortOrder: n,
      })),
    });
    await db.tagging.create({
      data: { tagId: tags[i % tags.length].id, targetType: 'species', targetId: created.id },
    });
    // 品种与百科分类的关联（/wiki?category= 筛选依据：Tag 与分类同名/同 slug）
    const cat = wikiCats[s.catIndex];
    const catTag = await db.tag.upsert({
      where: { slug: cat.slug },
      update: { name: cat.name },
      create: { name: cat.name, slug: cat.slug },
    });
    await db.tagging.create({
      data: { tagId: catTag.id, targetType: 'species', targetId: created.id },
    });
    speciesList.push(created);
  }

  // ========================= 种植养护文章 =========================
  console.log('写入养护文章…');
  const articles: Array<{
    slug: string;
    title: string;
    summary: string;
    categoryIndex: number;
    content: string;
    featured?: boolean;
  }> = [
    {
      slug: 'maple-watering',
      title: '日本枫树怎么浇水？掌握「见干见湿」的黄金法则',
      summary: '浇水是枫树养护的第一课：过多烂根、过少焦叶。本文详解判断浇水时机的方法、四季浇水频率与常见误区。',
      categoryIndex: 4,
      featured: true,
      content: `日本枫树浇水的核心原则是「见干见湿、浇则浇透」：表土 2-3 厘米发干再浇水，一次浇到盆底流出水为止。

## 如何判断该不该浇水

- **手指探土**：手指插入土中 2-3 厘米，感觉干燥即需浇水。
- **掂盆法**：花盆明显变轻说明水分已消耗较多。
- **观察叶片**：叶片轻微下垂、失去光泽是缺水信号；叶尖焦枯则可能是长期缺水或水害。

## 四季浇水参考

| 季节 | 频率参考 | 注意事项 |
| --- | --- | --- |
| 春 | 土干即浇，约 2-4 天一次 | 生长期需水增加，配合薄肥 |
| 夏 | 早晚观察，可能每天一次 | 避免正午浇水，防积水闷根 |
| 秋 | 逐渐减少，约 3-5 天一次 | 秋末控水有助于木质化 |
| 冬 | 保持微润，约 7-10 天一次 | 中午浇水，水温不宜过低 |

## 常见误区

1. **少量多次**：只湿表皮、根系吸不到水，容易诱发浅根。
2. **托盘积水**：盆底长期泡水是烂根的首要原因。
3. **空调外机/西晒位**：盆土干湿变化剧烈，极易焦叶。

> 本文由枫友圈编辑部整理，具体浇水频率请结合当地气候、盆器与植株状态灵活调整。
`,
    },
    {
      slug: 'maple-soil',
      title: '日本枫树用什么土？配土方案与酸碱度详解',
      summary: '疏松、透气、微酸是枫树配土的关键词。本文给出盆栽与地栽的参考配土方案，并解释为什么排水比肥力更重要。',
      categoryIndex: 3,
      featured: true,
      content: `日本枫树喜欢**疏松透气、排水良好、微酸性**的土壤环境，pH 5.5-6.5 为宜。

## 盆栽参考配土

- 赤玉土 4 + 腐叶土 3 + 河沙/珍珠岩 2 + 椰糠 1
- 或泥炭 5 + 珍珠岩 3 + 松鳞 2

关键指标：浇水后 10 秒内盆底见水渗出，说明排水合格。

## 地栽要点

1. 定植坑底部垫粗颗粒或碎石，防止积水。
2. 原土黏重时掺入腐叶土与粗沙改良。
3. 树盘覆盖有机覆盖物（松鳞、碎木屑），保湿调温。

## 为什么排水比肥力更重要

枫树根系喜氧，积水 24-48 小时即可能出现根系缺氧、叶片萎蔫。配土的第一目标是**不积水**，第二目标才是保肥。

> 本文为通用性种植知识整理，不同地区的土壤与气候差异较大，请结合实际调整。
`,
    },
    {
      slug: 'maple-light',
      title: '日本枫树的光照管理：晒多久、怎么遮阴',
      summary: '光照直接影响枫树的叶色与株型。本文说明不同季节的光照策略、叶色变化原理与遮阴的实操方法。',
      categoryIndex: 5,
      content: `日本枫树多数品种喜光但**怕暴晒**，尤其盆栽根系容积小，夏季西晒极易焦叶。

## 光照策略

- **春秋**：全光照，株型紧凑、叶色艳丽。
- **夏季**：午后遮阴（遮光率 30%-50%），上午的柔和直射光保留。
- **冬季**：充分见光，帮助木质化与越冬。

## 叶色与光照的关系

红叶品种（如红舞姬）的花青素合成需要充足光照，光照不足时叶色会转淡变绿；花叶品种（如女神枫）则忌强光，斑叶易灼伤。

## 遮阴实操

1. 遮阳网 + 50 厘米以上间距，保证通风。
2. 与高大植物搭配，形成自然疏荫。
3. 盆栽可随季节移动位置，是最灵活的「遮阴」。

> 提示：改变光照应循序渐进，一周内逐步调整，避免突然暴晒。
`,
    },
    {
      slug: 'maple-fertilizer',
      title: '枫树施肥指南：时间、种类与用量',
      summary: '施肥讲究「薄肥勤施」。本文介绍缓释肥与水溶肥的使用节奏、不同生长阶段的侧重点与肥害处理。',
      categoryIndex: 6,
      content: `枫树需肥量中等，施肥原则是**薄肥勤施、宁少勿多**。

## 施肥时间表

| 时期 | 肥料类型 | 频率 |
| --- | --- | --- |
| 早春萌芽前 | 缓释有机肥 | 一次 |
| 春季生长期 | 均衡水溶肥（N-P-K 均衡） | 2-3 周一次 |
| 夏季高温期 | 停肥或极薄肥 | 温度超 32℃ 停施 |
| 秋季 | 高钾肥促进木质化 | 1-2 次 |

## 肥害识别与处理

叶缘焦枯、叶尖发黑、盆土表面结白霜是肥害信号。处理：大量清水冲洗盆土、剪除受损叶、暂停施肥 3-4 周。

> 施肥方案需结合植株大小、盆土配方与长势调整，新上盆的苗 4-6 周内不施肥。
`,
    },
    {
      slug: 'maple-pruning',
      title: '日本枫树修剪技术：时间、手法与造型思路',
      summary: '修剪塑造树形、改善通风。本文讲解修剪时机、疏剪与短截的手法差异，以及常见树形的造型思路。',
      categoryIndex: 7,
      featured: true,
      content: `日本枫树自然树姿优美，修剪应以**轻剪为主**，重剪易破坏树形并引发伤流。

## 修剪时机

- **最佳**：落叶后至早春萌芽前（休眠期），伤口愈合快、树势影响小。
- **可做**：生长期轻剪徒长枝、内膛过密枝。
- **避免**：秋季落叶前重剪（此时养分回流，伤口难愈）。

## 两个基本手法

1. **疏剪**：从基部剪除交叉枝、内膛枝、下垂枝，改善通风透光。
2. **短截**：剪去枝条一部分，促发分枝；日本枫一般轻短截即可。

## 盆景造型提示

细叶枫枝条柔软，可通过铝线蟠扎做出伞盖、文人树等造型；每年及时解除铝线，防止勒伤。

> 修剪工具保持锋利清洁，粗于 2 厘米的伤口可涂愈合剂。
`,
    },
    {
      slug: 'maple-pest-control',
      title: '枫树常见病虫害识别与防治',
      summary: '介壳虫、蚜虫、红蜘蛛与叶斑病是枫树最常见的问题。本文提供识别要点与绿色防治优先的处理方案。',
      categoryIndex: 8,
      content: `## 常见虫害

| 虫害 | 识别特征 | 处理 |
| --- | --- | --- |
| 蚜虫 | 嫩梢聚集、叶背密布小虫、有蜜露 | 水冲 + 苦参碱/吡虫啉 |
| 介壳虫 | 枝干褐色小凸起，刮除可见虫体 | 软刷清除 + 噻嗪酮 |
| 红蜘蛛 | 叶背细小白点、叶面失绿发黄 | 增湿 + 螨危/乙螨唑 |

## 常见病害

- **叶斑病**：高温高湿时出现褐色斑点，及时摘除病叶、改善通风，必要时喷施代森锰锌。
- **白粉病**：叶面白色粉层，加强通风、控制氮肥。

## 绿色防治优先

1. 挂黄板蓝板监测虫口。
2. 优先物理清除与生物制剂。
3. 化学药剂轮换使用，避免抗性；严格按说明书稀释。

> 用药请遵守当地农药管理规定，注意人员与宠物安全。
`,
    },
    {
      slug: 'maple-seasonal-care',
      title: '枫树四季养护日历：春夏秋冬各做什么',
      summary: '一张日历看清全年养护节奏：春促芽、夏防晒、秋控水、冬防寒。',
      categoryIndex: 9,
      content: `## 春（3-5 月）

- 换盆、修根的最佳窗口期。
- 萌芽后开始薄肥，促进新梢。
- 预防蚜虫，定期检查嫩梢。

## 夏（6-8 月）

- 午后遮阴，避免焦叶。
- 早晚检查盆土水分，防止缺水。
- 高温期停肥，注意通风防红蜘蛛。

## 秋（9-11 月）

- 逐步减少浇水与施肥。
- 观赏秋色，记录不同品种的变色时间。
- 落叶后清理枯叶，减少越冬病源。

## 冬（12-2 月）

- 幼苗与盆栽根系防冻（包裹、移入冷室或避风处）。
- 休眠期修剪与蟠扎造型。
- 检查枝干介壳虫越冬虫源。

> 各地气候差异大，此日历以长江中下游为参考，请按当地物候调整。
`,
    },
    {
      slug: 'tissue-culture-maple',
      title: '组培枫树苗是什么？和实生苗、嫁接苗有什么区别',
      summary: '组培苗通过植物组织培养技术快繁，具有品种纯度高、一致性好的特点。本文通俗解释三种苗木的差异与选购要点。',
      categoryIndex: 1,
      featured: true,
      content: `**组培苗**（组织培养苗）是取植物的茎尖、芽等组织，在无菌培养基中通过细胞分裂扩繁出的苗木。

## 三种繁殖方式对比

| 类型 | 繁殖方式 | 特点 |
| --- | --- | --- |
| 组培苗 | 组织培养快繁 | 品种纯、一致性好、可规模化 |
| 实生苗 | 种子繁殖 | 变异大、成本低、常作砧木 |
| 嫁接苗 | 接穗+砧木 | 保持母本性状、成型快 |

## 组培苗的优势

1. **品种纯正**：来源于优选母株，性状稳定。
2. **脱毒处理**：组培过程可减少部分病毒积累。
3. **供应稳定**：不受季节限制，适合批量供应。

## 选购与缓苗提示

- 选择根系发达、叶片完整的苗。
- 到货后先缓苗 1-2 周，避免强光与施肥。
- 组培苗根系较嫩，上盆基质要疏松。

> 本栏目内容为通用知识科普，具体产品的繁殖方式以商品详情页标注为准。
`,
    },
    {
      slug: 'maple-repotting',
      title: '枫树上盆与换盆全攻略：时间、步骤与缓苗',
      summary: '换盆时间选对、根系处理得当，枫树缓苗快、长得稳。本文给出可照做的操作流程。',
      categoryIndex: 2,
      content: `## 换盆时间

早春芽萌动前（2-3 月）最佳；秋季落叶后亦可。避免盛夏与严冬。

## 操作步骤

1. 换盆前 1-2 天浇水，便于脱盆。
2. 轻轻去除 1/3-1/2 旧土，剪除烂根、盘绕根。
3. 新盆比原盆大 2-4 厘米即可，盆底铺排水层。
4. 填入新土，轻墩花盆使土粒进入根隙，浇透定根水。
5. 放置散射光处缓苗 1-2 周，期间不施肥。

## 缓苗期判断

新芽开始萌动、叶片挺立即为缓苗成功；若持续萎蔫，检查是否积水或根系受损。

> 带花带果的植株先缓苗再换盆，减少应激。
`,
    },
    {
      slug: 'maple-bonsai-basics',
      title: '枫树盆景入门：选桩、造型与日常维护',
      summary: '日本枫是盆景界的明星树种。本文介绍桩材选择、基础造型手法与盆景枫的水肥管理特点。',
      categoryIndex: 11,
      content: `## 桩材选择

细叶枫、鸡爪槭都是优秀的盆景树种。初学建议选择**根盘好、主干有过渡、分枝点低**的素材。

## 基础造型

- **蟠扎**：铝线沿 45° 缠绕枝条，做出拿弯与定位；3-6 个月及时拆线。
- **修剪**：留芽方向决定枝条走向，外侧芽朝外留。
- **提根**：逐年冲刷露出根盘，增加苍古感。

## 盆景枫的水肥特点

盆浅土少，干湿变化快，夏季可能需要每天浇水；施肥以极薄水溶肥为主，频率高于地栽但浓度更低。

> 盆景创作贵在耐心，逐年调整比一次成型更安全。
`,
    },
  ];

  for (const [i, a] of articles.entries()) {
    await db.article.create({
      data: {
        slug: a.slug,
        title: a.title,
        summary: a.summary,
        content: a.content,
        coverUrl: '/images/placeholder-plant.svg',
        categoryId: guideCatList[a.categoryIndex].id,
        authorId: admin.id,
        status: 'PUBLISHED',
        contentType: 'OFFICIAL',
        isFeatured: !!a.featured,
        readingMinutes: Math.max(3, Math.round(a.content.length / 300)),
        publishedAt: new Date(Date.now() - (articles.length - i) * 86400000 * 2),
        seoTitle: a.title,
        seoDescription: a.summary,
      },
    });
  }

  // ========================= 社区帖子 =========================
  console.log('写入社区内容…');
  const postData = [
    {
      userIdx: 0, catIdx: 3, type: 'QA', title: '新手求助：红舞姬叶子边缘焦枯是什么原因？',
      content: '三月底入手的红舞姬小苗，最近发现叶缘开始焦枯发干，放在南阳台，每天下午有直射光。\n\n目前的养护：土面干了就浇透，用的是通用营养土，没有施肥。\n\n请问是晒伤、缺水还是肥害？应该怎么调整？附照片三张。',
      images: 3,
    },
    {
      userIdx: 1, catIdx: 7, type: 'IDENTIFY', title: '请帮鉴定：这棵是涟波还是青枫？',
      content: '花市买的苗，卖家说是「涟波」，但叶子裂得没有那么深，新叶也没有明显红晕。\n\n观察记录：叶 7 裂，裂片较宽，叶缘重锯齿，新叶绿色。请大家帮忙看看是不是实生青枫。',
      images: 2,
    },
    {
      userIdx: 2, catIdx: 5, type: 'SHOWCASE', title: '晒晒我的盆景枫，第三年的秋色',
      content: '这棵细叶枫盆景养了三年，今年秋色特别给力，从橙黄一路变到猩红。\n\n配土：赤玉土 6 + 桐生砂 2 + 腐叶土 2。日常全日照，夏季午后遮阴。\n\n欢迎交流盆景枫的造型心得！',
      images: 3,
    },
    {
      userIdx: 0, catIdx: 1, type: 'DISCUSSION', title: '橙之梦和女神枫，庭院主景选哪个？',
      content: '院子东南角想种一棵主景树，空间大约 3 米见方。\n\n橙之梦：春季橙黄很亮眼，株型开张。\n女神枫：花叶很特别，但听说比较娇气。\n\n坐标南京，夏天高温。有经验的朋友给点建议？',
      images: 0,
    },
    {
      userIdx: 3, catIdx: 8, type: 'TRADE', title: '组培苗出圃季｜规格与苗情说明（同行交流）',
      content: '本季组培苗开始出圃，规格分小苗（15-25cm）、中苗（25-45cm）、大苗（45cm+）。\n\n关于苗情：均为穴盘或软钵苗，根系完整度分级标注，出圃前统一缓苗。\n\n同行交流定价与物流经验，欢迎苗圃朋友留言讨论。',
      images: 1,
    },
    {
      userIdx: 4, catIdx: 0, type: 'DIARY', title: '我的第一棵枫树成长日记（持续更新）',
      content: '4 月 1 日种下人生第一棵枫树——红舞姬，做一个成长记录帖。\n\n- 4/1：上盆，缓苗中\n- 4/8：新芽开始萌动\n- 4/20：展叶，叶色比买来时更红了\n\n会持续更新浇水、施肥和季节变化，欢迎新手朋友一起打卡！',
      images: 1,
    },
    {
      userIdx: 1, catIdx: 3, type: 'QA', title: '枫树换盆后一直萎蔫，还有救吗？',
      content: '上周给养了两年的鸡爪槭换盆，剪掉了一些盘根，换土后放散射光处。\n\n一周了叶子还是耷拉，土是微润的。是不是根系伤得太多？需要做什么补救措施？',
      images: 1,
    },
    {
      userIdx: 2, catIdx: 4, type: 'DISCUSSION', title: '介壳虫反复爆发，我的三点教训',
      content: '连续两年春天爆发介壳虫，总结教训：\n\n1. 冬季清园不彻底，越冬虫源没处理。\n2. 枝干过密，内膛打不到药。\n3. 单一用药产生抗性。\n\n今年改用「矿物油清园 + 噻嗪酮轮换」，目前控制得不错。',
      images: 0,
    },
    {
      userIdx: 3, catIdx: 8, type: 'DISCUSSION', title: '组培苗驯化期的湿度管理，怎么把握？',
      content: '组培苗出瓶后的驯化期是成活关键。我们的做法：前 7 天湿度 85%+，之后每周降 10%，四周后与常规苗一致。\n\n想听听其他苗圃的驯化流程，特别是光照强度的过渡。',
      images: 0,
    },
    {
      userIdx: 4, catIdx: 6, type: 'SHOWCASE', title: '阳台党晒树：北阳台也能养好的两个品种',
      content: '北阳台光照有限，实测涟波和青枫表现都不错，叶色虽然不如全光照艳丽，但长势健康。\n\n给同样光照不足的朋友一点信心：通风 + 规律浇水比光照更关键。',
      images: 2,
    },
    {
      userIdx: 0, catIdx: 7, type: 'IDENTIFY', title: '路边捡的枫树小苗，是什么品种？',
      content: '小区绿化带边上自然长出来的小苗，叶子 5 裂，裂片比较窄，叶色偏绿。\n\n是普通鸡爪槭实生苗吗？可以挖回家养吗（已征得物业同意）？',
      images: 2,
    },
    {
      userIdx: 1, catIdx: 10, type: 'DISCUSSION', title: '除了枫树，大家还在养什么观赏植物？',
      content: '最近在考虑搭配一些其他植物丰富庭院层次：绣球、矾根、蕨类……\n\n枫友圈未来也会开放更多植物品类的版块，先来收集一下大家的兴趣方向！',
      images: 0,
    },
  ];

  const posts = [];
  for (const [i, p] of postData.entries()) {
    const post = await db.post.create({
      data: {
        userId: demoUsers[p.userIdx].id,
        categoryId: forumCats[p.catIdx].id,
        title: p.title,
        content: p.content,
        type: p.type,
        status: 'VISIBLE',
        isEssence: i === 0 || i === 2,
        views: 120 + i * 37,
        likesCount: 0,
        commentsCount: 0,
        lastActivityAt: new Date(Date.now() - i * 3600000 * 5),
        createdAt: new Date(Date.now() - i * 86400000),
      },
    });
    if (p.images > 0) {
      await db.postImage.createMany({
        data: Array.from({ length: p.images }).map((_, n) => ({
          postId: post.id,
          url: '/images/placeholder-plant.svg',
          alt: '示例占位图（用户上传图片）',
          sortOrder: n,
        })),
      });
    }
    posts.push(post);
  }

  const commentsData: Array<[number, number, string]> = [
    [0, 1, '看照片更像日灼：南阳台下午直射光太强，而且营养土保水性好、干湿变化大。建议先移到上午有光的位置，缓两周看看新叶。'],
    [0, 2, '同意楼上。补充一点：检查一下盆底是否积水，托盘里的水要及时倒掉。'],
    [0, 0, '感谢！今天把托盘里的水倒了，已经移到东侧窗边，后续更新恢复情况。'],
    [1, 3, '从叶形看更接近青枫实生苗：涟波的裂片要细长得多，新叶带红晕。可以再观察一季秋色确认。'],
    [1, 4, '花市标注不一定准，建议对照百科里的涟波词条比对叶裂深度。'],
    [2, 0, '这个秋色太漂亮了！请问盆器是什么材质的？'],
    [2, 2, '紫砂盆，透气性好一些。夏天需要每天检查水分。'],
    [3, 1, '南京夏天太热，女神枫斑叶容易焦，橙之梦更皮实一些，个人推荐橙之梦。'],
    [3, 3, '从苗圃角度补充：两个品种长势都不错，橙之梦树形开张，3 米空间没问题。'],
    [5, 1, '新手打卡！跟着你的日记一起学习。'],
    [5, 4, '第 20 天展叶好快，请问用的什么基质？'],
    [5, 0, '赤玉土 + 腐叶土为主，疏松透气很重要。'],
    [6, 2, '萎蔫大概率是根系受损 + 蒸腾失水。可以套透明袋保湿，剪掉部分叶片减少蒸腾，放在明亮散射光处。'],
    [6, 3, '不要施肥，等新芽萌动说明缓过来了。'],
    [7, 3, '冬季清园确实是关键，我们苗圃入冬统一喷石硫合剂。'],
    [8, 4, '想了解下驯化期光照强度大概是多少？'],
    [8, 3, '初期 5000-8000 lux，逐步提到 15000 lux 左右，具体看品种。'],
    [9, 1, '北阳台党点赞！涟波耐阴性确实不错。'],
    [10, 2, '应该是鸡爪槭实生苗，挖的时候尽量带大土球。'],
    [11, 0, '期待绣球版块！想学习枫树 + 绣球的搭配。'],
    [11, 4, '支持！也想看蕨类和矾根的内容。'],
  ];

  for (const [postIdx, userIdx, content] of commentsData) {
    const comment = await db.comment.create({
      data: {
        targetType: 'post',
        targetId: posts[postIdx].id,
        userId: demoUsers[userIdx].id,
        content,
        likesCount: Math.floor(Math.random() * 5),
      },
    });
    await db.post.update({
      where: { id: posts[postIdx].id },
      data: { commentsCount: { increment: 1 } },
    });
    void comment;
  }

  // 采纳一个最佳答案（问答帖）
  const firstPostComments = await db.comment.findMany({
    where: { targetType: 'post', targetId: posts[0].id },
    orderBy: { createdAt: 'asc' },
    take: 1,
  });
  if (firstPostComments[0]) {
    await db.comment.update({ where: { id: firstPostComments[0].id }, data: { isAccepted: true } });
    await db.post.update({ where: { id: posts[0].id }, data: { acceptedAnswerId: firstPostComments[0].id } });
  }

  // 点赞 / 收藏 / 关注
  for (const [i, post] of posts.entries()) {
    for (const user of demoUsers.slice(0, 3)) {
      if ((i + user.id) % 2 === 0) {
        await db.like.create({ data: { userId: user.id, targetType: 'post', targetId: post.id } });
        await db.post.update({ where: { id: post.id }, data: { likesCount: { increment: 1 } } });
      }
    }
  }
  for (const user of demoUsers) {
    if (user.id % 2 === 0) {
      await db.follow.create({ data: { followerId: user.id, followingId: admin.id } });
      await db.user.update({ where: { id: admin.id }, data: { followersCount: { increment: 1 } } });
      await db.user.update({ where: { id: user.id }, data: { followingCount: { increment: 1 } } });
    }
    await db.favorite.create({ data: { userId: user.id, targetType: 'species', targetId: speciesList[user.id % speciesList.length].id } });
    await db.species.update({
      where: { id: speciesList[user.id % speciesList.length].id },
      data: { favoritesCount: { increment: 1 } },
    });
  }

  // 成长日记
  const record = await db.plantRecord.create({
    data: {
      userId: demoUsers[4].id,
      name: '我的第一棵红舞姬',
      speciesId: speciesList[4].id,
      variety: '红舞姬（Beni-maiko）',
      plantedAt: new Date(Date.now() - 40 * 86400000),
      location: '南阳台',
      coverUrl: '/images/placeholder-plant.svg',
      notes: '从上盆开始记录成长过程。',
    },
  });
  await db.plantLog.createMany({
    data: [
      { recordId: record.id, type: 'REPOT', content: '上盆：赤玉土 6 + 腐叶土 3 + 河沙 1，缓苗中。', loggedAt: new Date(Date.now() - 40 * 86400000) },
      { recordId: record.id, type: 'PHOTO', content: '新芽萌动，缓苗成功。', loggedAt: new Date(Date.now() - 32 * 86400000) },
      { recordId: record.id, type: 'WATER', content: '展叶后正常浇水，见干见湿。', loggedAt: new Date(Date.now() - 20 * 86400000) },
    ],
  });

  // ========================= 商品 =========================
  console.log('写入商品…');
  const productData = [
    { name: '红舞姬 组培枫树苗', slug: 'beni-maiko-tissue', speciesIdx: 4, catIdx: 1, subtitle: '组培繁育 · 品种纯正 · 规格齐全', price: 39, featured: true },
    { name: '涟波 组培枫树苗', slug: 'aoishigure-tissue', speciesIdx: 0, catIdx: 1, subtitle: '细叶飘逸 · 适合庭院与盆景', price: 49, featured: true },
    { name: '橙色蕾丝 日本枫苗', slug: 'orange-lace-maple', speciesIdx: 1, catIdx: 0, subtitle: '春季橙红新叶 · 辨识度高', price: 59, featured: true },
    { name: '珊瑚阁 日本枫苗', slug: 'sango-kaku-maple', speciesIdx: 2, catIdx: 0, subtitle: '冬季红枝 · 观枝观叶兼备', price: 69, featured: true },
    { name: '橙之梦 庭院枫树苗', slug: 'orange-dream-maple', speciesIdx: 5, catIdx: 0, subtitle: '三季变色 · 庭院主景优选', price: 55, featured: false },
    { name: '女神枫（花叶）日本枫苗', slug: 'shirazz-maple', speciesIdx: 6, catIdx: 0, subtitle: '花叶珍品 · 需精细养护', price: 99, featured: true },
    { name: '鸡爪槭 原生枫树苗', slug: 'momiji-seedling', speciesIdx: 3, catIdx: 2, subtitle: '适应性强 · 庭院绿化常用', price: 19, featured: false },
    { name: '细叶枫 盆景素材苗', slug: 'dissectum-bonsai', speciesIdx: 7, catIdx: 3, subtitle: '伞盖树形 · 盆景造型素材', price: 89, featured: false },
  ];

  for (const p of productData) {
    const product = await db.product.create({
      data: {
        slug: p.slug,
        name: p.name,
        subtitle: p.subtitle,
        categoryId: shopCatList[p.catIdx].id,
        speciesId: speciesList[p.speciesIdx].id,
        description: `## 商品说明\n\n${p.name}，由亿园生态农业有限公司苗圃繁育供应。\n\n- 苗木均为实物拍摄（示例占位图待替换为苗圃实拍）\n- 不同规格对应不同苗龄与株高，详见规格说明\n- 支持直播间看苗选购与在线咨询\n\n## 种植建议\n\n上盆后缓苗 1-2 周，放置通风散射光处；缓苗成功后逐步增加光照。详细养护可参考关联的养护文章。`,
        coverUrl: '/images/placeholder-plant.svg',
        priceFrom: p.price,
        originalPriceFrom: Math.round(p.price * 1.2),
        status: 'ON_SALE',
        isRecommended: p.featured,
        salesCount: 0,
        shippingNote: '带土发货，顺丰/中通可选；新疆、西藏等偏远地区运费另议。发货前统一缓苗、根系保湿包装。',
        afterSaleNote: '苗木为活体商品，签收后 48 小时内开箱验货并拍照留存；运输损伤按包赔政策处理，详情咨询客服。',
        plantingAdvice: '收到苗后先缓苗 1-2 周再换盆或地栽，避免强光直射与施肥。',
        seoTitle: `${p.name} - 苗木规格与价格`,
        seoDescription: `${p.name}：${p.subtitle}。多规格可选，苗情透明，支持直播间选购与在线咨询。`,
      },
    });
    await db.productSku.createMany({
      data: [
        { productId: product.id, name: '小苗', spec: '苗高 15-25cm，穴盘/软钵苗', price: p.price, originalPrice: Math.round(p.price * 1.2), stock: 120, sortOrder: 0 },
        { productId: product.id, name: '中苗', spec: '苗高 25-45cm，分枝 1-2 个', price: Math.round(p.price * 2.2), originalPrice: Math.round(p.price * 2.6), stock: 60, sortOrder: 1 },
        { productId: product.id, name: '大苗', spec: '苗高 45cm 以上，树形完整', price: Math.round(p.price * 4.5), originalPrice: Math.round(p.price * 5.4), stock: 15, sortOrder: 2 },
      ],
    });
    await db.productImage.createMany({
      data: [0, 1].map((n) => ({
        productId: product.id,
        url: '/images/placeholder-plant.svg',
        alt: `${p.name} 实拍图（示例占位图）`,
        sortOrder: n,
      })),
    });
  }

  // ========================= 企业页面（示例内容，正式上线前须替换） =========================
  console.log('写入企业页面…');
  const EXAMPLE_MARK = '> 【示例内容】以下为页面结构演示文案，正式上线前请在后台「页面管理」中替换为贵司真实信息。\n\n';
  const pages = [
    {
      slug: 'about',
      title: '关于我们',
      summary: '亿园生态农业有限公司——专注日本枫树繁育与植物文化传播。',
      content: `${EXAMPLE_MARK}## 公司简介\n\n亿园生态农业有限公司是一家专注于观赏植物繁育、推广与销售的生态农业企业，主营日本枫树、组培枫树苗、原生枫树苗等产品，并运营植物爱好者社区「枫友圈」。\n\n## 我们的理念\n\n让每一位植物爱好者都能找到属于自己的绿色世界。\n\n## 主营业务\n\n- 日本枫树品种繁育与销售\n- 组培枫树苗生产与推广\n- 观赏植物品种研发与推广\n- 植物知识内容与社区运营`,
    },
    {
      slug: 'nursery',
      title: '苗圃基地',
      summary: '专业苗圃基地，实景实拍，苗情透明。',
      content: `${EXAMPLE_MARK}## 苗圃概况\n\n公司建有标准化苗圃基地，配备遮阴、喷灌与温控设施，承担日本枫树品种的繁育、驯化与商品苗培育。\n\n## 生产能力\n\n- 组培快繁生产线\n- 穴盘育苗与容器苗培育区\n- 成苗展示与出圃区\n\n> 本页图片请在后台上传苗圃实拍照片替换示例占位图。`,
    },
    {
      slug: 'technology',
      title: '组培技术介绍',
      summary: '植物组织培养快繁技术：品种纯正、供应稳定。',
      content: `${EXAMPLE_MARK}## 什么是植物组织培养\n\n植物组织培养（组培）是利用植物细胞的全能性，在无菌条件下通过培养基快速扩繁种苗的技术。\n\n## 组培苗的优势\n\n1. 品种纯正，保持母本优良性状\n2. 繁殖系数高，供应稳定\n3. 便于脱毒与标准化生产\n\n## 我们的品控\n\n从母株筛选、培养基配方、驯化炼苗到出圃分级，建立完整的质量控制流程。`,
    },
    {
      slug: 'contact',
      title: '联系我们',
      summary: '欢迎咨询品种选购、合作与社区共建。',
      content: `${EXAMPLE_MARK}## 联系方式\n\n- **电话**：请在后台填写\n- **邮箱**：请在后台填写\n- **地址**：请在后台填写\n- **抖音直播间**：请在后台配置直播入口\n\n## 合作咨询\n\n苗圃批发、品种合作、内容共建等事宜，欢迎通过以上方式与我们联系。`,
    },
    {
      slug: 'privacy',
      title: '隐私政策',
      summary: '我们如何收集、使用与保护您的个人信息。',
      content: `${EXAMPLE_MARK}## 信息收集\n\n我们仅收集为提供服务所必需的信息，包括注册账号信息、发布内容与必要的设备日志。\n\n## 信息使用\n\n用于账号管理、内容展示、交易履约与服务改进，未经您同意不会向第三方出售个人信息。\n\n## 信息保护\n\n采取加密存储、访问控制与审计日志等措施保护数据安全。\n\n## 您的权利\n\n您可以随时查询、更正、删除个人信息，或注销账号。\n\n> 本政策为示例模板，正式上线前请结合实际业务与《个人信息保护法》等法规由法务审核定稿。`,
    },
    {
      slug: 'terms',
      title: '用户协议',
      summary: '使用枫友圈服务的条款与规则。',
      content: `${EXAMPLE_MARK}## 服务说明\n\n枫友圈为植物爱好者提供知识分享、社区交流与商品信息服务。\n\n## 用户行为规范\n\n- 尊重原创，禁止抄袭与搬运\n- 禁止发布广告、虚假信息与违法内容\n- 品种鉴定等社区内容仅供参考，不构成专业结论\n\n## 知识产权\n\n用户发布内容的版权归作者所有，授予平台展示与传播的许可。\n\n> 本协议为示例模板，正式上线前请由法务审核定稿。`,
    },
  ];
  for (const p of pages) {
    await db.page.create({
      data: {
        slug: p.slug,
        title: p.title,
        summary: p.summary,
        content: p.content,
        status: 'PUBLISHED',
        seoTitle: `${p.title} - 枫友圈`,
        seoDescription: p.summary,
      },
    });
  }

  console.log('种子初始化完成 ✅');
  console.log('管理员账号：admin@fengyouquan.com / admin123456（请在正式部署后立即修改密码）');
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
