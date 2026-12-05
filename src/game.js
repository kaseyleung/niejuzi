(() => {
  'use strict';

  // ---------------------------------------------------------------------------
  // Constants and tiny helpers
  // ---------------------------------------------------------------------------
  const W = 1080;
  const H = 1920;
  const CV = { width: W, height: H };
  const ROUND_SECONDS = 60;
  const INTRO_SECONDS = 10;
  const INTRO_SPEED = 0.78;
  const INTRO_FIRST_WAVE_MIN = 0.35;
  const INTRO_FIRST_WAVE_MAX = 0.85;
  const INTRO_WAVE_MIN = 1.9;
  const INTRO_WAVE_MAX = 2.8;
  const WAVE_COUNT_MIN = 3;
  const WAVE_COUNT_MAX = 5;
  const LAST_WARNING = 10;
  const COOLDOWN_MS = 180;
  const HAND_LOST_MS = 280;
  const AUTO_PAUSE_HAND_MS = 900;
  const HAND_FIST_ENTER = 0.56;
  const HAND_OPEN_EXIT = 0.72;

  // The four difficulty tracks all share the same +1 orange rule. They differ
  // in pacing, hazard ratio, combo pressure and the score penalty on a durian.
  const DIFFICULTIES = Object.freeze({
    beginner: {
      id: 'beginner', name: '初级', en: 'EASY', tagline: '先抓住节奏',
      description: '橘子更慢、榴莲更少，失误只扣 1 分。',
      waveMin: 1.35, waveMax: 2.25,
      speedStart: 0.92, speedEnd: 1.12,
      durianRatio: 20,
      comboWindow: 4.4, comboBoost: 0.012, comboMax: 0.06,
      penalty: 1, cameraAssist: 1.7
    },
    intermediate: {
      id: 'intermediate', name: '中级', en: 'NORMAL', tagline: '保持手感',
      description: '标准节奏，榴莲约三成，失误扣 3 分。',
      waveMin: 1.05, waveMax: 1.75,
      speedStart: 1.0, speedEnd: 1.3,
      durianRatio: 30,
      comboWindow: 3.2, comboBoost: 0.022, comboMax: 0.12,
      penalty: 3, cameraAssist: 1.52
    },
    advanced: {
      id: 'advanced', name: '高级', en: 'HARD', tagline: '手眼拉满',
      description: '水果更快，榴莲约四成，失误扣 5 分。',
      waveMin: 0.9, waveMax: 1.5,
      speedStart: 1.06, speedEnd: 1.45,
      durianRatio: 40,
      comboWindow: 2.4, comboBoost: 0.032, comboMax: 0.18,
      penalty: 5, cameraAssist: 1.32
    },
    hell: {
      id: 'hell', name: '地狱级', en: 'HELL', tagline: '一直抓，别停',
      description: '快速随机成波，榴莲一半，失误扣 8 分。',
      waveMin: 0.75, waveMax: 1.25,
      speedStart: 1.15, speedEnd: 1.56,
      durianRatio: 50,
      comboWindow: 1.7, comboBoost: 0.045, comboMax: 0.24,
      penalty: 8, cameraAssist: 1.12
    }
  });
  const DIFFICULTY_ORDER = ['beginner', 'intermediate', 'advanced', 'hell'];
  const DEFAULT_DIFFICULTY = 'beginner';

  const STORAGE = {
    leaderboard: 'niejuzi.leaderboard.v1',
    best: 'niejuzi.best.v1',
    settings: 'niejuzi.settings.v1',
    player: 'niejuzi.player.v1',
    tutorial: 'niejuzi.tutorial.v1',
    mascots: 'niejuzi.mascots.v1'
  };

  // ---------------------------------------------------------------------------
  // Mascot costumes and their in-round skills
  // ---------------------------------------------------------------------------
  // Prices and skills follow the client's mascot costume/scoring document.
  // The two capes are free and count toward the classic leaderboard.
  const COSTUME_LIST = [
    {
      id: 'orange_cape', kingdom: 'orange', kingName: '橘子大王',
      name: '红披风', skillId: 'classic', skillName: '经典披风',
      desc: '免费初始装。没有额外技能，成绩计入经典榜。',
      short: '无技能 · 经典榜', price: 0, classic: true,
      image: 'assets/costumes/orange_cape.webp',

      heroImage: 'assets/hero/orange_cape.webp',
      wardrobeImage: 'assets/wardrobe/orange_cape.webp',
    },
    {
      id: 'orange_01', kingdom: 'orange', kingName: '橘子大王',
      name: '果园小农夫', skillId: 'farmer', skillName: '丰收奖',
      desc: '结算得分增加 5%，四舍五入至整数。',
      short: '结算 +5%', price: 40,
      image: 'assets/costumes/orange_01.webp',

      heroImage: 'assets/hero/orange_01.webp',
      wardrobeImage: 'assets/wardrobe/orange_01.webp',
    },
    {
      id: 'orange_02', kingdom: 'orange', kingName: '橘子大王',
      name: '海滩救生员', skillId: 'rescue', skillName: '打捞落橘',
      desc: '在橘子越过最高点、开始下落后抓住它。累计救回 4 颗额外加 1 分，每局最多加 4 分。',
      short: '下落救橘 · 每 4 颗 +1', price: 75,
      image: 'assets/costumes/orange_02.webp',

      heroImage: 'assets/hero/orange_02.webp',
      wardrobeImage: 'assets/wardrobe/orange_02.webp',
    },
    {
      id: 'orange_03', kingdom: 'orange', kingName: '橘子大王',
      name: '王牌棒球手', skillId: 'multi', skillName: '二垒安打',
      desc: '一次握拳或点击同时抓中至少 2 颗橘子，这次抓取额外加 1 分。每局最多加 5 分。',
      short: '一次多抓 +1 · 最多 +5', price: 120,
      image: 'assets/costumes/orange_03.webp',

      heroImage: 'assets/hero/orange_03.webp',
      wardrobeImage: 'assets/wardrobe/orange_03.webp',
    },
    {
      id: 'orange_04', kingdom: 'orange', kingName: '橘子大王',
      name: '鲜榨橘汁店长', skillId: 'juice', skillName: '满瓶出单',
      desc: '累计抓满 6 颗橘子就榨好一瓶橘汁，每瓶额外加 1 分。每局最多出 6 瓶。',
      short: '每 6 颗 +1 · 最多 6 瓶', price: 180,
      image: 'assets/costumes/orange_04.webp',

      heroImage: 'assets/hero/orange_04.webp',
      wardrobeImage: 'assets/wardrobe/orange_04.webp',
    },
    {
      id: 'orange_05', kingdom: 'orange', kingName: '橘子大王',
      name: '皇家船长', skillId: 'captain', skillName: '领航首捞',
      desc: '热身结束后，每波第一次成功抓到橘子时额外加 1 分。每局最多加 8 分。',
      short: '每波首抓 +1 · 最多 +8', price: 260,
      image: 'assets/costumes/orange_05.webp',

      heroImage: 'assets/hero/orange_05.webp',
      wardrobeImage: 'assets/wardrobe/orange_05.webp',
    },
    {
      id: 'orange_06', kingdom: 'orange', kingName: '橘子大王',
      name: '发条技师', skillId: 'combo', skillName: '连击上弦',
      desc: '当前难度的连击允许间隔延长 0.8 秒。同一段连击每达到 6 的倍数（6、12、18 次等）额外加 2 分，每局最多加 10 分。',
      short: '连击窗口 +0.8s · 每 6 连 +2', price: 360,
      image: 'assets/costumes/orange_06.webp',

      heroImage: 'assets/hero/orange_06.webp',
      wardrobeImage: 'assets/wardrobe/orange_06.webp',
    },
    {
      id: 'orange_07', kingdom: 'orange', kingName: '橘子大王',
      name: '月光邮差', skillId: 'mail', skillName: '月夜派件',
      desc: '累计抓到第 8、16、24 颗橘子时，三封信分别奖励 2、3、4 分。此后每再抓满 8 颗，送达一封加急件，加 3 分。',
      short: '8/16/24 颗送信 · 之后每 8 颗 +3', price: 480,
      image: 'assets/costumes/orange_07.webp',

      heroImage: 'assets/hero/orange_07.webp',
      wardrobeImage: 'assets/wardrobe/orange_07.webp',
    },
    {
      id: 'orange_08', kingdom: 'orange', kingName: '橘子大王',
      name: '闪耀迪斯科舞王', skillId: 'disco', skillName: '全场聚光',
      desc: '累计抓满 5 颗橘子，灯球亮起，接下来 4 颗橘子每颗得 2 分。第 4 颗抓完灯灭，重新攒 5 颗开灯。',
      short: '每 5 颗开灯 · 4 颗双倍', price: 600,
      image: 'assets/costumes/orange_08.webp',

      heroImage: 'assets/hero/orange_08.webp',
      wardrobeImage: 'assets/wardrobe/orange_08.webp',
    },
    {
      id: 'durian_cape', kingdom: 'durian', kingName: '榴莲大王',
      name: '紫披风', skillId: 'classic', skillName: '经典披风',
      desc: '免费初始装。没有额外技能，成绩计入经典榜。',
      short: '无技能 · 经典榜', price: 0, classic: true,
      image: 'assets/costumes/durian_cape.webp',

      heroImage: 'assets/hero/durian_cape.webp',
      wardrobeImage: 'assets/wardrobe/durian_cape.webp',
    },
    {
      id: 'durian_01', kingdom: 'durian', kingName: '榴莲大王',
      name: '港口指挥员', skillId: 'warning', skillName: '前方有刺',
      desc: '热身结束后，前 3 波含榴莲的水果出现前，指挥员提前 0.8 秒亮起警示灯。',
      short: '前 3 波榴莲预警 0.8s', price: 40,
      image: 'assets/costumes/durian_01.webp',

      heroImage: 'assets/hero/durian_01.webp',
      wardrobeImage: 'assets/wardrobe/durian_01.webp',
    },
    {
      id: 'durian_02', kingdom: 'durian', kingName: '榴莲大王',
      name: '黄牌裁判', skillId: 'lenient', skillName: '从轻判罚',
      desc: '误抓榴莲时少扣 2 分，最低扣 0 分，本局随即结束。例如中级扣 1 分，地狱级扣 6 分。',
      short: '榴莲惩罚 -2 · 最低 0', price: 75,
      image: 'assets/costumes/durian_02.webp',

      heroImage: 'assets/hero/durian_02.webp',
      wardrobeImage: 'assets/wardrobe/durian_02.webp',
    },
    {
      id: 'durian_03', kingdom: 'durian', kingName: '榴莲大王',
      name: '寻宝海盗', skillId: 'treasure', skillName: '险中夺宝',
      desc: '在橘子与榴莲同现的一波中，抓到至少 1 颗橘子，并让该波全部榴莲安全落下，获得 1 枚金币，加 1 分。每局最多 5 枚。',
      short: '混合波全躲榴莲 +1 · 最多 5', price: 120,
      image: 'assets/costumes/durian_03.webp',

      heroImage: 'assets/hero/durian_03.webp',
      wardrobeImage: 'assets/wardrobe/durian_03.webp',
    },
    {
      id: 'durian_04', kingdom: 'durian', kingName: '榴莲大王',
      name: '夜巡警长', skillId: 'scan', skillName: '手电探雷',
      desc: '手掌或光标的抓取范围内出现榴莲时，抓取圈立即显示黄黑警戒纹。移开后恢复，全局生效。',
      short: '抓取圈内榴莲警戒', price: 180,
      image: 'assets/costumes/durian_04.webp',

      heroImage: 'assets/hero/durian_04.webp',
      wardrobeImage: 'assets/wardrobe/durian_04.webp',
    },
    {
      id: 'durian_05', kingdom: 'durian', kingName: '榴莲大王',
      name: '爆米花摊主', skillId: 'popcorn', skillName: '嘭！变爆米花',
      desc: '每累计抓满 8 颗橘子，下一波含榴莲的水果中就有 1 颗榴莲变为爆米花桶。抓到一桶得 3 分，每局最多变 3 桶。',
      short: '每 8 颗预备爆米花 · 抓桶 +3', price: 260,
      image: 'assets/costumes/durian_05.webp',

      heroImage: 'assets/hero/durian_05.webp',
      wardrobeImage: 'assets/wardrobe/durian_05.webp',
    },
    {
      id: 'durian_06', kingdom: 'durian', kingName: '榴莲大王',
      name: '铁壁守门员', skillId: 'save', skillName: '关键扑救',
      desc: '抓满 10 颗橘子后获得一次扑救。下一次误抓榴莲时按难度扣分，玩家可以继续游戏。每局限 1 次。',
      short: '10 颗后扑救 1 次', price: 360,
      image: 'assets/costumes/durian_06.webp',

      heroImage: 'assets/hero/durian_06.webp',
      wardrobeImage: 'assets/wardrobe/durian_06.webp',
    },
    {
      id: 'durian_07', kingdom: 'durian', kingName: '榴莲大王',
      name: '闪电法师', skillId: 'lightning', skillName: '点刺成橘',
      desc: '开局自带一道闪电。首次误抓榴莲时，该次抓中的所有榴莲变为橘子，每颗得 1 分，玩家继续游戏。每局限 1 次。',
      short: '首次榴莲变橘 · 1 次', price: 480,
      image: 'assets/costumes/durian_07.webp',

      heroImage: 'assets/hero/durian_07.webp',
      wardrobeImage: 'assets/wardrobe/durian_07.webp',
    },
    {
      id: 'durian_08', kingdom: 'durian', kingName: '榴莲大王',
      name: '摇滚鼓王', skillId: 'shield', skillName: '重鼓护场',
      desc: '开局自带 1 面鼓盾，累计抓满 20 颗橘子再得 1 面。每面抵消一次误抓，免扣分、免出局。两面可同时保留，每局最多救场 2 次。',
      short: '2 面鼓盾免罚 · 每局最多 2 次', price: 600,
      image: 'assets/costumes/durian_08.webp',

      heroImage: 'assets/hero/durian_08.webp',
      wardrobeImage: 'assets/wardrobe/durian_08.webp',
    }
  ];
  const COSTUMES = Object.fromEntries(COSTUME_LIST.map((costume) => [costume.id, costume]));
  const COSTUME_KINGDOMS = {
    orange: { name: '橘子大王', en: 'ORANGE KING', accent: '#e2873d', soft: '#f7d8b6' },
    durian: { name: '榴莲大王', en: 'DURIAN KING', accent: '#7c895d', soft: '#e8eddf' }
  };
  const DEFAULT_COSTUME = 'orange_cape';
  const BASE_COSTUME_BY_KINGDOM = { orange: 'orange_cape', durian: 'durian_cape' };


  // ---------------------------------------------------------------------------
  // Achievement layer: 27 goals evaluated from run/profile data only.
  // The achievement rewards are paid into the same points wallet used by the
  // wardrobe, so the two systems share one economy and one profile file.
  // ---------------------------------------------------------------------------
  const ACHIEVEMENT_CATEGORIES = {
    performance: '通关表现',
    collection: '收集解锁',
    dress: '装扮搭配',
    repeat: '重复挑战',
    hidden: '隐藏彩蛋'
  };
  const ACHIEVEMENTS = [
    { id: 'ach_a1_first_pick', code: 'A1', name: '初摘', category: 'performance', reward: 50,
      desc: '单局最终得分达到 20 分。', check: (c) => Boolean(c.record && c.record.score >= 20) },
    { id: 'ach_a2_fast_hand', code: 'A2', name: '手快有', category: 'performance', reward: 80,
      desc: '单局最终得分达到 40 分。', check: (c) => Boolean(c.record && c.record.score >= 40) },
    { id: 'ach_a3_orchard_owner', code: 'A3', name: '果园主', category: 'performance', reward: 150,
      desc: '单局最终得分达到 65 分。', check: (c) => Boolean(c.record && c.record.score >= 65) },
    { id: 'ach_a4_orange_god', code: 'A4', name: '快手橘神', category: 'performance', reward: 300,
      desc: '单局最终得分达到 90 分。', check: (c) => Boolean(c.record && c.record.score >= 90) },
    { id: 'ach_a5_steady_orange', code: 'A5', name: '稳如老橘', category: 'performance', reward: 80,
      desc: '以时间结束完成一局，且本局没有抓过榴莲。',
      check: (c) => Boolean(c.record && c.record.reason === 'time' && (c.run ? c.run.durianHits : 0) === 0) },
    { id: 'ach_a6_speed_pick', code: 'A6', name: '极速摘果', category: 'performance', reward: 120,
      desc: '单局在速度倍率达到 1.5 的时段内累计抓到至少 12 颗橘子。',
      check: (c) => Boolean(c.run && c.run.lateSpeedPicks >= 12) },
    { id: 'ach_b1_thousand_oranges', code: 'B1', name: '千橘斩', category: 'collection', reward: 200,
      desc: '累计捏橘数达到 1000。', progressKey: 'oranges',
      check: (c) => c.stats.orangeTotal >= 1000 },
    { id: 'ach_b2_grand_harvest', code: 'B2', name: '万果丰年', category: 'collection', reward: 400,
      desc: '累计最终得分达到 10000。', progressKey: 'score',
      check: (c) => c.stats.scoreTotal >= 10000 },
    { id: 'ach_b3_common_collection', code: 'B3', name: '布衣加身', category: 'collection', reward: 100,
      desc: '拥有至少 4 套技能服装。', progressKey: 'owned4',
      check: (c) => ownedKingdomCount(c.profile, null) >= 4 },
    { id: 'ach_b4_orange_crown', code: 'B4', name: '橘子大王·加冕', category: 'collection', reward: 300,
      desc: '集齐橘子大王 8 套技能服装。', progressKey: 'orangeSkins',
      check: (c) => ownedKingdomCount(c.profile, 'orange') >= 8 },
    { id: 'ach_b5_durian_crown', code: 'B5', name: '榴莲大王·加冕', category: 'collection', reward: 300,
      desc: '集齐榴莲大王 8 套技能服装。', progressKey: 'durianSkins',
      check: (c) => ownedKingdomCount(c.profile, 'durian') >= 8 },
    { id: 'ach_b6_united_orchard', code: 'B6', name: '一统果林', category: 'collection', reward: 500,
      desc: '同时集齐橘子大王与榴莲大王各 8 套技能服装。', progressKey: 'bothSkins',
      check: (c) => ownedKingdomCount(c.profile, 'orange') >= 8 && ownedKingdomCount(c.profile, 'durian') >= 8 },
    { id: 'ach_c1_first_outfit', code: 'C1', name: '初试新装', category: 'dress', reward: 50,
      desc: '第一次穿非初始披风完成一局。',
      check: (c) => Boolean(c.run && c.run.costume && !c.run.costume.classic) },
    { id: 'ach_c2_full_outfit', code: 'C2', name: '全身行头', category: 'dress', reward: 100,
      desc: '穿一套售价 260 积分或以上的服装完成一局。',
      check: (c) => Boolean(c.run && c.run.costume && !c.run.costume.classic && c.run.costume.price >= 260) },
    { id: 'ach_c3_two_kingdoms', code: 'C3', name: '两国邦交', category: 'dress', reward: 150,
      desc: '分别用橘子大王和榴莲大王完成至少一局。', progressKey: 'kingdoms',
      check: (c) => c.stats.orangeRuns > 0 && c.stats.durianRuns > 0 },
    { id: 'ach_c4_dress_change', code: 'C4', name: '换装常客', category: 'dress', reward: 80,
      desc: '累计更换服装 20 次。', progressKey: 'dressChanges',
      check: (c) => c.stats.dressChangeCount >= 20 },
    { id: 'ach_c5_signature_look', code: 'C5', name: '本命装', category: 'dress', reward: 150,
      desc: '同一套服装连续完成 10 个有效局。', progressKey: 'lookStreak',
      check: (c) => c.stats.sameLookStreak >= 10 },
    { id: 'ach_d1_play_again', code: 'D1', name: '再来一局', category: 'repeat', reward: 80,
      desc: '累计完成 10 个有效局。', progressKey: 'rounds10',
      check: (c) => c.stats.roundsTotal >= 10 },
    { id: 'ach_d2_hundred_rounds', code: 'D2', name: '百局老橘', category: 'repeat', reward: 300,
      desc: '累计完成 100 个有效局。', progressKey: 'rounds100',
      check: (c) => c.stats.roundsTotal >= 100 },
    { id: 'ach_d3_record', code: 'D3', name: '超越昨天', category: 'repeat', reward: 100,
      desc: '已有个人最佳后，用一局严格更高的最终得分刷新它。',
      check: (c) => Boolean(c.run && c.run.realNewRecord) },
    { id: 'ach_d4_steady_three', code: 'D4', name: '三连稳手', category: 'repeat', reward: 100,
      desc: '连续 3 个有效局以时间结束，且都没有抓到榴莲。', progressKey: 'timeStreak',
      check: (c) => c.stats.timeEndStreak >= 3 },
    { id: 'ach_d5_daily_week', code: 'D5', name: '每日果园打卡', category: 'repeat', reward: 200,
      desc: '连续 7 个自然日每天至少完成 1 个有效局。', progressKey: 'dayStreak',
      check: (c) => c.stats.dayStreak >= 7 },
    { id: 'ach_e1_durian_brave', code: 'E1', name: '以身试榴', category: 'hidden', hidden: true, reward: 60,
      desc: '跨有效局累计抓到 3 次榴莲。', progressKey: 'durianHits',
      check: (c) => c.stats.durianHits >= 3 },
    { id: 'ach_e2_two_hands', code: 'E2', name: '双手齐飞', category: 'hidden', hidden: true, reward: 100,
      desc: '单局两只手各自完成至少 1 次有效抓取，且双手合计抓中至少 4 颗橘子。',
      check: (c) => Boolean(c.run && c.run.handGrabCount && c.run.handGrabCount[0] > 0 && c.run.handGrabCount[1] > 0 && (c.run.handGrabCount[0] + c.run.handGrabCount[1]) >= 4) },
    { id: 'ach_e3_intro_idle', code: 'E3', name: '开局禅意', category: 'hidden', hidden: true, reward: 60,
      desc: '10 秒热身期内不抓任何橘子，并完成本局。',
      check: (c) => Boolean(c.run && c.run.introOrangeCount === 0) },
    { id: 'ach_e4_touch_master', code: 'E4', name: '触屏达人', category: 'hidden', hidden: true, reward: 100,
      desc: '屏幕模式单局最终得分达到 30。',
      check: (c) => Boolean(c.run && c.record && c.record.mode === 'screen' && c.record.score >= 30) },
    { id: 'ach_e5_king_gift', code: 'E5', name: '大王的馈赠', category: 'hidden', hidden: true, reward: 300,
      desc: '在双王加冕后，进入衣橱，5 秒内连续点击榴莲大王的基础披风 3 次。',
      check: () => false }
  ];
  const ACHIEVEMENT_IDS = new Set(ACHIEVEMENTS.map((a) => a.id));
  const ACHIEVEMENT_BY_ID = Object.fromEntries(ACHIEVEMENTS.map((a) => [a.id, a]));

  function ownedKingdomCount(profile, kingdom) {
    if (!profile || !Array.isArray(profile.owned)) return 0;
    return COSTUME_LIST.filter((costume) => {
      if (costume.classic) return false;
      if (kingdom && costume.kingdom !== kingdom) return false;
      return profile.owned.includes(costume.id);
    }).length;
  }

  function defaultAchievementStats() {
    return {
      roundsTotal: 0, orangeTotal: 0, scoreTotal: 0, durianHits: 0,
      timeEndStreak: 0, sameLookStreak: 0, lastLook: null,
      orangeRuns: 0, durianRuns: 0, dayStreak: 0, lastPlayDay: null,
      dressChangeCount: 0
    };
  }

  function normalizeAchievementStats(input) {
    const base = defaultAchievementStats();
    if (!input || typeof input !== 'object') return base;
    const num = (key) => Math.max(0, Math.floor(safeNumber(input[key], 0)));
    return {
      roundsTotal: num('roundsTotal'),
      orangeTotal: num('orangeTotal'),
      scoreTotal: num('scoreTotal'),
      durianHits: num('durianHits'),
      timeEndStreak: num('timeEndStreak'),
      sameLookStreak: num('sameLookStreak'),
      lastLook: COSTUMES[input.lastLook] ? input.lastLook : null,
      orangeRuns: num('orangeRuns'),
      durianRuns: num('durianRuns'),
      dayStreak: num('dayStreak'),
      lastPlayDay: /^\d{4}-\d{2}-\d{2}$/.test(String(input.lastPlayDay || '')) ? input.lastPlayDay : null,
      dressChangeCount: num('dressChangeCount')
    };
  }

  function normalizeAchievementState(input) {
    const unlocked = {};
    const claimed = {};
    if (input && input.unlocked && typeof input.unlocked === 'object') {
      Object.keys(input.unlocked).forEach((id) => {
        if (ACHIEVEMENT_IDS.has(id)) unlocked[id] = typeof input.unlocked[id] === 'string' ? input.unlocked[id] : new Date().toISOString();
      });
    }
    if (input && input.claimed && typeof input.claimed === 'object') {
      Object.keys(input.claimed).forEach((id) => {
        if (unlocked[id]) claimed[id] = typeof input.claimed[id] === 'string' ? input.claimed[id] : new Date().toISOString();
      });
    }
    return { unlocked, claimed };
  }

  const AUDIO_URLS = {
    bgm: 'assets/audio/bgm.mp3',
    failure: 'assets/audio/failure.mp3',
    cheer: 'assets/audio/victory-cheer.mp3',
    orangeBurst: 'assets/audio/orange-burst.mp3'
  };

  const FONT = '"Fusion Pixel", "PingFang SC", monospace';
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const clamp = (n, min, max) => Math.max(min, Math.min(max, n));
  const rand = (min, max) => min + Math.random() * (max - min);
  const randInt = (min, max) => Math.floor(rand(min, max + 1));
  const lerp = (a, b, t) => a + (b - a) * t;
  const now = () => performance.now();
  const uid = () => {
    if (window.crypto && typeof window.crypto.randomUUID === 'function') return window.crypto.randomUUID();
    return `run_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`;
  };
  const codepoints = (str) => Array.from(String(str));

  function readJSON(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (err) {
      return fallback;
    }
  }
  function writeJSON(key, value) {
    try {
      localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      console.warn('NieJuzi storage failed:', key, err);
      return false;
    }
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function fmtClock(seconds) {
    const total = Math.max(0, Math.ceil(seconds));
    return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
  }
  function fmtDate(iso) {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return '—';
    return `${pad2(d.getMonth() + 1)}.${pad2(d.getDate())} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  }
  function safeNumber(value, fallback = 0) {
    const n = Number(value);
    return Number.isFinite(n) ? n : fallback;
  }
  function haptic(pattern) {
    if (settings.reduceMotion) return;
    try {
      if (typeof navigator.vibrate === 'function') navigator.vibrate(pattern);
    } catch (err) { /* unsupported */ }
  }
  function difficultyConfig(id = settings.difficulty) {
    return DIFFICULTIES[id] || DIFFICULTIES[DEFAULT_DIFFICULTY];
  }

  // ---------------------------------------------------------------------------
  // Persistent state
  // ---------------------------------------------------------------------------
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const savedSettings = readJSON(STORAGE.settings, {});
  const settings = {
    music: savedSettings.music !== false,
    sfx: savedSettings.sfx !== false,
    reduceMotion: typeof savedSettings.reduceMotion === 'boolean' ? savedSettings.reduceMotion : prefersReducedMotion,
    cameraPreview: savedSettings.cameraPreview !== false,
    cameraBackground: savedSettings.cameraBackground === true,
    difficulty: DIFFICULTIES[savedSettings.difficulty] ? savedSettings.difficulty : DEFAULT_DIFFICULTY
  };
  const savedPlayer = readJSON(STORAGE.player, {});
  const player = {
    playerId: typeof savedPlayer.playerId === 'string' && savedPlayer.playerId ? savedPlayer.playerId : uid(),
    nickname: normalizeNickname(savedPlayer.nickname || '橘子玩家')
  };
  if (!savedPlayer.playerId) writeJSON(STORAGE.player, player);

  function normalizeMascots(input) {
    const owned = new Set(['orange_cape', 'durian_cape']);
    if (input && Array.isArray(input.owned)) {
      input.owned.forEach((id) => { if (COSTUMES[id]) owned.add(id); });
    }
    const candidate = input && COSTUMES[input.selected] && owned.has(input.selected)
      ? input.selected
      : DEFAULT_COSTUME;
    const storedByKingdom = input && input.selectedByKingdom && typeof input.selectedByKingdom === 'object'
      ? input.selectedByKingdom
      : {};
    const selectedByKingdom = {};
    Object.entries(BASE_COSTUME_BY_KINGDOM).forEach(([kingdom, baseId]) => {
      const stored = storedByKingdom[kingdom];
      selectedByKingdom[kingdom] = COSTUMES[stored] && COSTUMES[stored].kingdom === kingdom && owned.has(stored)
        ? stored
        : baseId;
    });
    // The current outfit is always the source of truth for its kingdom.
    selectedByKingdom[COSTUMES[candidate].kingdom] = candidate;
    return {
      points: Math.max(0, Math.min(999999999, Math.floor(safeNumber(input && input.points, 0)))),
      owned: Array.from(owned),
      selected: candidate,
      selectedByKingdom,
      lastRunId: input && typeof input.lastRunId === 'string' ? input.lastRunId : null,
      stats: normalizeAchievementStats(input && input.stats),
      achievements: normalizeAchievementState(input && input.achievements)
    };
  }
  let mascots = normalizeMascots(readJSON(STORAGE.mascots, null));
  const persistMascots = (next) => {
    const normalized = normalizeMascots(next);
    if (!writeJSON(STORAGE.mascots, normalized)) return false;
    mascots = normalized;
    return true;
  };
  function currentCostume() {
    return COSTUMES[mascots.selected] || COSTUMES[DEFAULT_COSTUME];
  }
  function isCostumeOwned(id) {
    return mascots.owned.includes(id);
  }
  function lastCostumeForKingdom(kingdom) {
    const stored = mascots.selectedByKingdom && mascots.selectedByKingdom[kingdom];
    if (COSTUMES[stored] && COSTUMES[stored].kingdom === kingdom && isCostumeOwned(stored)) return stored;
    const base = BASE_COSTUME_BY_KINGDOM[kingdom];
    return isCostumeOwned(base) ? base : DEFAULT_COSTUME;
  }
  function costumeHeroImage(costume) {
    return (costume && costume.heroImage) || 'assets/hero/orange_cape.webp';
  }
  function costumeWardrobeImage(costume) {
    return (costume && costume.wardrobeImage) || (costume && costume.image) || '';
  }


  function isAchievementUnlocked(id) {
    return Boolean(mascots.achievements && mascots.achievements.unlocked[id]);
  }
  function isAchievementClaimed(id) {
    return Boolean(mascots.achievements && mascots.achievements.claimed[id]);
  }
  function achievementById(id) {
    return ACHIEVEMENT_BY_ID[id] || null;
  }
  function claimableAchievementIds() {
    return ACHIEVEMENTS
      .filter((a) => isAchievementUnlocked(a.id) && !isAchievementClaimed(a.id))
      .map((a) => a.id);
  }
  function unlockedAchievementCount() {
    return ACHIEVEMENTS.filter((a) => isAchievementUnlocked(a.id)).length;
  }
  function achievementPointsUnclaimed() {
    return claimableAchievementIds().reduce((sum, id) => sum + (ACHIEVEMENT_BY_ID[id] ? ACHIEVEMENT_BY_ID[id].reward : 0), 0);
  }

  function achievementDayKey(date = new Date()) {
    const d = new Date(date);
    if (Number.isNaN(d.getTime())) return '';
    // The daily streak follows the local 04:00 day boundary used by the
    // achievement spec, so a late-night session belongs to the previous day.
    if (d.getHours() < 4) d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  }
  function dayKeyNumber(key) {
    const [y, m, d] = String(key || '').split('-').map(Number);
    if (!y || !m || !d) return null;
    return Date.UTC(y, m - 1, d) / 86400000;
  }

  function updateAchievementStats(statsInput, runArg, record) {
    const stats = normalizeAchievementStats(statsInput);
    stats.roundsTotal += 1;
    stats.orangeTotal += Math.max(0, Math.floor(runArg.orangeTotal || 0));
    stats.scoreTotal += Math.max(0, Math.floor(record.score || 0));
    stats.durianHits += Math.max(0, Math.floor(runArg.durianHits || 0));
    stats.timeEndStreak = record.reason === 'time' && (runArg.durianHits || 0) === 0
      ? stats.timeEndStreak + 1
      : 0;
    if (runArg.costume) {
      if (runArg.costume.kingdom === 'orange') stats.orangeRuns += 1;
      else if (runArg.costume.kingdom === 'durian') stats.durianRuns += 1;
    }
    stats.sameLookStreak = stats.lastLook && stats.lastLook === runArg.costumeId
      ? stats.sameLookStreak + 1
      : 1;
    stats.lastLook = runArg.costumeId || null;
    const day = achievementDayKey(record.endedAt || new Date());
    if (day && stats.lastPlayDay !== day) {
      const previous = dayKeyNumber(stats.lastPlayDay);
      const current = dayKeyNumber(day);
      stats.dayStreak = previous !== null && current !== null && current - previous === 1
        ? stats.dayStreak + 1
        : 1;
      stats.lastPlayDay = day;
    }
    return stats;
  }

  function evaluateUnlockedAchievements(baseProfile, context) {
    const achievements = {
      unlocked: { ...(baseProfile.achievements ? baseProfile.achievements.unlocked : {}) },
      claimed: { ...(baseProfile.achievements ? baseProfile.achievements.claimed : {}) }
    };
    const newly = [];
    ACHIEVEMENTS.forEach((achievement) => {
      if (achievements.unlocked[achievement.id]) return;
      if (achievement.id === 'ach_e5_king_gift') return;
      let passed = false;
      try {
        passed = Boolean(achievement.check({ ...context, profile: baseProfile }));
      } catch (err) {
        console.warn('Achievement check failed:', achievement.id, err);
      }
      if (passed) {
        achievements.unlocked[achievement.id] = new Date().toISOString();
        newly.push(achievement.id);
      }
    });
    return {
      profile: { ...baseProfile, achievements },
      newly
    };
  }

  function refreshProfileAchievements(options = {}) {
    const context = {
      run: null,
      record: null,
      stats: mascots.stats,
      profile: mascots
    };
    const result = evaluateUnlockedAchievements(mascots, context);
    if (!result.newly.length) return [];
    if (!persistMascots(result.profile)) return [];
    updateAchievementBadges();
    if (app.screen === 'achievements') renderAchievementsScreen();
    if (options.announce && result.newly.length) {
      const first = ACHIEVEMENT_BY_ID[result.newly[0]];
      toast(`成就解锁：${first ? first.name : '新成就'}`);
      audio.button();
    }
    return result.newly;
  }

  function unlockAchievementById(id, options = {}) {
    if (!ACHIEVEMENT_IDS.has(id) || isAchievementUnlocked(id)) return false;
    const achievements = {
      unlocked: { ...mascots.achievements.unlocked, [id]: new Date().toISOString() },
      claimed: { ...mascots.achievements.claimed }
    };
    if (!persistMascots({ ...mascots, achievements })) return false;
    updateAchievementBadges();
    if (app.screen === 'achievements') renderAchievementsScreen();
    if (app.screen === 'result') renderResultAchievements();
    if (options.announce !== false) {
      const a = ACHIEVEMENT_BY_ID[id];
      toast(`隐藏成就解锁：${a ? a.name : '新成就'}`);
      audio.button();
    }
    return true;
  }

  function claimAchievementIds(ids) {
    const unique = Array.from(new Set(Array.isArray(ids) ? ids : [ids]));
    const valid = unique.filter((id) => ACHIEVEMENT_IDS.has(id) && isAchievementUnlocked(id) && !isAchievementClaimed(id));
    if (!valid.length) return 0;
    const amount = valid.reduce((sum, id) => sum + (ACHIEVEMENT_BY_ID[id].reward || 0), 0);
    const claimed = { ...mascots.achievements.claimed };
    const stamp = new Date().toISOString();
    valid.forEach((id) => { claimed[id] = stamp; });
    const next = {
      ...mascots,
      points: mascots.points + amount,
      achievements: { ...mascots.achievements, claimed }
    };
    if (!persistMascots(next)) {
      toast('成就积分没有保存成功，请检查浏览器存储权限');
      audio.error();
      return 0;
    }
    updateWalletUI();
    updateHomeUI();
    updateAchievementBadges();
    if (els.resultWallet) els.resultWallet.textContent = String(mascots.points);
    if (app.screen === 'achievements') renderAchievementsScreen();
    if (app.screen === 'result') renderResultAchievements();
    audio.button();
    toast(`领取成就积分 +${amount}`);
    return amount;
  }

  function claimAllAchievements() {
    return claimAchievementIds(claimableAchievementIds());
  }

  const bestRecord = normalizeBest(readJSON(STORAGE.best, null));
  const store = {
    records: normalizeRecords(readJSON(STORAGE.leaderboard, [])),
    best: bestRecord,
    tutorialSeen: (() => {
      try { return localStorage.getItem(STORAGE.tutorial) === '1'; } catch (err) { return false; }
    })()
  };

  function normalizeNickname(value) {
    const clean = String(value || '').replace(/[\r\n\t]/g, ' ').trim();
    const chars = codepoints(clean).slice(0, 12).join('').trim();
    return chars || '橘子玩家';
  }

  function normalizeRecords(input) {
    if (!Array.isArray(input)) return [];
    return input
      .filter((r) => r && typeof r === 'object' && typeof r.runId === 'string')
      .map((r) => {
        const legacyCostume = COSTUMES[r.costumeId] || COSTUMES[DEFAULT_COSTUME];
        const board = r.board === 'mascot' || (!r.board && !legacyCostume.classic) ? 'mascot' : 'classic';
        return {
          runId: r.runId,
          nickname: normalizeNickname(r.nickname || '橘子玩家'),
          score: Math.max(0, Math.floor(safeNumber(r.score, 0))),
          reason: r.reason === 'durian' ? 'durian' : 'time',
          mode: r.mode === 'camera' ? 'camera' : 'screen',
          difficulty: DIFFICULTIES[r.difficulty] ? r.difficulty : DEFAULT_DIFFICULTY,
          board,
          costumeId: legacyCostume.id,
          costumeName: legacyCostume.name,
          kingdom: legacyCostume.kingdom,
          pointsEarned: Math.max(0, Math.floor(safeNumber(r.pointsEarned, r.score))),
          skillBonus: Math.max(0, Math.floor(safeNumber(r.skillBonus, 0))),
          endedAt: Number.isFinite(new Date(r.endedAt).getTime()) ? r.endedAt : new Date().toISOString()
        };
      })
      .sort(sortRecords);
  }
  function normalizeBest(input) {
    if (!input || typeof input !== 'object') return null;
    const score = Math.max(0, Math.floor(safeNumber(input.score, -1)));
    if (score < 0) return null;
    return {
      runId: typeof input.runId === 'string' ? input.runId : '',
      score,
      endedAt: Number.isFinite(new Date(input.endedAt).getTime()) ? input.endedAt : new Date().toISOString()
    };
  }
  function sortRecords(a, b) {
    return b.score - a.score || new Date(a.endedAt).getTime() - new Date(b.endedAt).getTime();
  }

  // ---------------------------------------------------------------------------
  // Assets
  // ---------------------------------------------------------------------------
  const spriteSources = {
    orange: 'assets/orange.png',
    durian: 'assets/durian.png',
    burst: 'assets/orange-burst-vivid.png',
    splashOrange: 'assets/splat-orange.png'
  };
  const sprites = {};
  function preloadSprites() {
    Object.entries(spriteSources).forEach(([key, src]) => {
      const img = new Image();
      img.decoding = 'async';
      img.onload = () => { sprites[key] = img; };
      img.onerror = () => { console.warn('NieJuzi asset failed:', src); };
      img.src = src;
    });
  }

  // ---------------------------------------------------------------------------
  // Sound: embedded background/failure/cheer/burst samples plus synthesized feedback.
  // ---------------------------------------------------------------------------
  class SoundEngine {
    constructor() {
      this.ctx = null;
      this.master = null;
      this.musicGain = null;
      this.sfxGain = null;
      this.muted = false;
      this.musicEnabled = settings.music;
      this.sfxEnabled = settings.sfx;
      this.musicPlaying = false;
      this.scheduler = null;
      this.step = 0;
      this.nextNoteTime = 0;
      this.noiseBuffer = null;
      this.musicLevel = 0.48;
      this.buffers = { bgm: null, failure: null, cheer: null, orangeBurst: null };
      this.bgmBuffer = null;
      this.failureBuffer = null;
      this.cheerBuffer = null;
      this.orangeBurstBuffer = null;
      this.orangeBurstSource = null;
      this.lastOrangeBurstAt = -1;
      this.orangeBurstPlays = 0;
      this.assetPromise = null;
      this.assetsFailed = false;
      this.musicWanted = false;
      this.bgmSource = null;
      this.bgmStartAt = 0;
      this.bgmStartOffset = 0;
      this.bgmOffset = 0;
      this.failSource = null;
      this.cheerSource = null;
      this.pressFlip = false;
    }

    init() {
      if (this.ctx) {
        if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
        return;
      }
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      try {
        this.ctx = new Ctx();
        this.master = this.ctx.createGain();
        this.master.gain.value = this.muted ? 0 : 0.88;
        this.master.connect(this.ctx.destination);
        this.musicGain = this.ctx.createGain();
        this.musicGain.gain.value = 0.0001;
        this.musicGain.connect(this.master);
        this.sfxGain = this.ctx.createGain();
        this.sfxGain.gain.value = 0.92;
        this.sfxGain.connect(this.master);
        this.makeNoiseBuffer();
        this.loadAudioAssets();
      } catch (err) {
        this.ctx = null;
      }
    }

    makeNoiseBuffer() {
      const length = this.ctx.sampleRate;
      const buffer = this.ctx.createBuffer(1, length, this.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < length; i += 1) data[i] = Math.random() * 2 - 1;
      this.noiseBuffer = buffer;
    }

    ensure() { this.init(); }

    decodeAsset(data) {
      return new Promise((resolve, reject) => {
        let settled = false;
        const done = (buffer) => { if (!settled) { settled = true; resolve(buffer); } };
        const fail = (err) => { if (!settled) { settled = true; reject(err); } };
        try {
          const result = this.ctx.decodeAudioData(data, done, fail);
          if (result && typeof result.then === 'function') result.then(done, fail);
        } catch (err) {
          fail(err);
        }
      });
    }

    loadAudioAssets() {
      if (!this.ctx) return null;
      if (this.assetPromise) return this.assetPromise;
      const load = (url, label) => fetch(url).then((response) => {
        if (!response.ok) throw new Error(`Audio request failed: ${response.status}`);
        return response.arrayBuffer();
      }).then((data) => this.decodeAsset(data)).catch((err) => {
        console.warn(`NieJuzi ${label} audio unavailable; using synthesized fallback.`, err);
        return null;
      });
      this.assetPromise = Promise.all([
        load(AUDIO_URLS.bgm, 'background'),
        load(AUDIO_URLS.failure, 'failure'),
        load(AUDIO_URLS.cheer, 'cheer'),
        load(AUDIO_URLS.orangeBurst, 'orange burst')
      ]).then(([bgm, failure, cheer, orangeBurst]) => {
        this.buffers = { bgm, failure, cheer, orangeBurst };
        this.bgmBuffer = bgm;
        this.failureBuffer = failure;
        this.cheerBuffer = cheer;
        this.orangeBurstBuffer = orangeBurst;
        this.assetsFailed = !bgm;
        if (this.musicWanted && this.musicEnabled) this.startMusic();
      });
      return this.assetPromise;
    }

    _fadeMusic(level, duration = 0.18) {
      if (!this.ctx || !this.musicGain) return;
      const t = this.ctx.currentTime;
      const gain = this.musicGain.gain;
      gain.cancelScheduledValues(t);
      gain.setValueAtTime(Math.max(0.0001, gain.value), t);
      gain.exponentialRampToValueAtTime(Math.max(0.0001, level), t + duration);
    }

    setMuted(value) {
      this.muted = Boolean(value);
      if (this.master && this.ctx) {
        this.master.gain.cancelScheduledValues(this.ctx.currentTime);
        this.master.gain.setTargetAtTime(this.muted ? 0 : 0.88, this.ctx.currentTime, 0.02);
      }
    }

    setMusicEnabled(value) {
      this.musicEnabled = Boolean(value);
      if (!this.musicEnabled) {
        this.stopMusic();
      } else if (this.musicWanted && this.ctx) {
        this.startMusic();
      }
    }

    setSfxEnabled(value) { this.sfxEnabled = Boolean(value); }

    _tone(freq, when, dur, gain, type, destination, endFreq) {
      if (!this.ctx) return;
      const osc = this.ctx.createOscillator();
      const env = this.ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.setValueAtTime(Math.max(30, freq), when);
      if (endFreq) osc.frequency.exponentialRampToValueAtTime(Math.max(30, endFreq), when + dur);
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.008);
      env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      osc.connect(env);
      env.connect(destination || this.sfxGain);
      osc.start(when);
      osc.stop(when + dur + 0.03);
    }

    _noise(when, dur, gain, frequency, q) {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = 'bandpass';
      filter.frequency.value = frequency || 1500;
      filter.Q.value = q || 1.2;
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      src.start(when);
      src.stop(when + dur + 0.02);
    }

    _noiseSweep(when, dur, gain, startFreq, endFreq, q = 1.2, type = 'bandpass') {
      if (!this.ctx || !this.noiseBuffer) return;
      const src = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const env = this.ctx.createGain();
      src.buffer = this.noiseBuffer;
      filter.type = type;
      filter.Q.value = q;
      filter.frequency.setValueAtTime(Math.max(40, startFreq), when);
      filter.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), when + dur);
      env.gain.setValueAtTime(0.0001, when);
      env.gain.exponentialRampToValueAtTime(Math.max(0.0001, gain), when + 0.006);
      env.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      src.connect(filter);
      filter.connect(env);
      env.connect(this.sfxGain);
      src.start(when);
      src.stop(when + dur + 0.02);
    }

    _pluck(freq, when, dur = 0.46, gain = 0.065, destination = this.sfxGain) {
      if (!this.ctx) return;
      this._tone(freq, when, dur, gain, 'sine', destination);
      this._tone(freq * 2.01, when, dur * 0.62, gain * 0.2, 'triangle', destination);
      this._noise(when, 0.035, gain * 0.16, 2400, 0.8);
    }

    _sfxGuard() { return this.ctx && this.sfxEnabled && !this.muted; }

    button() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(520, t, 0.055, 0.038, 'triangle', this.sfxGain, 340);
      this._noise(t, 0.035, 0.024, 1900, 1.4);
    }

    press() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      const variant = (this.pressFlip = !this.pressFlip);
      const base = variant ? 340 : 294;
      // A light rubbery squeeze: airy squish + springy upstroke.
      this._noiseSweep(t, 0.058, 0.024, 760, 1550, 1.6);
      this._tone(base, t, 0.078, 0.022, 'sine', this.sfxGain, base * 1.52);
      this._tone(base * 0.5, t + 0.006, 0.055, 0.010, 'triangle', this.sfxGain, base * 0.38);
      this._noise(t + 0.012, 0.022, 0.006, 3000, 1.8);
      this._noiseSweep(t + 0.018, 0.052, 0.015, 1800, 620, 2.2);
    }

    empty() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(210, t, 0.095, 0.014, 'sine', this.sfxGain, 165);
      this._noise(t, 0.05, 0.009, 820, 1.2);
    }

    hit(count = 1) {
      if (!this._sfxGuard()) return;
      // 12ms after the squeeze: close enough to feel simultaneous with the
      // particles, while still leaving the press sound a tiny head start.
      const t = this.ctx.currentTime + 0.012;
      const amount = clamp(count, 1, 4);
      const notes = [523.25, 659.25, 783.99, 1046.5];
      // One provided juice sample per successful grab, even when several
      // oranges pop together. Stacking many copies would phase and clip.
      const canPlaySample = this.orangeBurstBuffer && t - this.lastOrangeBurstAt >= 0.06;
      if (canPlaySample) {
        this.stopOrangeBurst();
        const source = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        const buffer = this.orangeBurstBuffer;
        const volume = 0.56 + Math.min(amount - 1, 3) * 0.025;
        source.buffer = buffer;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(volume, t + 0.006);
        gain.gain.setValueAtTime(volume, t + Math.max(0.18, buffer.duration - 0.18));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + buffer.duration);
        source.connect(gain);
        gain.connect(this.sfxGain);
        source.start(t);
        this.orangeBurstSource = source;
        this.lastOrangeBurstAt = t;
        this.orangeBurstPlays += 1;
        source.onended = () => {
          if (this.orangeBurstSource === source) this.orangeBurstSource = null;
        };
      } else if (!this.orangeBurstBuffer) {
        // Fallback if the provided sample cannot be loaded.
        this._noiseSweep(t, 0.16, 0.095, 3800, 360, 0.8);
        this._noiseSweep(t + 0.006, 0.095, 0.045, 1500, 520, 1.1);
        this._tone(172, t, 0.16, 0.056, 'sine', this.sfxGain, 54);
        this._noise(t + 0.012, 0.05, 0.028, 2500, 1.2);
        const drops = [740, 988, 1244, 1568, 1976];
        for (let i = 0; i < 4 + amount; i += 1) {
          const when = t + 0.042 + i * 0.018;
          const freq = drops[(i + amount) % drops.length];
          this._tone(freq, when, 0.045, 0.009, 'triangle', this.sfxGain, freq * 0.72);
          if (i % 2 === 0) this._noise(when, 0.018, 0.005, 3200, 1.8);
        }
      }
      // Musical score feedback is intentionally separate from the wet burst.
      for (let i = 0; i < amount; i += 1) {
        this._pluck(notes[Math.min(i, notes.length - 1)], t + 0.022 + i * 0.04, 0.42, 0.064 - i * 0.006);
      }
      if (count > 1) {
        this._pluck(1046.5, t + 0.16, 0.32, 0.03);
        this._pluck(1318.5, t + 0.22, 0.35, 0.024);
      }
    }

    stopOrangeBurst(resetGate = false) {
      if (this.orangeBurstSource) {
        try { this.orangeBurstSource.stop(); } catch (err) { /* already stopped */ }
        this.orangeBurstSource = null;
      }
      if (resetGate) this.lastOrangeBurstAt = -1;
    }

    failure() {
      if (!this._sfxGuard()) return;
      this.stopFailure();
      const t = this.ctx.currentTime + 0.01;
      if (!this.failureBuffer) {
        this.durian();
        return;
      }
      const source = this.ctx.createBufferSource();
      const gain = this.ctx.createGain();
      source.buffer = this.failureBuffer;
      gain.gain.setValueAtTime(0.0001, t);
      gain.gain.exponentialRampToValueAtTime(0.65, t + 0.018);
      gain.gain.setValueAtTime(0.65, t + Math.max(0.2, this.failureBuffer.duration - 0.32));
      gain.gain.exponentialRampToValueAtTime(0.0001, t + this.failureBuffer.duration);
      source.connect(gain);
      gain.connect(this.sfxGain);
      source.start(t);
      this.failSource = source;
      source.onended = () => {
        if (this.failSource === source) this.failSource = null;
      };
      // A short sub-thump anchors the on-screen impact without masking the clip.
      this._tone(66, t, 0.28, 0.026, 'sine', this.sfxGain, 28);
    }

    stopFailure() {
      if (!this.failSource) return;
      try { this.failSource.stop(); } catch (err) { /* already stopped */ }
      this.failSource = null;
    }

    victory() {
      if (!this._sfxGuard()) return;
      this.stopCelebration();
      const t = this.ctx.currentTime + 0.02;
      // Real crowd cheer from the supplied sound library, gently tucked under the fanfare.
      if (this.cheerBuffer) {
        const source = this.ctx.createBufferSource();
        const gain = this.ctx.createGain();
        source.buffer = this.cheerBuffer;
        const dur = this.cheerBuffer.duration;
        gain.gain.setValueAtTime(0.0001, t);
        gain.gain.exponentialRampToValueAtTime(0.9, t + 0.08);
        gain.gain.setValueAtTime(0.9, t + Math.max(0.25, dur - 0.42));
        gain.gain.exponentialRampToValueAtTime(0.0001, t + dur);
        source.connect(gain);
        gain.connect(this.sfxGain);
        source.start(t);
        this.cheerSource = source;
        source.onended = () => {
          if (this.cheerSource === source) this.cheerSource = null;
        };
      } else {
        this.crowdSwell(t, 1.7, 0.028);
      }
      // Bright marimba/kalimba fanfare.
      this._tone(130.81, t, 0.9, 0.026, 'sine', this.sfxGain, 196);
      const motif = [
        [523.25, 0, 0.52, 0.057],
        [659.25, 0.10, 0.52, 0.054],
        [783.99, 0.20, 0.56, 0.050],
        [1046.5, 0.34, 0.72, 0.045]
      ];
      motif.forEach(([freq, offset, dur, gain]) => this._pluck(freq, t + offset, dur, gain));
      [523.25, 659.25, 783.99].forEach((freq, i) => this._pluck(freq, t + 0.48 + i * 0.012, 0.46, 0.028));
      this._pluck(1567.98, t + 0.60, 0.5, 0.022);
      this._noiseSweep(t + 0.01, 0.14, 0.015, 1600, 4600, 0.9);
      this._noise(t + 0.52, 0.08, 0.013, 3400, 1.3);
    }

    stopCelebration() {
      if (this.cheerSource) {
        try { this.cheerSource.stop(); } catch (err) { /* already stopped */ }
        this.cheerSource = null;
      }
    }

    crowdSwell(when, dur, gainValue) {
      if (!this.ctx || !this.noiseBuffer) return;
      const source = this.ctx.createBufferSource();
      const filter = this.ctx.createBiquadFilter();
      const gain = this.ctx.createGain();
      source.buffer = this.noiseBuffer;
      source.loop = true;
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(700, when);
      filter.frequency.linearRampToValueAtTime(1200, when + dur * 0.4);
      filter.frequency.linearRampToValueAtTime(900, when + dur);
      filter.Q.value = 0.7;
      gain.gain.setValueAtTime(0.0001, when);
      gain.gain.exponentialRampToValueAtTime(gainValue, when + 0.3);
      gain.gain.exponentialRampToValueAtTime(0.0001, when + dur);
      source.connect(filter);
      filter.connect(gain);
      gain.connect(this.sfxGain);
      source.start(when);
      source.stop(when + dur + 0.03);
    }

    pain(when) {
      if (!this.ctx) return;
      const start = when + 0.17;
      const osc = this.ctx.createOscillator();
      const formantA = this.ctx.createBiquadFilter();
      const formantB = this.ctx.createBiquadFilter();
      const gainA = this.ctx.createGain();
      const gainB = this.ctx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(185, start);
      osc.frequency.exponentialRampToValueAtTime(92, start + 0.48);
      formantA.type = 'bandpass';
      formantA.frequency.value = 680;
      formantA.Q.value = 4.2;
      formantB.type = 'bandpass';
      formantB.frequency.value = 1120;
      formantB.Q.value = 6;
      gainA.gain.setValueAtTime(0.0001, start);
      gainA.gain.exponentialRampToValueAtTime(0.052, start + 0.025);
      gainA.gain.exponentialRampToValueAtTime(0.0001, start + 0.5);
      gainB.gain.setValueAtTime(0.0001, start);
      gainB.gain.exponentialRampToValueAtTime(0.028, start + 0.03);
      gainB.gain.exponentialRampToValueAtTime(0.0001, start + 0.42);
      osc.connect(formantA);
      osc.connect(formantB);
      formantA.connect(gainA);
      formantB.connect(gainB);
      gainA.connect(this.sfxGain);
      gainB.connect(this.sfxGain);
      osc.start(start);
      osc.stop(start + 0.56);
      this._noise(start + 0.02, 0.13, 0.022, 560, 0.7);
    }

    durian() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      // Explosion: sub boom, torn noise, high crack, then a short pained groan.
      this._tone(86, t, 0.9, 0.2, 'sine', this.sfxGain, 26);
      this._tone(154, t + 0.012, 0.32, 0.085, 'triangle', this.sfxGain, 54);
      this._noiseSweep(t, 0.62, 0.19, 1500, 110, 0.7, 'lowpass');
      this._noise(t, 0.06, 0.1, 3600, 1.1);
      this._noise(t + 0.18, 0.3, 0.045, 900, 0.6);
      this.pain(t);
    }

    countdown(tick = 3) {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      const freq = ({ 3: 440, 2: 494, 1: 554 })[tick] || 440;
      this._tone(freq, t, 0.065, 0.052, 'sine', this.sfxGain);
      this._noise(t, 0.026, 0.024, 1800, 1.4);
    }

    go() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._pluck(523.25, t, 0.32, 0.06);
      this._pluck(659.25, t + 0.09, 0.38, 0.05);
      this._pluck(783.99, t + 0.18, 0.5, 0.038);
    }

    warn(second) {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(second <= 3 ? 166 : 138, t, 0.1, second <= 3 ? 0.065 : 0.04, 'sine', this.sfxGain);
      this._noise(t, 0.035, 0.016, 440, 0.9);
    }

    newRecord() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      const notes = [523.25, 659.25, 783.99, 1046.5];
      notes.forEach((freq, i) => this._pluck(freq, t + i * 0.11, 0.55, 0.055 - i * 0.004));
      this._noise(t + 0.36, 0.2, 0.02, 2400, 1);
    }

    resultTone(fail) {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      if (fail) {
        this._tone(196, t, 0.28, 0.035, 'sine', this.sfxGain);
        this._tone(164, t + 0.11, 0.4, 0.03, 'sine', this.sfxGain);
      } else {
        this._pluck(392, t, 0.4, 0.03);
        this._pluck(523.25, t + 0.14, 0.6, 0.032);
      }
    }

    error() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(330, t, 0.11, 0.035, 'triangle', this.sfxGain, 280);
      this._tone(260, t + 0.12, 0.16, 0.03, 'triangle', this.sfxGain, 230);
    }

    cameraLost() {
      if (!this._sfxGuard()) return;
      const t = this.ctx.currentTime;
      this._tone(300, t, 0.14, 0.03, 'sine', this.sfxGain, 260);
      this._tone(240, t + 0.13, 0.2, 0.025, 'sine', this.sfxGain, 200);
    }

    startMusic() {
      this.musicWanted = true;
      if (!this.ctx || !this.musicEnabled) return;
      if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {});
      if (this.bgmBuffer) {
        this.startBgm();
      } else if (this.assetsFailed) {
        this.startSynthMusic();
      }
      // Otherwise the asset loader will start the provided background when ready.
    }

    startBgm() {
      if (!this.ctx || !this.musicEnabled || !this.bgmBuffer) return;
      this.stopSynthMusic();
      this._fadeMusic(this.musicLevel, 0.35);
      if (this.bgmSource) return;
      if (this.bgmOffset >= this.bgmBuffer.duration - 0.15) this.bgmOffset = 0;
      const source = this.ctx.createBufferSource();
      source.buffer = this.bgmBuffer;
      source.connect(this.musicGain);
      const startAt = this.ctx.currentTime + 0.03;
      source.start(startAt, this.bgmOffset);
      this.bgmStartAt = startAt;
      this.bgmStartOffset = this.bgmOffset;
      this.bgmSource = source;
      source.onended = () => {
        if (this.bgmSource !== source) return;
        this.bgmSource = null;
        this.bgmOffset = this.bgmBuffer.duration;
      };
    }

    pauseMusic() {
      this.musicWanted = false;
      if (!this.ctx) return;
      if (this.bgmSource) {
        const source = this.bgmSource;
        const now = this.ctx.currentTime;
        this.bgmOffset = clamp(this.bgmStartOffset + Math.max(0, now - this.bgmStartAt), 0, this.bgmBuffer.duration);
        this.bgmSource = null;
        source.onended = null;
        try { source.stop(now + 0.07); } catch (err) { /* already stopped */ }
      }
      this.stopSynthMusic();
      this._fadeMusic(0.0001, 0.07);
    }

    stopMusic() {
      this.musicWanted = false;
      if (this.ctx) {
        if (this.bgmSource) {
          const source = this.bgmSource;
          this.bgmSource = null;
          source.onended = null;
          try { source.stop(this.ctx.currentTime + 0.1); } catch (err) { /* already stopped */ }
        }
        this.bgmOffset = 0;
        this._fadeMusic(0.0001, 0.12);
      }
      this.stopSynthMusic();
    }

    duckMusic(level = 0.2) {
      this._fadeMusic(level, 0.12);
    }

    prepareRound() {
      this.stopFailure();
      this.stopCelebration();
      this.stopOrangeBurst(true);
      this.stopMusic();
    }

    startSynthMusic() {
      if (!this.ctx || !this.musicEnabled || this.musicPlaying) return;
      this.musicPlaying = true;
      this.step = 0;
      this.nextNoteTime = this.ctx.currentTime + 0.1;
      this._fadeMusic(this.musicLevel, 0.3);
      this.scheduler = window.setInterval(() => this.scheduleMusic(), 260);
      this.scheduleMusic();
    }

    scheduleMusic() {
      if (!this.ctx || !this.musicPlaying) return;
      const stepDuration = 60 / 78 / 2;
      const melody = [392, null, 523.25, null, 440, null, 392, 329.63, 293.66, null, 392, null, 523.25, 440, null, null];
      while (this.nextNoteTime < this.ctx.currentTime + 0.85) {
        const freq = melody[this.step % melody.length];
        if (freq) this._pluck(freq, this.nextNoteTime, 0.62, 0.036, this.musicGain);
        if (this.step % 8 === 0) {
          this._tone(130.81, this.nextNoteTime, 1.75, 0.028, 'sine', this.musicGain);
        }
        if (this.step === 0) this._noise(this.nextNoteTime, 0.12, 0.008, 3200, 1.4);
        this.nextNoteTime += stepDuration;
        this.step += 1;
      }
    }

    stopSynthMusic() {
      this.musicPlaying = false;
      if (this.scheduler) {
        clearInterval(this.scheduler);
        this.scheduler = null;
      }
    }

  }

  const audio = new SoundEngine();

  // ---------------------------------------------------------------------------
  // DOM
  // ---------------------------------------------------------------------------
  const stage = $('#stage');
  const canvas = $('#game-canvas');
  const ctx = canvas.getContext('2d', { alpha: true });
  ctx.imageSmoothingEnabled = false;
  const screens = $$('.screen');
  const els = {
    hud: $('#hud'),
    hudScore: $('#hud-score'),
    hudTime: $('#hud-time'),
    timePanel: $('#time-panel'),
    playStatus: $('#play-status'),
    skillChip: $('#skill-chip'),
    skillChipArt: $('#skill-chip-art'),
    skillChipText: $('#skill-chip-text'),
    skillAlert: $('#skill-alert'),
    skillAlertText: $('#skill-alert-text'),
    discoGlow: $('#disco-glow'),
    modeLabel: $('#mode-label'),
    inputState: $('#input-state'),
    homeScreen: $('#screen-home'),
    homeSound: $('#home-sound'),
    homeKicker: $('#home-kicker'),
    homeTitleButton: $('#btn-home-kingdom'),
    homeTitleText: $('#home-title-text'),
    homeTitleEn: $('#home-title-en'),
    homeTagline: $('#home-tagline'),
    homeHero: $('#home-hero'),
    homeHeroKing: $('#home-hero-king'),
    homeNickname: $('#home-nickname'),
    homeDifficulty: $('#home-difficulty'),
    homeRules: $('#home-rules'),
    homePoints: $('#home-points'),
    homeCostumeThumb: $('#home-costume-thumb'),
    homeOutfitCount: $('#home-outfit-count'),
    homeOutfitKingdom: $('#home-outfit-kingdom'),
    homeOutfitTrack: $('#home-outfit-track'),
    homeOutfitApply: $('#btn-home-outfit-apply'),
    homeOutfitPrev: $('#home-outfit-prev'),
    homeOutfitNext: $('#home-outfit-next'),
    difficultyList: $('#difficulty-list'),
    comboBadge: $('#combo-badge'),
    comboCount: $('#combo-count'),
    camBgLayer: $('#cam-bg-layer'),
    camBackground: $('#cam-background'),
    resultCombo: $('#result-combo'),
    resultPoints: $('#result-points'),
    resultWallet: $('#result-wallet'),
    resultCostume: $('#result-costume'),
    resultSkill: $('#result-skill'),
    pointer: $('#pointer-cursor'),
    handsLayer: $('#hands-layer'),
    countdown: $('#countdown'),
    countdownReady: $('#countdown-ready'),
    countdownNumber: $('#countdown-number'),
    countdownHint: $('#countdown-hint'),
    toast: $('#toast'),
    confetti: $('#confetti'),
    flash: $('#stage-flash'),
    stageSplatter: $('#stage-splatter'),
    resultBlood: $('#result-blood'),
    resultPlayer: $('#result-player'),
    resultRank: $('#result-rank'),
    overlayPause: $('#overlay-pause'),
    pauseReason: $('#pause-reason'),
    overlayConfirm: $('#overlay-confirm'),
    confirmTitle: $('#confirm-title'),
    confirmBody: $('#confirm-body'),
    confirmOk: $('#btn-confirm-ok'),
    confirmCancel: $('#btn-confirm-cancel'),
    overlayCamera: $('#overlay-camera'),
    overlaySync: $('#overlay-sync'),
    syncCode: $('#sync-code'),
    syncStatus: $('#sync-status'),
    syncGenerate: $('#btn-sync-generate'),
    syncImport: $('#btn-sync-import'),
    syncDownload: $('#btn-sync-download'),
    syncLink: $('#btn-sync-link'),
    syncFileButton: $('#btn-sync-file'),
    syncFile: $('#sync-file'),
    installButton: $('#btn-install'),
    installStatus: $('#install-status'),
    rotateHint: $('#rotate-hint'),
    rotateDismiss: $('#btn-rotate-dismiss'),
    cameraTitle: $('#camera-title'),
    cameraBody: $('#camera-body'),
    cameraStatus: $('#camera-status'),
    cameraEnable: $('#btn-camera-enable'),
    cameraEnableLabel: $('#btn-camera-enable-label'),
    camPreview: $('#cam-preview'),
    camVideo: $('#cam-video'),
    boardList: $('#board-list'),
    boardEmpty: $('#board-empty'),
    boardEmptyTitle: $('#board-empty-title'),
    boardEmptyCopy: $('#board-empty-copy'),
    boardTabs: $$('.board-tab'),
    sideList: $('#side-list'),
    sideEmpty: $('#side-empty'),
    sideBest: $('#side-best'),
    mobileBest: $('#mobile-best'),
    costumePoints: $('#costume-points'),
    costumeTabs: $$('.costume-tab'),
    costumeGrid: $('#costume-grid'),
    costumeDetailImg: $('#costume-detail-img'),
    costumeDetailKing: $('#costume-detail-king'),
    costumeDetailName: $('#costume-detail-name'),
    costumeDetailSkill: $('#costume-detail-skill'),
    costumeDetailPrice: $('#costume-detail-price'),
    costumeDetailDesc: $('#costume-detail-desc'),
    costumeAction: $('#btn-costume-action'),
    achievementBadge: $('#achievement-badge'),
    achievementList: $('#achievement-list'),
    achievementPending: $('#achievement-pending'),
    achievementProgress: $('#achievement-progress'),
    achievementTabs: $$('.achievement-tab'),
    achievementsClaimAll: $('#achievements-claim-all'),
    resultAchievements: $('#result-achievements'),
    resultAchList: $('#result-ach-list'),
    resultClaimAll: $('#result-claim-all'),
    nicknameInput: $('#nickname-input'),
    tutorialLede: $('#tutorial-lede'),
    tutorialStep1Title: $('#tutorial-step1-title'),
    tutorialStep2Title: $('#tutorial-step2-title'),
    tutorialSteps: $('.tutorial-steps'),
    tutorialStep1: $('#tutorial-step1'),
    tutorialStep2: $('#tutorial-step2'),
    tutorialSkip: $('#btn-tutorial-skip'),
    tutorialStart: $('#btn-tutorial-start'),
    nicknameField: $('.nickname-field')
  };

  // ---------------------------------------------------------------------------
  // App state
  // ---------------------------------------------------------------------------
  const app = {
    mode: 'camera',
    screen: 'home',
    difficulty: settings.difficulty,
    returnFromLeaderboard: 'home',
    tutorialPendingStart: false,
    confirmAction: null,
    confirmCancelAction: null,
    cameraPendingStart: false,
    lastResultRecord: null,
    resultSaved: false,
    pointerVisible: false,
    lastFocused: null,
    boardTab: 'classic',
    costumeTab: 'orange',
    costumeSelected: null,
    homePreviewCostume: null,
    duangTimer: 0,
    achievementTab: 'all',
    e5ClickAt: 0,
    e5ClickCount: 0
  };

  const run = {
    phase: 'idle',
    score: 0,
    elapsed: 0,
    timeLeft: ROUND_SECONDS,
    countdownLeft: 0,
    countdownKind: 'start',
    countdownShown: 0,
    lastTimerSecond: null,
    lastWarningShown: null,
    endReason: null,
    endingLeft: 0,
    runId: null,
    record: null,
    recordSaved: false,
    newRecord: false,
    previousBest: null,
    bag: [],
    introDone: false,
    waveTimer: 0,
    combo: 0,
    comboLeft: 0,
    maxCombo: 0,
    penaltyTaken: 0,
    fruits: [],
    particles: [],
    floaters: [],
    bursts: [],
    rings: [],
    splats: [],
    splashes: [],
    shakeTimeout: null,
    flashTimeout: null,
    joltTimeout: null,
    pointerDown: false,
    costume: null,
    costumeId: null,
    board: 'classic',
    skillState: null,
    waveSeq: 0,
    waveMap: null,
    pendingWave: null,
    skillBonus: 0,
    farmerBonus: 0,
    penaltyTotal: 0,
    finalScore: 0,
    pointsEarned: 0,
    scoreFinalized: false,
    warningWaves: 0,
    popcornReady: 0,
    popcornUsed: 0,
    alertTimer: 0,
    handGrabCount: { 0: 0, 1: 0 },
    introOrangeCount: 0,
    lateSpeedPicks: 0,
    durianHits: 0,
    realNewRecord: false,
    newAchievements: []
  };

  const camera = {
    active: false,
    ready: false,
    starting: false,
    cancelRequested: false,
    stream: null,
    landmarker: null,
    visionModule: null,
    fileset: null,
    modelBuffer: null,
    forceCpu: false,
    switchingToCpu: false,
    cpuFallbackTried: false,
    loopId: 0,
    lastVideoTime: -1,
    hands: new Map(),
    handSeenAt: 0,
    noHandSince: 0,
    autoPauseArmedAt: 0,
    trackEnded: false,
    cursors: []
  };

  let deferredInstallPrompt = null;
  const fruitSeq = { value: 0 };
  const input = {
    activePointerId: null,
    pointerHideTimer: 0,
    lastPoint: null
  };

  // ---------------------------------------------------------------------------
  // UI helpers
  // ---------------------------------------------------------------------------
  let toastTimer = 0;
  function toast(message, duration = 2400) {
    clearTimeout(toastTimer);
    els.toast.textContent = message;
    els.toast.hidden = false;
    toastTimer = window.setTimeout(() => { els.toast.hidden = true; }, duration);
  }

  function setHidden(element, hidden) {
    if (!element) return;
    element.hidden = Boolean(hidden);
  }

  function hideAllScreens() {
    screens.forEach((screen) => { screen.hidden = true; });
  }

  function showScreen(name, options = {}) {
    const target = screens.find((s) => s.dataset.screen === name);
    if (!target) return;
    hideAllScreens();
    if (name !== 'result') clearConfetti();
    target.hidden = false;
    target.scrollTop = 0;
    app.screen = name;
    if (name === 'home') syncHomeSound();
    else pauseHomeSound();
    setHudVisible(false);
    hidePointer();
    hideHandCursors();
    if (name === 'home') {
      updateHomeUI();
      renderAllBoards();
      setStagePlayingClass(false);
      clearArena();
    }
    if (name === 'settings') syncSettingsUI();
    if (name === 'difficulty') renderDifficultyList();
    if (name === 'costumes') {
      if (!app.costumeSelected) app.costumeSelected = currentCostume().id;
      app.costumeTab = currentCostume().kingdom;
      renderCostumeScreen();
      updateWalletUI();
    }
    if (name === 'achievements') {
      renderAchievementsScreen();
      updateAchievementBadges();
    }
    if (name === 'leaderboard') {
      app.returnFromLeaderboard = options.from || (app.screen === 'result' ? 'result' : app.returnFromLeaderboard || 'home');
      if (options.board === 'classic' || options.board === 'mascot') app.boardTab = options.board;
      renderLeaderboard(options.currentRunId || (app.lastResultRecord && app.lastResultRecord.runId));
    }
    if (name === 'tutorial') configureTutorial(options.pendingStart === true);
    updateCameraBackground();
    setOverlayOpenState();
  }

  function goHome() {
    cancelPendingCountdown();
    hideAllOverlays();
    audio.stopFailure();
    audio.stopCelebration();
    audio.stopOrangeBurst(true);
    audio.stopMusic();
    clearArena();
    run.phase = 'idle';
    run.score = 0;
    run.elapsed = 0;
    run.timeLeft = ROUND_SECONDS;
    run.fruits = [];
    run.particles = [];
    run.floaters = [];
    run.bursts = [];
    run.rings = [];
    run.splats = [];
    run.splashes = [];
    hideStageSplatter();
    hideSkillAlert();
    hideSkillChip();
    if (els.discoGlow) els.discoGlow.hidden = true;
    stage.classList.remove('is-disco');
    app.lastResultRecord = null;
    app.resultSaved = false;
    resetCursors();
    releaseCamera();
    setHudVisible(false);
    setStagePlayingClass(false);
    showScreen('home');
    updateCameraBackground();
    updateBrowserTitle('捏橘子 · NIE JUZI');
  }

  function homeDisplayCostume() {
    const selected = currentCostume();
    const preview = app.homePreviewCostume ? COSTUMES[app.homePreviewCostume] : null;
    if (preview && isCostumeOwned(preview.id) && preview.kingdom === selected.kingdom) return preview;
    return selected;
  }

  function previewHomeCostume(id) {
    const costume = COSTUMES[id];
    if (!costume || !isCostumeOwned(id) || costume.kingdom !== currentCostume().kingdom) return;
    app.homePreviewCostume = id;
    audio.button();
    updateHomeUI();
  }

  function applyHomePreview() {
    const display = homeDisplayCostume();
    if (display.id === mascots.selected) return false;
    app.homePreviewCostume = null;
    equipCostume(display.id);
    return true;
  }

  function toggleHomeKingdom() {
    const current = currentCostume();
    const target = current.kingdom === 'orange' ? 'durian' : 'orange';
    const targetId = lastCostumeForKingdom(target);
    app.homePreviewCostume = null;
    equipCostume(targetId, { countChange: false, quiet: true });
    toast(target === 'durian' ? '已切换到榴莲大王主题' : '已切换到橘子大王主题');
    audio.button();
  }

  function renderHomeOutfits() {
    if (!els.homeOutfitTrack) return;
    const selected = currentCostume();
    const display = homeDisplayCostume();
    const kingdom = selected.kingdom;
    const owned = COSTUME_LIST.filter((costume) => costume.kingdom === kingdom && isCostumeOwned(costume.id));
    if (els.homeOutfitCount) els.homeOutfitCount.textContent = `已拥有 ${owned.length} / 9 套`;
    if (els.homeOutfitKingdom) {
      els.homeOutfitKingdom.textContent = `${kingdom === 'orange' ? '橘子大王' : '榴莲大王'} · 点击试穿${owned.length > 4 ? ' · 左右滑动' : ''}`;
    }
    els.homeOutfitTrack.replaceChildren();
    owned.forEach((costume) => {
      const item = document.createElement('button');
      item.type = 'button';
      item.className = 'home-outfit-item';
      item.dataset.costumeId = costume.id;
      item.setAttribute('role', 'listitem');
      item.setAttribute('aria-label', `试穿${costume.name}${costume.price ? `，${costume.price}积分` : '，初始服装'}`);
      item.title = `${costume.name} · ${costume.skillName}`;
      if (costume.id === selected.id) item.classList.add('is-worn');
      if (costume.id === display.id && costume.id !== selected.id) item.classList.add('is-preview');
      const img = document.createElement('img');
      img.src = costume.image;
      img.alt = '';
      img.loading = 'lazy';
      const name = document.createElement('span');
      name.className = 'home-outfit-name';
      name.textContent = costume.name;
      item.append(img, name);
      if (costume.id === display.id) {
        const check = document.createElement('span');
        check.className = 'home-outfit-check';
        check.setAttribute('aria-hidden', 'true');
        check.textContent = '✓';
        item.append(check);
      }
      item.addEventListener('click', () => previewHomeCostume(costume.id));
      els.homeOutfitTrack.append(item);
    });
    if (els.homeOutfitApply) {
      const pending = display.id !== selected.id;
      els.homeOutfitApply.disabled = !pending;
      els.homeOutfitApply.textContent = pending ? '穿上这套' : '已穿上';
      els.homeOutfitApply.setAttribute('aria-label', pending ? `穿上${display.name}` : `当前穿着${display.name}`);
    }
  }

  function syncHomeSound() {
    if (!els.homeSound) return;
    els.homeSound.loop = true;
    els.homeSound.volume = 0.36;
    const shouldPlay = app.screen === 'home' && settings.music && !audio.muted;
    if (!shouldPlay) {
      els.homeSound.pause();
      return;
    }
    const attempt = els.homeSound.play();
    if (attempt && typeof attempt.catch === 'function') {
      attempt.catch(() => { /* first user gesture will retry */ });
    }
  }

  function pauseHomeSound() {
    if (els.homeSound) els.homeSound.pause();
  }

  function triggerHeroDuang() {
    if (!els.homeHero) return;
    window.clearTimeout(app.duangTimer);
    els.homeHero.classList.remove('is-duang');
    // Force reflow so repeated taps replay the squash-and-stretch.
    void els.homeHero.offsetWidth;
    els.homeHero.classList.add('is-duang');
    audio.button();
    app.duangTimer = window.setTimeout(() => {
      if (els.homeHero) els.homeHero.classList.remove('is-duang');
    }, 760);
  }

  function scrollHomeOutfits(direction) {
    if (!els.homeOutfitTrack) return;
    const first = els.homeOutfitTrack.querySelector('.home-outfit-item');
    const step = first ? first.getBoundingClientRect().width + 8 : els.homeOutfitTrack.clientWidth * .45;
    els.homeOutfitTrack.scrollBy({ left: direction * step * 2, behavior: 'smooth' });
    audio.button();
  }

  function updateHomeUI() {
    els.homeNickname.textContent = player.nickname;
    const chip = els.homeNickname.closest('.player-chip');
    if (chip) chip.setAttribute('aria-label', `修改玩家昵称，当前是 ${player.nickname}`);
    const cfg = difficultyConfig(app.difficulty);
    if (els.homeDifficulty) els.homeDifficulty.textContent = cfg.name;
    const display = homeDisplayCostume();
    const kingdom = display.kingdom;
    const durian = kingdom === 'durian';
    if (els.homeScreen) els.homeScreen.classList.toggle('is-durian-theme', durian);
    document.body.classList.toggle('is-durian-home', durian && (app.screen === 'home' || app.screen === null));
    if (els.homeKicker) els.homeKicker.textContent = durian ? 'DODGE DURIAN · 60 SEC' : 'NIE JUZI · 60 SEC';
    if (els.homeTitleText) els.homeTitleText.textContent = durian ? '躲榴莲' : '捏橘子';
    if (els.homeTitleEn) els.homeTitleEn.textContent = durian ? 'DURIAN KING · DODGE CLUB' : 'ORANGE KING · SWEET ARCADE';
    if (els.homeTagline) els.homeTagline.textContent = durian ? '榴莲大王主题 · 接住橘子，躲开刺球。' : '抓住橘子，避开榴莲。';
    if (els.homeTitleButton) {
      els.homeTitleButton.setAttribute('aria-label', durian ? '当前躲榴莲主题，点击切回捏橘子' : '当前捏橘子主题，点击切换躲榴莲');
      els.homeTitleButton.setAttribute('aria-pressed', durian ? 'true' : 'false');
    }
    if (app.screen === 'home') updateBrowserTitle(durian ? '躲榴莲 · NIE JUZI' : '捏橘子 · NIE JUZI');
    if (els.homeHeroKing) {
      const hero = costumeHeroImage(display);
      if (els.homeHeroKing.getAttribute('src') !== hero) els.homeHeroKing.setAttribute('src', hero);
      els.homeHeroKing.alt = `${display.kingName} ${display.name}`;
    }
    if (els.homeHero) els.homeHero.setAttribute('aria-label', `戳一下${display.kingName}，当前穿着${display.name}`);
    if (els.homeRules) {
      els.homeRules.textContent = `${display.name} · ${display.skillName} · ${cfg.name} · 榴莲 -${cfg.penalty} 分`;
    }
    $$('.mode-card').forEach((card) => {
      const active = card.dataset.mode === app.mode;
      card.classList.toggle('is-selected', active);
      card.setAttribute('aria-pressed', active ? 'true' : 'false');
    });
    renderHomeOutfits();
    updateWalletUI();
    updateAchievementBadges();
    renderAllBoards();
  }

  function updateWalletUI() {
    const costume = app.screen === 'home' ? homeDisplayCostume() : currentCostume();
    if (els.homePoints) els.homePoints.textContent = String(mascots.points);
    if (els.costumePoints) els.costumePoints.textContent = String(mascots.points);
    if (els.homeCostumeThumb) {
      els.homeCostumeThumb.src = costume.image;
      els.homeCostumeThumb.alt = `${costume.kingName} ${costume.name}`;
    }
    const wallet = els.homeCostumeThumb && els.homeCostumeThumb.closest('.wallet-chip');
    if (wallet) {
      wallet.title = `积分 ${mascots.points} · 当前 ${costume.kingName} · ${costume.name}`;
      wallet.setAttribute('aria-label', `积分 ${mascots.points}，当前服装 ${costume.kingName}${costume.name}，打开衣橱`);
    }
  }


  function achievementProgressInfo(a) {
    const stats = mascots.stats;
    switch (a.progressKey) {
      case 'oranges': return { current: stats.orangeTotal, target: 1000, label: `${stats.orangeTotal} / 1000 颗` };
      case 'score': return { current: stats.scoreTotal, target: 10000, label: `${stats.scoreTotal} / 10000 分` };
      case 'owned4': { const n = ownedKingdomCount(mascots, null); return { current: n, target: 4, label: `${n} / 4 套` }; }
      case 'orangeSkins': { const n = ownedKingdomCount(mascots, 'orange'); return { current: n, target: 8, label: `${n} / 8 套` }; }
      case 'durianSkins': { const n = ownedKingdomCount(mascots, 'durian'); return { current: n, target: 8, label: `${n} / 8 套` }; }
      case 'bothSkins': { const n = ownedKingdomCount(mascots, null); return { current: n, target: 16, label: `${n} / 16 套` }; }
      case 'kingdoms': {
        const n = (stats.orangeRuns > 0 ? 1 : 0) + (stats.durianRuns > 0 ? 1 : 0);
        return { current: n, target: 2, label: `${n} / 2 个王国` };
      }
      case 'dressChanges': return { current: stats.dressChangeCount, target: 20, label: `${stats.dressChangeCount} / 20 次` };
      case 'lookStreak': return { current: stats.sameLookStreak, target: 10, label: `${stats.sameLookStreak} / 10 局` };
      case 'rounds10': return { current: stats.roundsTotal, target: 10, label: `${stats.roundsTotal} / 10 局` };
      case 'rounds100': return { current: stats.roundsTotal, target: 100, label: `${stats.roundsTotal} / 100 局` };
      case 'timeStreak': return { current: stats.timeEndStreak, target: 3, label: `${stats.timeEndStreak} / 3 局` };
      case 'dayStreak': return { current: stats.dayStreak, target: 7, label: `${stats.dayStreak} / 7 天` };
      case 'durianHits': return { current: stats.durianHits, target: 3, label: `${stats.durianHits} / 3 次` };
      default: return null;
    }
  }

  function achievementStatus(a) {
    if (isAchievementClaimed(a.id)) return 'claimed';
    if (isAchievementUnlocked(a.id)) return 'claimable';
    return 'locked';
  }

  function achievementStatusText(a) {
    const status = achievementStatus(a);
    if (status === 'claimed') return '已领取';
    if (status === 'claimable') return `可领取 +${a.reward} 积分`;
    return '未达成';
  }

  function updateAchievementBadges() {
    const count = claimableAchievementIds().length;
    if (els.achievementBadge) {
      els.achievementBadge.hidden = count === 0;
      els.achievementBadge.textContent = String(Math.min(99, count));
    }
    if (els.achievementPending) els.achievementPending.textContent = String(achievementPointsUnclaimed());
    if (els.achievementProgress) els.achievementProgress.textContent = `已解锁 ${unlockedAchievementCount()} / 27`;
    if (els.achievementsClaimAll) {
      els.achievementsClaimAll.disabled = count === 0;
      els.achievementsClaimAll.classList.toggle('is-dim', count === 0);
    }
  }

  function renderAchievementsScreen() {
    if (!els.achievementList) return;
    updateAchievementBadges();
    if (els.achievementTabs) {
      els.achievementTabs.forEach((tab) => {
        const active = tab.dataset.achCat === app.achievementTab;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    els.achievementList.replaceChildren();
    const entries = ACHIEVEMENTS.filter((a) => app.achievementTab === 'all' || a.category === app.achievementTab);
    if (!entries.length) {
      const empty = document.createElement('p');
      empty.className = 'achievement-empty';
      empty.textContent = '这一页还没有成就。';
      els.achievementList.append(empty);
      return;
    }
    entries.forEach((a) => {
      const status = achievementStatus(a);
      const hiddenLocked = a.hidden && !isAchievementUnlocked(a.id);
      const card = document.createElement('article');
      card.className = `achievement-card is-${status}${hiddenLocked ? ' is-hidden-locked' : ''}`;
      card.dataset.achId = a.id;
      const top = document.createElement('div');
      top.className = 'achievement-card-top';
      const code = document.createElement('span');
      code.className = 'achievement-code';
      code.textContent = a.code;
      const cat = document.createElement('span');
      cat.className = 'achievement-cat';
      cat.textContent = ACHIEVEMENT_CATEGORIES[a.category] || '';
      const points = document.createElement('span');
      points.className = 'achievement-reward';
      points.textContent = hiddenLocked ? '隐藏奖励' : `+${a.reward} 积分`;
      top.append(code, cat, points);
      const name = document.createElement('h3');
      name.className = 'achievement-name';
      name.textContent = hiddenLocked ? '??? · 隐藏成就' : a.name;
      const desc = document.createElement('p');
      desc.className = 'achievement-desc';
      desc.textContent = hiddenLocked ? '解锁后才会显示名称、条件与奖励。' : a.desc;
      const bottom = document.createElement('div');
      bottom.className = 'achievement-card-bottom';
      const progress = hiddenLocked ? null : achievementProgressInfo(a);
      if (progress) {
        const bar = document.createElement('span');
        bar.className = 'achievement-progress-text';
        bar.textContent = progress.label;
        bottom.append(bar);
      } else {
        const tag = document.createElement('span');
        tag.className = 'achievement-progress-text';
        tag.textContent = hiddenLocked ? '隐藏' : '单局 / 事件条件';
        bottom.append(tag);
      }
      const right = document.createElement('div');
      right.className = 'achievement-actions';
      const stateText = document.createElement('span');
      stateText.className = 'achievement-state';
      stateText.textContent = hiddenLocked ? '未达成' : achievementStatusText(a);
      right.append(stateText);
      if (status === 'claimable' && !hiddenLocked) {
        const button = document.createElement('button');
        button.type = 'button';
        button.className = 'achievement-claim-btn';
        button.dataset.claimAch = a.id;
        button.textContent = '领取';
        right.append(button);
      }
      bottom.append(right);
      card.append(top, name, desc, bottom);
      els.achievementList.append(card);
    });
  }

  function renderResultAchievements() {
    if (!els.resultAchievements || !els.resultAchList) return;
    const ids = Array.from(new Set(run.newAchievements || []))
      .filter((id) => ACHIEVEMENT_IDS.has(id) && isAchievementUnlocked(id));
    if (!app.resultSaved || !ids.length) {
      els.resultAchievements.hidden = true;
      els.resultAchList.replaceChildren();
      return;
    }
    els.resultAchievements.hidden = false;
    els.resultAchList.replaceChildren();
    const visible = ids.slice(0, 3);
    visible.forEach((id) => {
      const a = ACHIEVEMENT_BY_ID[id];
      const claimed = isAchievementClaimed(id);
      const card = document.createElement('div');
      card.className = `result-ach-card${claimed ? ' is-claimed' : ''}`;
      const name = document.createElement('span');
      name.className = 'result-ach-name';
      name.textContent = a.name;
      const reward = document.createElement('span');
      reward.className = 'result-ach-reward';
      reward.textContent = claimed ? '已领取' : `+${a.reward} 积分`;
      card.append(name, reward);
      if (!claimed) {
        const button = document.createElement('button');
        button.type = 'button';
        button.dataset.claimAch = id;
        button.textContent = '领取';
        card.append(button);
      }
      els.resultAchList.append(card);
    });
    if (ids.length > visible.length) {
      const more = document.createElement('span');
      more.className = 'result-ach-more';
      more.textContent = `+${ids.length - visible.length}`;
      els.resultAchList.append(more);
    }
    const anyUnclaimed = ids.some((id) => !isAchievementClaimed(id));
    if (els.resultClaimAll) els.resultClaimAll.hidden = !anyUnclaimed;
  }

  function openAchievements() {
    showScreen('achievements');
  }

  function closeAchievements() {
    showScreen('home');
  }

  function openCostumes() {
    app.costumeSelected = currentCostume().id;
    app.costumeTab = currentCostume().kingdom;
    showScreen('costumes');
  }

  function closeCostumes() {
    showScreen('home');
  }

  function setCostumeTab(kingdom) {
    if (!COSTUME_KINGDOMS[kingdom]) return;
    app.costumeTab = kingdom;
    const first = COSTUME_LIST.find((costume) => costume.kingdom === kingdom);
    if (!app.costumeSelected || COSTUMES[app.costumeSelected].kingdom !== kingdom) {
      app.costumeSelected = lastCostumeForKingdom(kingdom) || (first ? first.id : currentCostume().id);
    }
    renderCostumeScreen();
  }

  function handleCostumeCardSecret(id) {
    if (id !== 'durian_cape') {
      app.e5ClickCount = 0;
      app.e5ClickAt = 0;
      return;
    }
    if (!isAchievementUnlocked('ach_b6_united_orchard') || isAchievementUnlocked('ach_e5_king_gift')) return;
    const stamp = Date.now();
    if (app.e5ClickAt && stamp - app.e5ClickAt <= 5000) app.e5ClickCount += 1;
    else app.e5ClickCount = 1;
    app.e5ClickAt = stamp;
    if (app.e5ClickCount >= 3) {
      app.e5ClickCount = 0;
      app.e5ClickAt = 0;
      unlockAchievementById('ach_e5_king_gift');
    }
  }

  function renderCostumeScreen() {
    if (!els.costumeGrid) return;
    updateWalletUI();
    const selected = COSTUMES[app.costumeSelected] || currentCostume();
    if (!selected) return;
    if (els.costumeTabs) {
      els.costumeTabs.forEach((tab) => {
        const active = tab.dataset.kingdom === app.costumeTab;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    if (els.costumeDetailImg) {
      els.costumeDetailImg.src = costumeWardrobeImage(selected);
      els.costumeDetailImg.alt = `${selected.kingName} ${selected.name}`;
    }
    const owned = isCostumeOwned(selected.id);
    const current = mascots.selected === selected.id;
    if (els.costumeDetailKing) els.costumeDetailKing.textContent = `${selected.kingName} · ${owned ? (current ? '出战中' : '已拥有') : '未拥有'}`;
    if (els.costumeDetailName) els.costumeDetailName.textContent = selected.name;
    if (els.costumeDetailSkill) els.costumeDetailSkill.textContent = selected.skillName;
    if (els.costumeDetailPrice) els.costumeDetailPrice.textContent = owned ? (current ? '当前出战' : '已拥有') : `${selected.price} 积分`;
    if (els.costumeDetailDesc) els.costumeDetailDesc.textContent = selected.desc;
    if (els.costumeAction) {
      const affordable = mascots.points >= selected.price;
      els.costumeAction.classList.toggle('is-current', current);
      els.costumeAction.classList.toggle('is-owned', owned && !current);
      els.costumeAction.classList.toggle('is-locked', !owned && !affordable);
      els.costumeAction.disabled = current;
      els.costumeAction.textContent = current ? '出战中' : (owned ? '穿上这套' : (affordable ? `购买 · ${selected.price} 积分` : `还差 ${selected.price - mascots.points} 积分`));
    }
    els.costumeGrid.replaceChildren();
    COSTUME_LIST.filter((costume) => costume.kingdom === app.costumeTab).forEach((costume) => {
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'costume-card';
      card.dataset.costumeId = costume.id;
      card.setAttribute('role', 'listitem');
      if (costume.id === selected.id) card.classList.add('is-selected');
      if (isCostumeOwned(costume.id)) card.classList.add('is-owned');
      if (mascots.selected === costume.id) card.classList.add('is-current');
      card.title = `${costume.name} · ${costume.skillName}：${costume.desc}`;
      const img = document.createElement('img');
      img.src = costumeWardrobeImage(costume);
      img.alt = `${costume.kingName} ${costume.name}`;
      img.loading = 'lazy';
      const name = document.createElement('span');
      name.className = 'costume-card-name';
      name.textContent = costume.name;
      const meta = document.createElement('span');
      meta.className = 'costume-card-meta';
      const left = document.createElement('span');
      left.textContent = isCostumeOwned(costume.id) ? (mascots.selected === costume.id ? '出战中' : '已拥有') : '未拥有';
      const right = document.createElement('b');
      right.textContent = isCostumeOwned(costume.id) ? costume.skillName : `${costume.price} P`;
      meta.append(left, right);
      card.append(img, name, meta);
      els.costumeGrid.append(card);
    });
  }

  function buyOrEquipSelectedCostume() {
    const selected = COSTUMES[app.costumeSelected];
    if (!selected) return;
    if (isCostumeOwned(selected.id)) {
      equipCostume(selected.id);
      return;
    }
    if (mascots.points < selected.price) {
      toast(`还差 ${selected.price - mascots.points} 积分`);
      audio.error();
      return;
    }
    const next = {
      ...mascots,
      points: mascots.points - selected.price,
      owned: Array.from(new Set(mascots.owned.concat(selected.id))),
      selected: selected.id,
      stats: { ...mascots.stats, dressChangeCount: mascots.stats.dressChangeCount + 1 }
    };
    if (!persistMascots(next)) {
      toast('购买没有保存成功，请检查浏览器存储权限');
      audio.error();
      return;
    }
    app.costumeTab = selected.kingdom;
    app.costumeSelected = selected.id;
    refreshProfileAchievements({ announce: true });
    audio.button();
    toast(`已解锁「${selected.name}」并穿上`);
    renderCostumeScreen();
    updateHomeUI();
  }


  function createSkillState(skillId) {
    return {
      rescued: 0,
      rescueBonus: 0,
      multiBonus: 0,
      juiceBottles: 0,
      captainBonus: 0,
      comboBonus: 0,
      mailDelivered: 0,
      discoProgress: 0,
      discoRemaining: 0,
      treasureBonus: 0,
      popcornReady: 0,
      popcornUsed: 0,
      warningWaves: 0,
      saveAvailable: false,
      saveUsed: 0,
      lightningAvailable: skillId === 'lightning',
      shields: skillId === 'shield' ? 1 : 0,
      shield20Added: false,
      scanActive: false
    };
  }

  function hideSkillChip() {
    if (els.skillChip) els.skillChip.hidden = true;
  }

  function updateSkillChip() {
    const costume = run.costume;
    if (!els.skillChip || !costume || costume.skillId === 'classic' || !['countdown', 'playing', 'paused', 'roundOver'].includes(run.phase)) {
      hideSkillChip();
      return;
    }
    const state = run.skillState || createSkillState(costume.skillId);
    let status = '';
    switch (costume.skillId) {
      case 'rescue': status = `救回 ${state.rescued} 颗`; break;
      case 'multi': status = `多抓 +${state.multiBonus}/5`; break;
      case 'juice': status = `橘汁 ${state.juiceBottles}/6`; break;
      case 'captain': status = `首捞 +${state.captainBonus}/8`; break;
      case 'combo': status = `连击 +${state.comboBonus}/10`; break;
      case 'mail': status = `已送 ${state.mailDelivered} 封`; break;
      case 'disco': status = state.discoRemaining > 0 ? `聚光 ${state.discoRemaining}/4` : `开灯 ${state.discoProgress}/5`; break;
      case 'warning': status = `预警 ${state.warningWaves}/3`; break;
      case 'treasure': status = `金币 ${state.treasureBonus}/5`; break;
      case 'popcorn': status = `爆米花 ${state.popcornReady} 待用`; break;
      case 'save': status = state.saveAvailable ? '扑救就绪' : (state.saveUsed ? '扑救已用' : '10 橘解锁'); break;
      case 'lightning': status = state.lightningAvailable ? '闪电就绪' : '闪电已用'; break;
      case 'shield': status = `鼓盾 ${state.shields}`; break;
      case 'scan': status = '警戒圈'; break;
      default: status = '';
    }
    if (els.skillChipArt) {
      els.skillChipArt.src = costume.image;
      els.skillChipArt.alt = costume.name;
    }
    if (els.skillChipText) {
      els.skillChipText.textContent = status ? `${costume.skillName} · ${status}` : costume.skillName;
    }
    els.skillChip.hidden = false;
  }

  function showSkillAlert(text, tone = 'warning', duration = 900) {
    if (!els.skillAlert || !els.skillAlertText) return;
    window.clearTimeout(run.alertTimer);
    els.skillAlertText.textContent = text;
    els.skillAlert.classList.toggle('is-good', tone === 'good');
    els.skillAlert.classList.toggle('is-save', tone === 'save');
    els.skillAlert.hidden = false;
    els.skillAlert.style.animation = 'none';
    void els.skillAlert.offsetWidth;
    els.skillAlert.style.animation = '';
    run.alertTimer = window.setTimeout(() => hideSkillAlert(), duration);
  }

  function hideSkillAlert() {
    window.clearTimeout(run.alertTimer);
    if (els.skillAlert) els.skillAlert.hidden = true;
  }

  function setDiscoGlow(active) {
    if (els.discoGlow) els.discoGlow.hidden = !active;
    stage.classList.toggle('is-disco', Boolean(active));
  }

  function addSkillScore(points, x, y, label, color = '#b95b25') {
    if (!points) return;
    run.score += points;
    run.skillBonus += points;
    if (Number.isFinite(x) && Number.isFinite(y)) {
      addFloater(x, y, label || `+${points}`, 74, color);
    }
    updateHud();
    updateSkillChip();
  }

  function equipCostume(id, options = {}) {
    const costume = COSTUMES[id];
    if (!costume) return;
    if (!isCostumeOwned(id)) {
      app.costumeSelected = id;
      renderCostumeScreen();
      return;
    }
    const changed = mascots.selected !== id;
    const countChange = options.countChange !== false;
    const next = {
      ...mascots,
      selected: id,
      stats: changed && countChange
        ? { ...mascots.stats, dressChangeCount: mascots.stats.dressChangeCount + 1 }
        : mascots.stats
    };
    if (!persistMascots(next)) {
      toast('换装没有保存成功');
      audio.error();
      return;
    }
    app.costumeSelected = id;
    app.costumeTab = costume.kingdom;
    if (changed && countChange && !options.quiet) refreshProfileAchievements({ announce: true });
    if (!options.quiet) toast(changed ? `已穿上「${costume.name}」` : `当前已穿「${costume.name}」`);
    audio.button();
    renderCostumeScreen();
    updateHomeUI();
  }

  function setDifficulty(id) {
    if (!DIFFICULTIES[id]) return;
    settings.difficulty = id;
    app.difficulty = id;
    saveSettings();
    updateHomeUI();
    renderDifficultyList();
    audio.button();
    showScreen('home');
    toast(`难度已设为 ${DIFFICULTIES[id].name}`);
  }

  function renderDifficultyList() {
    if (!els.difficultyList) return;
    els.difficultyList.replaceChildren();
    DIFFICULTY_ORDER.forEach((id) => {
      const cfg = DIFFICULTIES[id];
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `difficulty-card${app.difficulty === id ? ' is-selected' : ''}`;
      card.dataset.difficulty = id;
      card.setAttribute('aria-pressed', app.difficulty === id ? 'true' : 'false');

      const top = document.createElement('div');
      top.className = 'dc-top';
      const name = document.createElement('span');
      name.className = 'dc-name';
      name.textContent = cfg.name;
      const en = document.createElement('span');
      en.className = 'dc-en';
      en.textContent = cfg.en;
      const tag = document.createElement('span');
      tag.className = 'dc-tag';
      tag.textContent = cfg.tagline;
      top.append(name, en, tag);

      const check = document.createElement('span');
      check.className = 'dc-check';
      check.setAttribute('aria-hidden', 'true');
      check.textContent = '✓';

      const desc = document.createElement('p');
      desc.className = 'dc-desc';
      desc.textContent = cfg.description;

      const stats = document.createElement('div');
      stats.className = 'dc-stats';
      const statValues = [
        [`${cfg.speedStart.toFixed(2)}–${cfg.speedEnd.toFixed(2)}×`, '速度'],
        [`${cfg.waveMin.toFixed(2)}–${cfg.waveMax.toFixed(2)}s`, '随机波次'],
        [`${WAVE_COUNT_MIN}–${WAVE_COUNT_MAX} 颗`, '每波'],
        [`${cfg.durianRatio}%`, '榴莲概率'],
        [`${cfg.comboWindow.toFixed(1)}s`, '连击压力'],
        [`−${cfg.penalty} 分`, '失误']
      ];
      statValues.forEach(([value, label]) => {
        const chip = document.createElement('span');
        chip.className = 'dc-stat';
        const strong = document.createElement('b');
        strong.textContent = value;
        chip.append(strong, document.createTextNode(` ${label}`));
        stats.append(chip);
      });

      card.append(top, desc, stats, check);
      card.addEventListener('click', () => setDifficulty(id));
      els.difficultyList.append(card);
    });
  }

  function selectMode(mode) {
    if (!['camera', 'screen'].includes(mode)) return;
    if (app.mode === 'screen' && mode === 'camera') {
      // Keeping the swap symmetrical: no camera is started until the user begins.
    }
    if (app.mode !== mode) audio.button();
    app.mode = mode;
    updateHomeUI();
    if (mode === 'screen' && camera.active) releaseCamera();
    if (mode === 'screen') hideHandCursors();
  }

  function setHudVisible(visible) {
    setHidden(els.hud, !visible);
    setHidden(els.playStatus, !visible);
  }

  function updateHud(force = false) {
    const displayScore = String(run.score).padStart(2, '0');
    if (force || els.hudScore.textContent !== displayScore) els.hudScore.textContent = displayScore;
    const clock = fmtClock(run.timeLeft);
    if (force || els.hudTime.textContent !== clock) els.hudTime.textContent = clock;
    const warning = run.timeLeft <= LAST_WARNING && run.timeLeft > 0 && run.phase !== 'idle';
    els.timePanel.classList.toggle('is-warning', warning);
    els.modeLabel.textContent = `${app.mode === 'camera' ? '摄像头' : '屏幕'} · ${difficultyConfig(app.difficulty).name}`;
    const inIntro = run.phase === 'playing' && run.elapsed < INTRO_SECONDS;
    if (app.mode === 'camera') {
      const found = camera.handSeenAt && now() - camera.handSeenAt < 500;
      els.inputState.textContent = inIntro ? '热身 · 摊开手掌' : (found ? '握拳抓取' : '正在寻找手…');
      els.inputState.classList.toggle('is-alert', !found && !inIntro);
    } else {
      els.inputState.textContent = inIntro ? '热身 · 慢慢抓' : (run.phase === 'playing' ? '点击抓取' : '准备');
      els.inputState.classList.remove('is-alert');
    }
  }

  function updateComboUi(animate = false) {
    if (!els.comboBadge || !els.comboCount) return;
    const active = run.combo > 0;
    els.comboBadge.hidden = !active;
    if (active) {
      els.comboCount.textContent = String(run.combo);
      els.comboBadge.style.setProperty('--combo-left', '1');
      els.comboBadge.classList.toggle('is-cooling', run.comboLeft <= 1.1);
      if (animate) {
        els.comboBadge.style.animation = 'none';
        void els.comboBadge.offsetWidth;
        els.comboBadge.style.animation = '';
      }
    }
  }

  function bumpScoreHud() {
    els.hudScore.classList.remove('is-bumping');
    void els.hudScore.offsetWidth;
    els.hudScore.classList.add('is-bumping');
    window.setTimeout(() => els.hudScore.classList.remove('is-bumping'), 150);
  }

  function setStagePlayingClass(playing) {
    stage.classList.toggle('is-playing', Boolean(playing));
  }

  function updateBrowserTitle(text) {
    document.title = text;
  }

  // ---------------------------------------------------------------------------
  // Screen transitions
  // ---------------------------------------------------------------------------
  function openLeaderboard(from = null, board = null) {
    const source = from || (app.screen === 'result' ? 'result' : 'home');
    app.returnFromLeaderboard = source;
    const chosenBoard = board || (source === 'result' && app.lastResultRecord ? app.lastResultRecord.board : app.boardTab);
    showScreen('leaderboard', {
      from: source,
      board: chosenBoard,
      currentRunId: app.lastResultRecord ? app.lastResultRecord.runId : null
    });
  }

  function closeLeaderboard() {
    if (app.returnFromLeaderboard === 'result' && app.lastResultRecord) {
      showScreen('result');
      fillResultScreen();
    } else {
      showScreen('home');
    }
  }

  function openSettings() {
    app.returnFromLeaderboard = app.screen === 'result' ? 'result' : 'home';
    showScreen('settings');
    window.setTimeout(() => {
      els.nicknameInput.focus();
      els.nicknameInput.select();
    }, 80);
  }

  function closeSettings() {
    commitNickname();
    if (app.returnFromLeaderboard === 'result' && app.lastResultRecord) {
      showScreen('result');
      fillResultScreen();
    } else {
      showScreen('home');
    }
  }

  function configureTutorial(pendingStart) {
    app.tutorialPendingStart = Boolean(pendingStart);
    const cameraMode = app.mode === 'camera';
    if (els.tutorialSteps) els.tutorialSteps.dataset.mode = cameraMode ? 'camera' : 'screen';
    els.tutorialLede.textContent = cameraMode
      ? '手掌进入画面，张开再握拳，就能抓住橘子。'
      : '这次用鼠标或触控。光标就是你的手，点击即抓取。';
    if (els.tutorialStep1Title) els.tutorialStep1Title.textContent = cameraMode ? '把手掌放进画面' : '把光标对准橘子';
    if (els.tutorialStep2Title) els.tutorialStep2Title.textContent = cameraMode ? '张开，再握拳' : '点击，抓取';
    els.tutorialStep1.textContent = cameraMode
      ? '手部光标跟着掌心移动，不用去对准指尖。把手掌完整放进取景框。'
      : '移动鼠标或手指，让光标对准橘子。不需要拖动，也不需要长按。';
    els.tutorialStep2.textContent = cameraMode
      ? '手掌张开后握拳，抓取判定在拳头闭合的一瞬间触发。松开手掌后可再次抓取。'
      : '鼠标左键或单指按下一次即可抓取。按住不会重复计分，松开后才能再次点击。';
    els.tutorialStart.innerHTML = `${pendingStart ? '开始游戏' : '开始游戏'} <svg><use href="#i-arrow"></use></svg>`;
    els.tutorialSkip.textContent = pendingStart ? '跳过' : '返回首页';
    if (!store.tutorialSeen) {
      store.tutorialSeen = true;
      try { localStorage.setItem(STORAGE.tutorial, '1'); } catch (err) { /* non-fatal */ }
    }
  }

  function tutorialPrimary() {
    audio.button();
    const pending = app.tutorialPendingStart;
    app.tutorialPendingStart = false;
    if (!pending) {
      startRequested();
      return;
    }
    requestStart({ fromTutorial: true });
  }

  function tutorialSkip() {
    audio.button();
    const pending = app.tutorialPendingStart;
    app.tutorialPendingStart = false;
    if (pending) requestStart({ fromTutorial: true, skipTutorial: true });
    else showScreen('home');
  }

  // ---------------------------------------------------------------------------
  // Startup
  // ---------------------------------------------------------------------------
  preloadSprites();
  bindEvents();
  applySettingsUI();
  updateInstallUI();
  updateHomeUI();
  renderAllBoards();
  updateHud(true);
  showScreen('home');
  maybeOpenSaveLink();
  window.addEventListener('hashchange', maybeOpenSaveLink);
  if ('serviceWorker' in navigator && (window.isSecureContext || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('./sw.js', { scope: './', updateViaCache: 'none' }).catch((err) => {
      console.warn('Service worker registration failed:', err);
    });
  }
  requestAnimationFrame(loop);

  // A small public hook is useful for exhibition QA and for automated previews.
  // It cannot change rules or write leaderboard entries by itself.
  window.NJ = {
    get phase() { return run.phase; },
    get score() { return run.score; },
    get mode() { return app.mode; },
    preview(screen) {
      if (['home', 'tutorial', 'leaderboard', 'settings', 'costumes'].includes(screen)) {
        goHome();
        showScreen(screen);
      }
    },
    finish(reason = 'time') {
      if (run.phase === 'playing') endRound(reason === 'durian' ? 'durian' : 'time');
    },
    start() { startRequested(); },
    pause() { pauseGame('manual'); },
    hydrateBoard() { renderAllBoards(); }
  };

  if (new URLSearchParams(window.location.search).has('qa')) {
    window.NJ.qa = {
      state() {
        return {
          phase: run.phase, score: run.score, elapsed: run.elapsed,
          difficulty: app.difficulty, combo: run.combo, maxCombo: run.maxCombo,
          waveTimer: Math.round(run.waveTimer * 1000) / 1000,
          fruits: run.fruits.map((f) => ({ id: f.id, type: f.type, x: Math.round(f.x), y: Math.round(f.y), age: Math.round(f.age * 1000) / 1000, hittable: f.hittable }))
        };
      },
      addScore(n) { run.score = Math.max(0, run.score + Number(n || 0)); updateHud(true); },
      setElapsed(seconds) { run.elapsed = clamp(Number(seconds || 0), 0, ROUND_SECONDS); run.timeLeft = Math.max(0, ROUND_SECONDS - run.elapsed); updateHud(true); },
      grab(x, y) { resolveGrab(Number(x), Number(y), 'screen'); },
      spawnWave(count = 4, durianChance = 0.5, intro = false) { return spawnWave({ count, durianChance, intro: Boolean(intro) }); },
      feedHands(hands) { processHands(hands || []); },
      handOpenness(hands) { return hands && hands.length ? handOpenness(hands[0]) : 0; },
      spawnOrange() { spawnFruit('orange'); },
      spawnDurian() { spawnFruit('durian'); },
      spawnAt(type, x, y) {
        const isDurian = type === 'durian';
        run.fruits.push({
          id: ++fruitSeq.value, type: isDurian ? 'durian' : 'orange',
          startX: Number(x), endX: Number(x), startY: Number(y),
          x: Number(x), y: Number(y), h: 0, T: 999, age: 0,
          r: isDurian ? 108 : 96, hitScale: isDurian ? 0.92 : 1.12,
          wobble: 0, active: true, hittable: true, opacity: 1, intro: false
        });
      },
      finish(reason = 'time') { if (run.phase === 'playing') endRound(reason === 'durian' ? 'durian' : 'time'); },
      prepareCameraAssets() {
        return ensureHandLandmarker()
          .then(() => ({ ok: true, modelBytes: camera.modelBuffer ? camera.modelBuffer.byteLength : 0 }))
          .catch((err) => ({ ok: false, error: String(err && err.message || err) }));
      },
      hideCountdown() { hideCountdown(); beginPlaying(); },
      givePoints(n) {
        const next = { ...mascots, points: Math.max(0, mascots.points + Math.floor(Number(n) || 0)) };
        const saved = persistMascots(next);
        updateHomeUI();
        return saved ? mascots.points : null;
      },
      selectCostume(id) {
        if (!COSTUMES[id] || !isCostumeOwned(id)) return false;
        const saved = persistMascots({ ...mascots, selected: id });
        app.costumeSelected = id;
        app.costumeTab = COSTUMES[id].kingdom;
        updateHomeUI();
        return saved;
      },
      refreshAchievements() {
        return refreshProfileAchievements({ announce: true });
      },
      buyCostume(id) {
        const costume = COSTUMES[id];
        if (!costume) return false;
        if (!isCostumeOwned(id)) {
          if (mascots.points < costume.price) return false;
          const next = {
            ...mascots,
            points: mascots.points - costume.price,
            owned: Array.from(new Set(mascots.owned.concat(id))),
            selected: id
          };
          if (!persistMascots(next)) return false;
        } else {
          if (!persistMascots({ ...mascots, selected: id })) return false;
        }
        app.costumeSelected = id;
        app.costumeTab = costume.kingdom;
        updateHomeUI();
        return true;
      },
      startRound() {
        store.tutorialSeen = true;
        beginRound();
        hideCountdown();
        beginPlaying();
        return run.phase;
      },
      lastRecord() { return app.lastResultRecord ? { ...app.lastResultRecord } : null; },
      setDifficulty(id) {
        if (!DIFFICULTIES[id]) return false;
        settings.difficulty = id;
        app.difficulty = id;
        saveSettings();
        updateHomeUI();
        return true;
      },
      ageFruits(seconds) {
        const amount = Math.max(0, Number(seconds) || 0);
        run.fruits.forEach((fruit) => { fruit.age += amount; });
        return run.fruits.length;
      },
      clearFruits() { run.fruits = []; },
      spawnWaveTypes(types) {
        return spawnWaveNow(Array.isArray(types) ? types.slice() : ['orange'], false);
      },
      stateExtra() {
        return {
          costume: run.costume ? run.costume.id : null,
          costumeName: run.costume ? run.costume.name : null,
          skill: run.costume ? run.costume.skillId : null,
          board: run.board,
          pointsWallet: mascots.points,
          skillBonus: run.skillBonus,
          orangeTotal: run.orangeTotal,
          skillState: run.skillState ? { ...run.skillState } : null,
          pendingWave: run.pendingWave ? { left: run.pendingWave.left, types: run.pendingWave.types.slice() } : null,
          runScore: run.score,
          finalScore: run.finalScore,
          pointsEarned: run.pointsEarned,
          penaltyTotal: run.penaltyTotal,
          introOrangeCount: run.introOrangeCount,
          lateSpeedPicks: run.lateSpeedPicks,
          durianHits: run.durianHits,
          handGrabCount: { ...run.handGrabCount },
          realNewRecord: run.realNewRecord,
          newAchievements: run.newAchievements.slice(),
          achievementsUnlocked: unlockedAchievementCount(),
          achievementsClaimable: claimableAchievementIds().length,
          achievementPoints: achievementPointsUnclaimed()
        };
      },
      audioState() {
        const bufferInfo = (buffer) => buffer ? { duration: Math.round(buffer.duration * 1000) / 1000, channels: buffer.numberOfChannels } : null;
        return {
          context: audio.ctx ? audio.ctx.state : null,
          musicEnabled: audio.musicEnabled,
          musicWanted: audio.musicWanted,
          bgmPlaying: Boolean(audio.bgmSource),
          bgmOffset: Math.round(audio.bgmOffset * 1000) / 1000,
          musicGain: audio.musicGain ? Math.round(audio.musicGain.gain.value * 1000) / 1000 : null,
          buffers: {
            bgm: bufferInfo(audio.bgmBuffer),
            failure: bufferInfo(audio.failureBuffer),
            cheer: bufferInfo(audio.cheerBuffer),
            orangeBurst: bufferInfo(audio.orangeBurstBuffer)
          },
          failurePlaying: Boolean(audio.failSource),
          cheerPlaying: Boolean(audio.cheerSource),
          orangeBurstPlaying: Boolean(audio.orangeBurstSource),
          orangeBurstPlays: audio.orangeBurstPlays,
          muted: audio.muted
        };
      }
    };
  }

  // ---------------------------------------------------------------------------
  // Settings, nickname and leaderboard persistence
  // ---------------------------------------------------------------------------
  function saveSettings() {
    writeJSON(STORAGE.settings, settings);
  }

  function savePlayer() {
    writeJSON(STORAGE.player, player);
  }


  // ---------------------------------------------------------------------------
  // Portable save + PWA install
  // ---------------------------------------------------------------------------
  const SAVE_KEYS = Object.values(STORAGE);

  function syncStatus(text, error = false) {
    if (!els.syncStatus) return;
    els.syncStatus.textContent = text;
    els.syncStatus.classList.toggle('is-error', Boolean(error));
  }

  function openSyncOverlay() {
    if (!els.overlaySync) return;
    syncStatus('');
    openOverlay(els.overlaySync, els.syncCode);
    window.setTimeout(() => { if (els.syncCode) els.syncCode.focus(); }, 80);
  }

  function closeSyncOverlay() {
    if (els.overlaySync) closeOverlay(els.overlaySync);
  }

  function buildSavePayload() {
    const data = {};
    SAVE_KEYS.forEach((key) => {
      try {
        const raw = localStorage.getItem(key);
        if (raw !== null) data[key] = raw;
      } catch (err) { /* ignore */ }
    });
    return {
      app: 'niejuzi',
      saveVersion: 1,
      gameVersion: '1.6.2',
      exportedAt: new Date().toISOString(),
      data
    };
  }

  function bytesToBase64Url(bytes) {
    let binary = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      binary += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlToBytes(value) {
    let base64 = String(value || '').replace(/-/g, '+').replace(/_/g, '/');
    while (base64.length % 4) base64 += '=';
    const binary = atob(base64);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
    return bytes;
  }

  function encodeSavePayload(payload) {
    return 'NJ1.' + bytesToBase64Url(new TextEncoder().encode(JSON.stringify(payload)));
  }

  function decodeSaveCode(code) {
    const clean = String(code || '').trim();
    if (!clean.startsWith('NJ1.')) throw new Error('存档码格式不正确');
    const json = new TextDecoder().decode(base64UrlToBytes(clean.slice(4)));
    const payload = JSON.parse(json);
    if (!payload || payload.app !== 'niejuzi' || !payload.data || typeof payload.data !== 'object') {
      throw new Error('不是《捏橘子》的存档码');
    }
    return payload;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (err) { /* fall through */ }
    try {
      if (els.syncCode) {
        els.syncCode.focus();
        els.syncCode.select();
        return document.execCommand('copy');
      }
    } catch (err) { /* ignore */ }
    return false;
  }

  async function generateSaveCode() {
    try {
      const code = encodeSavePayload(buildSavePayload());
      if (els.syncCode) els.syncCode.value = code;
      const copied = await copyText(code);
      syncStatus(copied ? '已生成并复制。到另一台设备粘贴即可恢复。' : '已生成；浏览器未允许自动复制，请手动全选复制。', false);
    } catch (err) {
      console.warn('Save export failed:', err);
      syncStatus('生成存档码失败，请检查浏览器存储权限。', true);
    }
  }

  async function copyRestoreLink() {
    try {
      const code = encodeSavePayload(buildSavePayload());
      if (els.syncCode) els.syncCode.value = code;
      const url = new URL(window.location.href);
      url.hash = 'save=' + code;
      const copied = await copyText(url.href);
      syncStatus(copied ? '一键恢复链接已复制，发到另一台设备打开即可。' : '链接已生成，但浏览器未允许自动复制。', false);
    } catch (err) {
      syncStatus('生成恢复链接失败。', true);
    }
  }

  function clearSaveHash() {
    try {
      if (location.hash.startsWith('#save=')) history.replaceState(null, '', location.pathname + location.search);
    } catch (err) { /* ignore */ }
  }

  function maybeOpenSaveLink() {
    const hash = location.hash || '';
    if (!hash.startsWith('#save=')) return;
    let code = '';
    try { code = decodeURIComponent(hash.slice(6)); } catch (err) { return; }
    if (!code.startsWith('NJ1.')) return;
    window.setTimeout(() => {
      openSyncOverlay();
      if (els.syncCode) els.syncCode.value = code;
      syncStatus('检测到跨设备存档链接，点击「用上面的存档码恢复」覆盖本机进度。', false);
    }, 260);
  }

  function applySavePayload(payload) {
    if (!payload || payload.app !== 'niejuzi' || !payload.data || typeof payload.data !== 'object') {
      throw new Error('存档内容无效');
    }
    const allowed = new Set(SAVE_KEYS);
    if (!window.confirm('恢复存档会覆盖本机当前积分、服装、成就和排行榜。确定继续吗？')) return false;
    try {
      SAVE_KEYS.forEach((key) => {
        try { localStorage.removeItem(key); } catch (err) { /* ignore */ }
      });
      Object.keys(payload.data).forEach((key) => {
        if (!allowed.has(key)) return;
        const value = payload.data[key];
        if (typeof value === 'string') localStorage.setItem(key, value);
      });
      return true;
    } catch (err) {
      console.warn('Save import failed:', err);
      throw new Error('写入本机存储失败，可能是浏览器空间不足');
    }
  }

  function importSaveCode() {
    try {
      const code = els.syncCode ? els.syncCode.value : '';
      if (!String(code).trim()) {
        syncStatus('请先粘贴一段存档码。', true);
        return;
      }
      const payload = decodeSaveCode(code);
      if (!applySavePayload(payload)) return;
      clearSaveHash();
      syncStatus('存档已恢复，正在重新载入…');
      window.setTimeout(() => window.location.reload(), 140);
    } catch (err) {
      syncStatus(err.message || '存档码无法识别。', true);
      audio.error();
    }
  }

  function importSaveFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const payload = JSON.parse(String(reader.result || ''));
        if (!applySavePayload(payload)) return;
        clearSaveHash();
        syncStatus('存档文件已恢复，正在重新载入…');
        window.setTimeout(() => window.location.reload(), 140);
      } catch (err) {
        syncStatus(err.message || '存档文件无法识别。', true);
        audio.error();
      }
    };
    reader.onerror = () => syncStatus('文件读取失败。', true);
    reader.readAsText(file);
  }

  function downloadSaveFile() {
    try {
      const payload = buildSavePayload();
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      const stamp = new Date().toISOString().slice(0, 10);
      anchor.href = url;
      anchor.download = `niejuzi-save-${stamp}.json`;
      document.body.append(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      syncStatus('JSON 存档已下载。', false);
    } catch (err) {
      syncStatus('下载存档失败。', true);
    }
  }

  async function installApp() {
    if (deferredInstallPrompt) {
      const prompt = deferredInstallPrompt;
      deferredInstallPrompt = null;
      try {
        await prompt.prompt();
        const choice = await prompt.userChoice;
        if (choice && choice.outcome === 'accepted') {
          toast('正在安装到桌面');
        } else {
          toast('已取消安装');
        }
      } catch (err) {
        toast('安装没有完成，可从浏览器菜单手动添加');
      }
      return;
    }
    if (window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone) {
      toast('已经在独立窗口运行');
      return;
    }
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) {
      toast('Safari：点分享，再选「添加到主屏幕」', 5000);
    } else {
      toast('浏览器菜单：安装应用 / 添加到主屏幕', 5000);
    }
  }

  function updateInstallUI() {
    if (!els.installButton) return;
    const standalone = window.matchMedia('(display-mode: standalone)').matches || window.navigator.standalone;
    if (standalone) {
      els.installButton.textContent = '已安装';
      els.installButton.disabled = true;
      if (els.installStatus) els.installStatus.textContent = '正在以独立 App 方式运行；屏幕模式离线可用。';
    }
  }

  window.addEventListener('beforeinstallprompt', (event) => {
    event.preventDefault();
    deferredInstallPrompt = event;
    if (els.installButton) {
      els.installButton.disabled = false;
      els.installButton.textContent = '安装';
    }
  });
  window.addEventListener('appinstalled', () => {
    deferredInstallPrompt = null;
    if (els.installStatus) els.installStatus.textContent = '已安装到桌面；可从主屏幕离线打开。';
    updateInstallUI();
  });

  function applySettingsUI() {
    document.body.classList.toggle('reduce-motion', settings.reduceMotion);
    $$('.switch[data-setting]').forEach((button) => {
      const key = button.dataset.setting;
      const enabled = Boolean(settings[key]);
      button.setAttribute('aria-checked', enabled ? 'true' : 'false');
    });
    if (els.nicknameInput) els.nicknameInput.value = player.nickname;
    els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
    updateCameraBackground();
    syncSoundUI();
  }

  function syncSettingsUI() {
    $$('.switch[data-setting]').forEach((button) => {
      const key = button.dataset.setting;
      button.setAttribute('aria-checked', settings[key] ? 'true' : 'false');
    });
    els.nicknameInput.value = player.nickname;
    els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
  }

  function setNickname(value, announce = false) {
    const next = normalizeNickname(value);
    const changed = next !== player.nickname;
    player.nickname = next;
    if (changed) savePlayer();
    els.homeNickname.textContent = player.nickname;
    if (els.nicknameInput) els.nicknameInput.value = player.nickname;
    if (announce && changed) toast('昵称已更新');
    return changed;
  }

  function commitNickname() {
    const typed = els.nicknameInput ? els.nicknameInput.value : player.nickname;
    const normalized = normalizeNickname(typed);
    if (codepoints(String(typed).trim()).length === 0) toast('昵称不能为空，已恢复为“橘子玩家”');
    setNickname(normalized);
  }

  function toggleSetting(key) {
    if (!(key in settings)) return;
    settings[key] = !settings[key];
    saveSettings();
    applySettingsUI();
    if (key === 'music') {
      audio.setMusicEnabled(settings.music);
      syncHomeSound();
    }
    if (key === 'sfx') audio.setSfxEnabled(settings.sfx);
    if (key === 'reduceMotion') document.body.classList.toggle('reduce-motion', settings.reduceMotion);
    if (key === 'cameraPreview') {
      els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
      if (!settings.cameraPreview) toast('摄像头预览已关闭，手部识别仍会工作');
    }
    if (key === 'cameraBackground') {
      updateCameraBackground();
      if (settings.cameraBackground && !camera.active) toast('开启摄像头模式后，实时背景会在游戏中显示');
    }
    audio.button();
    syncSettingsUI();
  }

  function syncSoundUI() {
    const button = $('#btn-sound');
    if (!button) return;
    const use = $('use', button);
    if (use) use.setAttribute('href', audio.muted ? '#i-muted' : '#i-sound');
    button.setAttribute('aria-label', audio.muted ? '开启声音' : '关闭声音');
    button.title = audio.muted ? '开启声音' : '关闭声音';
  }

  function toggleMuted() {
    audio.ensure();
    audio.setMuted(!audio.muted);
    syncHomeSound();
    syncSoundUI();
    if (!audio.muted) {
      audio.button();
      if (run.phase === 'playing') {
        audio.startMusic();
      }
    }
    toast(audio.muted ? '声音已关闭' : '声音已开启');
  }

  function renderAllBoards() {
    renderSideBoard();
    if (app.screen === 'leaderboard') renderLeaderboard();
  }

  function renderSideBoard() {
    if (!els.sideList) return;
    els.sideList.replaceChildren();
    const top = store.records.slice(0, 5);
    top.forEach((record, i) => {
      const li = document.createElement('li');
      li.className = `side-row${i === 0 ? ' is-first' : ''}`;
      const rank = document.createElement('span');
      rank.className = 'side-rank';
      rank.textContent = pad2(i + 1);
      const name = document.createElement('span');
      name.className = 'side-name';
      name.textContent = record.nickname;
      const score = document.createElement('strong');
      score.className = 'side-score';
      score.textContent = String(record.score);
      li.append(rank, name, score);
      els.sideList.append(li);
    });
    els.sideEmpty.hidden = top.length > 0;
    els.sideList.hidden = top.length === 0;
    els.sideBest.textContent = store.best ? String(store.best.score) : '暂无';
    els.sideBest.classList.toggle('is-empty', !store.best);
    if (els.mobileBest) els.mobileBest.textContent = store.best ? String(store.best.score) : '暂无';
  }

  function renderLeaderboard(currentRunId = null) {
    if (!els.boardList) return;
    if (els.boardTabs) {
      els.boardTabs.forEach((tab) => {
        const active = tab.dataset.board === app.boardTab;
        tab.classList.toggle('is-active', active);
        tab.setAttribute('aria-selected', active ? 'true' : 'false');
      });
    }
    els.boardList.replaceChildren();
    const records = store.records.filter((record) => record.board === app.boardTab).slice(0, 20);
    const highlightId = currentRunId || (app.lastResultRecord ? app.lastResultRecord.runId : null);
    if (records.length === 0) {
      els.boardEmpty.hidden = false;
      els.boardList.hidden = true;
      if (els.boardEmptyTitle) els.boardEmptyTitle.textContent = app.boardTab === 'mascot' ? '吉祥物榜还没有记录' : '经典榜还没有记录';
      if (els.boardEmptyCopy) {
        els.boardEmptyCopy.textContent = app.boardTab === 'mascot'
          ? '买一套技能服装，打出第一局吉祥物成绩。'
          : '用初始披风完成第一局，进入经典榜。';
      }
      return;
    }
    els.boardEmpty.hidden = true;
    els.boardList.hidden = false;
    records.forEach((record, i) => {
      const li = document.createElement('li');
      li.className = `board-row${i < 3 ? ' is-top' : ''}${record.runId === highlightId ? ' is-current' : ''}`;
      const rank = document.createElement('span');
      rank.className = 'board-rank';
      if (i < 3) {
        const medal = document.createElement('i');
        medal.className = 'medal';
        medal.setAttribute('aria-hidden', 'true');
        rank.append(medal);
      }
      rank.append(document.createTextNode(pad2(i + 1)));
      const playerCell = document.createElement('div');
      playerCell.className = 'board-player';
      const name = document.createElement('span');
      name.className = 'board-name';
      name.textContent = record.nickname;
      const meta = document.createElement('span');
      meta.className = 'board-meta';
      const difficulty = document.createElement('span');
      difficulty.className = 'board-difficulty';
      difficulty.textContent = difficultyConfig(record.difficulty).name;
      const mode = document.createElement('span');
      mode.textContent = record.mode === 'camera' ? '摄像头' : '屏幕';
      const dot = document.createElement('span');
      dot.textContent = '·';
      const reason = document.createElement('span');
      reason.className = record.reason === 'durian' ? 'is-durian' : '';
      reason.textContent = record.reason === 'durian' ? '榴莲结束' : '时间到';
      const costume = document.createElement('span');
      costume.className = `board-costume${record.board === 'classic' ? ' is-classic' : ''}`;
      costume.textContent = record.costumeName || (record.board === 'classic' ? '红/紫披风' : '技能服装');
      meta.append(difficulty, mode, dot, reason, costume);
      if (record.runId === highlightId) {
        const tag = document.createElement('span');
        tag.className = 'board-current-tag';
        tag.textContent = '本局';
        meta.append(tag);
      }
      playerCell.append(name, meta);
      const score = document.createElement('strong');
      score.className = 'board-score';
      score.textContent = String(record.score);
      li.append(rank, playerCell, score);
      els.boardList.append(li);
    });
  }

  function saveRecord(record) {
    try {
      const existing = normalizeRecords(readJSON(STORAGE.leaderboard, []));
      const alreadyStored = existing.some((item) => item.runId === record.runId);
      let merged;
      if (!alreadyStored) {
        merged = existing.concat(record);
        const classic = merged.filter((item) => item.board === 'classic').sort(sortRecords).slice(0, 20);
        const mascot = merged.filter((item) => item.board === 'mascot').sort(sortRecords).slice(0, 20);
        merged = classic.concat(mascot).sort(sortRecords);
        const wroteBoard = writeJSON(STORAGE.leaderboard, merged);
        if (!wroteBoard) return false;
        store.records = merged;
      } else {
        store.records = existing;
      }
      const currentBest = normalizeBest(readJSON(STORAGE.best, null)) || store.best;
      if (!currentBest || record.score > currentBest.score) {
        const nextBest = { runId: record.runId, score: record.score, endedAt: record.endedAt };
        const wroteBest = writeJSON(STORAGE.best, nextBest);
        if (!wroteBest) return false;
        store.best = nextBest;
      }
      renderAllBoards();
      return true;
    } catch (err) {
      console.warn('NieJuzi save failed:', err);
      return false;
    }
  }

  function clearLeaderboard() {
    try {
      localStorage.removeItem(STORAGE.leaderboard);
      localStorage.removeItem(STORAGE.best);
    } catch (err) { /* storage may be unavailable */ }
    store.records = [];
    store.best = null;
    renderAllBoards();
    renderSideBoard();
    if (app.screen === 'leaderboard') renderLeaderboard();
    toast('本机排行榜已清空');
  }

  // ---------------------------------------------------------------------------
  // Start, countdown and pause
  // ---------------------------------------------------------------------------
  function startRequested() {
    audio.ensure();
    audio.button();
    // A try-on must become the real outfit before a run starts, so the hero,
    // the skill and the saved profile can never disagree.
    if (app.screen === 'home' && app.homePreviewCostume && app.homePreviewCostume !== mascots.selected) {
      const pendingCostume = app.homePreviewCostume;
      app.homePreviewCostume = null;
      equipCostume(pendingCostume);
    }
    if (!store.tutorialSeen && app.screen === 'home') {
      showScreen('tutorial', { pendingStart: true });
      return;
    }
    requestStart();
  }

  function requestStart(options = {}) {
    if (!options.skipTutorial && !store.tutorialSeen) {
      showScreen('tutorial', { pendingStart: true });
      return;
    }
    if (app.mode === 'camera' && !camera.ready) {
      openCameraOverlay(true);
      return;
    }
    beginRound();
  }

  function beginRound() {
    pauseHomeSound();
    hideAllOverlays();
    hideAllScreens();
    app.screen = null;
    app.difficulty = settings.difficulty;
    audio.prepareRound();
    cancelPendingCountdown();
    clearConfetti();
    clearArena();
    resetCursors();
    run.score = 0;
    run.elapsed = 0;
    run.timeLeft = ROUND_SECONDS;
    run.countdownKind = 'start';
    run.countdownLeft = 3;
    run.countdownShown = 3;
    run.lastTimerSecond = null;
    run.lastWarningShown = null;
    run.endReason = null;
    run.endingLeft = 0;
    run.runId = uid();
    run.record = null;
    run.recordSaved = false;
    run.newRecord = false;
    run.previousBest = store.best ? store.best.score : null;
    run.costume = currentCostume();
    run.costumeId = run.costume.id;
    run.board = run.costume.classic ? 'classic' : 'mascot';
    run.skillState = createSkillState(run.costume.skillId);
    run.waveSeq = 0;
    run.waveMap = new Map();
    run.pendingWave = null;
    run.skillBonus = 0;
    run.farmerBonus = 0;
    run.penaltyTotal = 0;
    run.finalScore = 0;
    run.pointsEarned = 0;
    run.scoreFinalized = false;
    run.handGrabCount = { 0: 0, 1: 0 };
    run.introOrangeCount = 0;
    run.lateSpeedPicks = 0;
    run.durianHits = 0;
    run.realNewRecord = false;
    run.newAchievements = [];
    run.introDone = false;
    run.waveTimer = rand(INTRO_FIRST_WAVE_MIN, INTRO_FIRST_WAVE_MAX);
    run.combo = 0;
    run.comboLeft = 0;
    run.maxCombo = 0;
    run.orangeTotal = 0;
    run.penaltyTaken = 0;
    run.fruits = [];
    run.particles = [];
    run.floaters = [];
    run.bursts = [];
    run.rings = [];
    run.splats = [];
    run.splashes = [];
    hideStageSplatter();
    run.phase = 'countdown';
    run.pointerDown = false;
    app.resultSaved = false;
    app.lastResultRecord = null;
    input.activePointerId = null;
    setHudVisible(true);
    setStagePlayingClass(false);
    updateHud(true);
    updateComboUi();
    setCountdownVisible('start', 3);
    hideSkillAlert();
    setDiscoGlow(false);
    updateSkillChip();
    updateCameraBackground();
    updateBrowserTitle('捏橘子 · 进行中');
    audio.ensure();
    audio.setMusicEnabled(settings.music);
    audio.setSfxEnabled(settings.sfx);
    audio.countdown(3);
    if (camera.ready) resetCameraGestures();
  }

  function setCountdownVisible(kind, number) {
    els.countdown.hidden = false;
    els.countdownReady.textContent = kind === 'resume' ? '继续' : '准备';
    els.countdownHint.textContent = kind === 'resume'
      ? '回到刚才的位置'
      : (app.mode === 'camera' ? '摊开手掌，等橘子靠近' : '对准橘子，按下抓取');
    setCountdownNumber(number);
  }

  function setCountdownNumber(number) {
    els.countdownNumber.textContent = String(number);
    els.countdownNumber.style.animation = 'none';
    void els.countdownNumber.offsetWidth;
    els.countdownNumber.style.animation = '';
  }

  function hideCountdown() {
    els.countdown.hidden = true;
  }

  function beginPlaying() {
    run.phase = 'playing';
    hideCountdown();
    setStagePlayingClass(true);
    updateHud(true);
    hidePointer();
    resetCameraGestures();
    camera.autoPauseArmedAt = now();
    audio.startMusic();
    audio.go();
    updateCameraBackground();
    updateBrowserTitle('捏橘子 · 进行中');
  }

  function updateCountdown(dt) {
    run.countdownLeft -= dt;
    if (run.countdownLeft <= 0) {
      beginPlaying();
      return;
    }
    const num = Math.ceil(run.countdownLeft);
    if (num !== run.countdownShown && num >= 1) {
      run.countdownShown = num;
      setCountdownNumber(num);
      audio.countdown(num);
    }
  }

  function cancelPendingCountdown() {
    hideCountdown();
  }

  function pauseGame(reason = 'manual') {
    if (run.phase !== 'playing') return;
    run.phase = 'paused';
    setStagePlayingClass(false);
    hidePointer();
    hideHandCursors();
    els.pauseReason.textContent = ({
      manual: '你暂停了游戏。',
      hands: '未检测到手。',
      camera: '摄像头连接中断。',
      focus: '页面失去焦点，已自动暂停。'
    })[reason] || '你暂停了游戏。';
    openOverlay(els.overlayPause, $('#btn-resume'));
    audio.pauseMusic();
    updateCameraBackground();
    if (reason === 'hands' || reason === 'camera') audio.cameraLost();
    else audio.button();
    updateHud(true);
  }

  function resumeGame() {
    if (run.phase !== 'paused') return;
    closeOverlay(els.overlayPause);
    run.phase = 'countdown';
    run.countdownKind = 'resume';
    run.countdownLeft = 3;
    run.countdownShown = 3;
    setCountdownVisible('resume', 3);
    setStagePlayingClass(false);
    updateCameraBackground();
    audio.countdown(3);
    updateHud(true);
  }

  function openRestartConfirm(fromPaused = false) {
    if (run.phase === 'playing') {
      run.phase = 'paused';
      setStagePlayingClass(false);
      hidePointer();
      hideHandCursors();
      audio.pauseMusic();
    }
    if (fromPaused) setHidden(els.overlayPause, true);
    app.confirmAction = () => { beginRound(); };
    app.confirmCancelAction = () => {
      if (fromPaused) {
        openOverlay(els.overlayPause, $('#btn-resume'));
      } else if (run.phase === 'paused') {
        resumeGame();
      }
    };
    els.confirmTitle.textContent = '重新开始？';
    els.confirmBody.textContent = fromPaused
      ? '当前得分和场上水果会被清空，重新从 3 秒倒计时开始。'
      : '当前得分和场上水果会被清空，重新从 3 秒倒计时开始。';
    els.confirmOk.textContent = '确认重开';
    els.confirmOk.className = 'btn btn-danger';
    openOverlay(els.overlayConfirm, els.confirmCancel);
  }

  function openExitConfirm() {
    if (run.phase !== 'paused' && run.phase !== 'playing') return;
    if (run.phase === 'playing') {
      run.phase = 'paused';
      setStagePlayingClass(false);
      hidePointer();
    }
    setHidden(els.overlayPause, true);
    app.confirmAction = () => { goHome(); };
    app.confirmCancelAction = () => { openOverlay(els.overlayPause, $('#btn-resume')); };
    els.confirmTitle.textContent = '退出本局？';
    els.confirmBody.textContent = '本局成绩不会写入排行榜。';
    els.confirmOk.textContent = '退出本局';
    els.confirmOk.className = 'btn btn-danger';
    openOverlay(els.overlayConfirm, els.confirmCancel);
  }

  function openClearBoardConfirm() {
    app.confirmAction = () => { clearLeaderboard(); };
    app.confirmCancelAction = () => {};
    els.confirmTitle.textContent = '清空本机记录？';
    els.confirmBody.textContent = '排行榜和个人最佳会一起删除，无法恢复。设置与昵称不受影响。';
    els.confirmOk.textContent = '清空记录';
    els.confirmOk.className = 'btn btn-danger';
    openOverlay(els.overlayConfirm, els.confirmCancel);
  }

  function confirmYes() {
    const action = app.confirmAction;
    closeOverlay(els.overlayConfirm);
    if (action) action();
    app.confirmAction = null;
    app.confirmCancelAction = null;
  }

  function confirmNo() {
    closeOverlay(els.overlayConfirm);
    const action = app.confirmCancelAction;
    app.confirmAction = null;
    app.confirmCancelAction = null;
    if (action) action();
  }

  // ---------------------------------------------------------------------------
  // Overlay helpers
  // ---------------------------------------------------------------------------
  function openOverlay(overlay, focusTarget) {
    if (!overlay) return;
    app.lastFocused = document.activeElement;
    overlay.hidden = false;
    setOverlayOpenState();
    if (focusTarget) window.setTimeout(() => focusTarget.focus({ preventScroll: true }), 30);
  }

  function closeOverlay(overlay) {
    if (!overlay) return;
    overlay.hidden = true;
    if (app.lastFocused && document.contains(app.lastFocused) && typeof app.lastFocused.focus === 'function') {
      try { app.lastFocused.focus({ preventScroll: true }); } catch (err) { /* ignore */ }
    }
    setOverlayOpenState();
  }

  function hideAllOverlays() {
    setHidden(els.overlayPause, true);
    setHidden(els.overlayConfirm, true);
    setHidden(els.overlayCamera, true);
    setHidden(els.overlaySync, true);
    setOverlayOpenState();
  }

  function anyOverlayOpen() {
    return !els.overlayPause.hidden || !els.overlayConfirm.hidden || !els.overlayCamera.hidden || !els.overlaySync.hidden;
  }

  function setOverlayOpenState() {
    stage.classList.toggle('has-overlay', anyOverlayOpen());
  }

  // ---------------------------------------------------------------------------
  // Camera mode
  // ---------------------------------------------------------------------------
  function openCameraOverlay(pendingStart) {
    camera.cancelRequested = false;
    app.cameraPendingStart = Boolean(pendingStart);
    els.cameraTitle.textContent = '摊开手，再握拳抓';
    els.cameraBody.textContent = '摄像头会跟踪你的掌心，张开手后握拳就能抓取。画面只在本地处理，不会上传、不会录制。';
    els.cameraStatus.textContent = '尚未开启摄像头';
    els.cameraStatus.className = 'camera-status';
    els.cameraEnable.disabled = false;
    els.cameraEnableLabel.textContent = '开启摄像头';
    openOverlay(els.overlayCamera, els.cameraEnable);
  }

  function closeCameraOverlay() {
    camera.cancelRequested = true;
    closeOverlay(els.overlayCamera);
    app.cameraPendingStart = false;
    if (!run.runId) showScreen('home');
  }

  async function enableCamera() {
    if (camera.starting) return;
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraStatusError('当前浏览器不支持摄像头。请改用屏幕模式。');
      return;
    }
    camera.starting = true;
    els.cameraEnable.disabled = true;
    els.cameraEnableLabel.textContent = '正在开启…';
    els.cameraStatus.textContent = '正在请求摄像头权限…';
    els.cameraStatus.className = 'camera-status is-loading';
    audio.ensure();
    try {
      if (!camera.stream) {
        camera.stream = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { facingMode: 'user', width: { ideal: 960 }, height: { ideal: 720 }, frameRate: { ideal: 30, max: 30 } }
        });
        els.camVideo.srcObject = camera.stream;
        camera.active = true;
        camera.trackEnded = false;
        camera.stream.getVideoTracks().forEach((track) => {
          track.addEventListener('ended', () => {
            camera.trackEnded = true;
            camera.active = false;
            camera.ready = false;
            stopCameraLoop();
            clearHandCursors();
            updateCameraBackground();
            if (run.phase === 'playing') pauseGame('camera');
            toast('摄像头连接中断');
          });
        });
      }
      await els.camVideo.play();
      if (els.camBackground) {
        els.camBackground.srcObject = camera.stream;
        const bgPlay = els.camBackground.play();
        if (bgPlay && typeof bgPlay.catch === 'function') bgPlay.catch(() => {});
      }
      els.cameraStatus.textContent = '正在加载手部识别…';
      await ensureHandLandmarker();
      if (camera.cancelRequested) {
        releaseCamera();
        return;
      }
      camera.ready = true;
      camera.noHandSince = 0;
      camera.handSeenAt = 0;
      startCameraLoop();
      setCameraPreviewVisible(true);
      updateCameraBackground();
      els.cameraStatus.textContent = '摄像头已就绪。摊开手掌，再握拳抓取。';
      els.cameraStatus.className = 'camera-status';
      els.cameraEnable.disabled = false;
      els.cameraEnableLabel.textContent = '开始游戏';
      audio.button();
      window.setTimeout(() => {
        if (!els.overlayCamera.hidden) {
          closeOverlay(els.overlayCamera);
          const shouldStart = app.cameraPendingStart;
          app.cameraPendingStart = false;
          if (shouldStart) beginRound();
        }
      }, 500);
    } catch (err) {
      console.warn('NieJuzi camera failed:', err);
      stopCameraStream();
      if (err && err.name === 'NotAllowedError') {
        cameraStatusError('未获得摄像头权限。请允许浏览器访问摄像头，或改用屏幕模式。');
      } else if (err && err.name === 'NotFoundError') {
        cameraStatusError('未检测到摄像头。连接摄像头后重试，或改用屏幕模式。');
      } else if (err && err.name === 'NotReadableError') {
        cameraStatusError('摄像头可能被其他程序占用。关闭占用后重试，或改用屏幕模式。');
      } else {
        cameraStatusError('手部识别组件未能加载。请检查网络后重试，或改用屏幕模式。');
      }
      audio.error();
    } finally {
      camera.starting = false;
      els.cameraEnable.disabled = false;
      if (camera.ready) els.cameraEnableLabel.textContent = '开始游戏';
      else els.cameraEnableLabel.textContent = '重试';
    }
  }

  function cameraStatusError(message) {
    els.cameraStatus.textContent = message;
    els.cameraStatus.className = 'camera-status is-error';
    els.cameraEnable.disabled = false;
    els.cameraEnableLabel.textContent = '重试';
  }

  // Domestic camera assets: avoid Google Storage/jsDelivr, which are slow or
  // blocked on many mainland mobile networks. Both the wasm runtime and the
  // model tarball come from the npmmirror CDN.
  const HAND_CDN = 'https://registry.npmmirror.com';
  const HAND_TASKS_PATH = '@mediapipe/tasks-vision/0.10.14/files';
  const HAND_MODEL_TARBALL = `${HAND_CDN}/expo-vision-camera-v4-mediapipe/-/expo-vision-camera-v4-mediapipe-1.4.0.tgz`;
  const HAND_MODEL_PATH = 'package/hand_landmarker.task';
  const PAKO_CDN = `${HAND_CDN}/pako/2.1.0/files/dist/pako.min.js`;

  function setCameraLoadingStatus(text) {
    if (!els.cameraStatus) return;
    els.cameraStatus.textContent = text;
    els.cameraStatus.className = 'camera-status is-loading';
  }

  function extractTarEntry(buffer, wantedPath) {
    const decoder = new TextDecoder();
    let offset = 0;
    while (offset + 512 <= buffer.byteLength) {
      const header = new Uint8Array(buffer, offset, 512);
      const name = decoder.decode(header.subarray(0, 100)).replace(/\0.*$/s, '');
      if (!name) break;
      const sizeField = decoder.decode(header.subarray(124, 136)).replace(/\0.*$/s, '').trim();
      const size = parseInt(sizeField, 8);
      if (!Number.isFinite(size) || size < 0) break;
      const dataStart = offset + 512;
      if (name === wantedPath || name.endsWith('/' + wantedPath)) {
        return new Uint8Array(buffer, dataStart, size);
      }
      offset = dataStart + Math.ceil(size / 512) * 512;
    }
    return null;
  }

  function loadExternalScript(url) {
    return new Promise((resolve, reject) => {
      const script = document.createElement('script');
      script.src = url;
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error('脚本加载失败'));
      document.head.append(script);
    });
  }

  async function decompressTarResponse(response) {
    if (typeof DecompressionStream === 'function') {
      const decompressed = response.body.pipeThrough(new DecompressionStream('gzip'));
      return new Response(decompressed).arrayBuffer();
    }
    // Older iOS/Android browsers: use pako only when the native gzip stream is
    // unavailable. It comes from the same domestic npmmirror CDN.
    if (!window.pako) await loadExternalScript(PAKO_CDN);
    if (!window.pako || typeof window.pako.ungzip !== 'function') {
      throw new Error('当前浏览器无法解压手部识别模型，请改用屏幕模式。');
    }
    const compressed = new Uint8Array(await response.arrayBuffer());
    const inflated = window.pako.ungzip(compressed);
    return inflated.buffer.slice(inflated.byteOffset, inflated.byteOffset + inflated.byteLength);
  }

  async function loadHandModelBuffer() {
    if (camera.modelBuffer) return camera.modelBuffer;
    setCameraLoadingStatus('正在下载手部识别组件…');
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 45000);
    try {
      const response = await fetch(HAND_MODEL_TARBALL, {
        signal: controller.signal,
        mode: 'cors',
        credentials: 'omit',
        cache: 'force-cache'
      });
      if (!response.ok) throw new Error(`识别模型下载失败 (${response.status})`);
      setCameraLoadingStatus('正在解析手部识别模型…');
      const tarBuffer = await decompressTarResponse(response);
      const model = extractTarEntry(tarBuffer, HAND_MODEL_PATH);
      if (!model || model.byteLength < 1000000) throw new Error('手部识别模型内容不完整');
      camera.modelBuffer = model;
      return model;
    } finally {
      window.clearTimeout(timeout);
    }
  }

  async function ensureHandLandmarker() {
    if (camera.landmarker) return;
    if (!camera.visionModule) {
      setCameraLoadingStatus('正在加载手部识别组件…');
      const moduleUrl = `${HAND_CDN}/${HAND_TASKS_PATH}/vision_bundle.mjs`;
      const wasmUrl = `${HAND_CDN}/${HAND_TASKS_PATH}/wasm`;
      camera.visionModule = await import(/* webpackIgnore: true */ moduleUrl);
      camera.fileset = await camera.visionModule.FilesetResolver.forVisionTasks(wasmUrl);
    }
    setCameraLoadingStatus('正在启动手部识别…');
    camera.landmarker = await createHandLandmarker(camera.forceCpu ? 'CPU' : 'GPU', camera.forceCpu);
  }

  async function createHandLandmarker(delegate, alreadyFellBack = false) {
    const modelBuffer = await loadHandModelBuffer();
    const options = {
      baseOptions: { modelAssetBuffer: modelBuffer, delegate },
      runningMode: 'VIDEO',
      numHands: 2,
      minHandDetectionConfidence: 0.6,
      minHandPresenceConfidence: 0.55,
      minTrackingConfidence: 0.55
    };
    try {
      return await camera.visionModule.HandLandmarker.createFromOptions(camera.fileset, options);
    } catch (err) {
      if (delegate === 'GPU' && !alreadyFellBack) {
        camera.forceCpu = true;
        options.baseOptions.delegate = 'CPU';
        return camera.visionModule.HandLandmarker.createFromOptions(camera.fileset, options);
      }
      throw err;
    }
  }

  async function fallbackCameraToCpu() {
    if (camera.switchingToCpu || camera.cpuFallbackTried || !camera.visionModule) return;
    camera.switchingToCpu = true;
    camera.cpuFallbackTried = true;
    try {
      const previous = camera.landmarker;
      camera.landmarker = null;
      if (previous && typeof previous.close === 'function') {
        try { previous.close(); } catch (err) { /* ignore */ }
      }
      camera.forceCpu = true;
      camera.landmarker = await createHandLandmarker('CPU', true);
      console.info('NieJuzi hand tracking switched to CPU fallback.');
    } catch (err) {
      console.warn('NieJuzi CPU hand tracking failed:', err);
      toast('手部识别未能启动，请改用屏幕模式');
      if (run.phase === 'playing') pauseGame('camera');
    } finally {
      camera.switchingToCpu = false;
    }
  }

  function startCameraLoop() {
    if (!camera.landmarker || camera.loopId) return;
    const tick = () => {
      if (!camera.active || !camera.landmarker) {
        camera.loopId = 0;
        return;
      }
      if (camera.switchingToCpu) return;
      camera.loopId = requestAnimationFrame(tick);
      if (document.hidden) return;
      const video = els.camVideo;
      if (video.readyState < 2 || !video.videoWidth) return;
      if (video.currentTime === camera.lastVideoTime) return;
      camera.lastVideoTime = video.currentTime;
      try {
        const result = camera.landmarker.detectForVideo(video, performance.now());
        processHands(result ? result.landmarks : []);
      } catch (err) {
        if (!camera.forceCpu && !camera.switchingToCpu) {
          fallbackCameraToCpu();
        } else {
          console.warn('NieJuzi hand detection failed:', err);
        }
      }
    };
    camera.loopId = requestAnimationFrame(tick);
  }

  function stopCameraLoop() {
    if (camera.loopId) cancelAnimationFrame(camera.loopId);
    camera.loopId = 0;
  }

  function stopCameraStream() {
    stopCameraLoop();
    if (camera.stream) camera.stream.getTracks().forEach((track) => { try { track.stop(); } catch (err) { /* ignore */ } });
    camera.stream = null;
    camera.active = false;
    camera.ready = false;
    camera.handSeenAt = 0;
    if (els.camVideo) els.camVideo.srcObject = null;
    if (els.camBackground) els.camBackground.srcObject = null;
    setCameraPreviewVisible(false);
    updateCameraBackground();
    clearHandCursors();
  }

  function releaseCamera() {
    stopCameraStream();
    camera.hands.clear();
    if (camera.landmarker && typeof camera.landmarker.close === 'function') {
      try { camera.landmarker.close(); } catch (err) { /* ignore */ }
    }
    camera.landmarker = null;
  }

  function setCameraPreviewVisible(visible) {
    if (!els.camPreview) return;
    els.camPreview.hidden = !visible;
    els.camPreview.classList.toggle('is-preview-off', !settings.cameraPreview);
    updateCameraBackground();
  }

  function updateCameraBackground() {
    if (!els.camBgLayer) return;
    const inRound = app.screen === null && ['countdown', 'playing', 'paused', 'roundOver'].includes(run.phase);
    const show = Boolean(settings.cameraBackground && camera.active && inRound);
    els.camBgLayer.hidden = !show;
    if (!show || !els.camBackground) return;
    if (els.camBackground.srcObject !== camera.stream) els.camBackground.srcObject = camera.stream;
    const playing = els.camBackground.play();
    if (playing && typeof playing.catch === 'function') playing.catch(() => {});
  }

  function resetCameraGestures() {
    camera.hands.forEach((hand) => {
      hand.state = 'open';
      hand.closeFrames = 0;
      hand.openFrames = 0;
      hand.cooldownUntil = 0;
      hand.lastSeen = now();
      hand.hasTriggered = false;
    });
    camera.handSeenAt = now();
    camera.noHandSince = 0;
    camera.autoPauseArmedAt = now();
    updateHandCursorElements();
  }

  function handOpenness(marks) {
    const wrist = marks[0];
    const fingerSets = [
      { mcp: marks[5], pip: marks[6], tip: marks[8] },
      { mcp: marks[9], pip: marks[10], tip: marks[12] },
      { mcp: marks[13], pip: marks[14], tip: marks[16] },
      { mcp: marks[17], pip: marks[18], tip: marks[20] }
    ];
    let score = 0;
    for (const finger of fingerSets) {
      const mcpDist = Math.hypot(finger.mcp.x - wrist.x, finger.mcp.y - wrist.y);
      const tipDist = Math.hypot(finger.tip.x - wrist.x, finger.tip.y - wrist.y);
      const ratio = tipDist / Math.max(mcpDist, 0.035);
      const distanceOpen = clamp((ratio - 1.06) / 0.58, 0, 1);
      const ax = finger.pip.x - finger.mcp.x;
      const ay = finger.pip.y - finger.mcp.y;
      const bx = finger.tip.x - finger.pip.x;
      const by = finger.tip.y - finger.pip.y;
      const len = Math.hypot(ax, ay) * Math.hypot(bx, by);
      const bend = len > 0.00001 ? Math.acos(clamp((ax * bx + ay * by) / len, -1, 1)) : 1.2;
      const angleOpen = clamp((0.78 - bend) / 0.62, 0, 1);
      score += distanceOpen * 0.62 + angleOpen * 0.38;
    }
    return clamp(score / fingerSets.length, 0, 1);
  }

  function palmPoint(marks) {
    const indices = [0, 5, 9, 13, 17];
    let x = 0;
    let y = 0;
    for (const index of indices) {
      x += marks[index].x;
      y += marks[index].y;
    }
    return { x: x / indices.length, y: y / indices.length };
  }

  function processHands(landmarksList) {
    const nowMs = now();
    if (!landmarksList || landmarksList.length === 0) {
      if (!camera.noHandSince) camera.noHandSince = nowMs;
      if (camera.handSeenAt && nowMs - camera.handSeenAt > HAND_LOST_MS) hideHandCursors();
      if (run.phase === 'playing' && camera.noHandSince && nowMs - camera.noHandSince > AUTO_PAUSE_HAND_MS && nowMs - camera.autoPauseArmedAt > 1200) {
        pauseGame('hands');
      }
      return;
    }
    camera.noHandSince = 0;
    camera.handSeenAt = nowMs;
    const maxHands = Math.min(landmarksList.length, 2);
    for (let index = 0; index < maxHands; index += 1) {
      const marks = landmarksList[index];
      if (!marks || marks.length < 21) continue;
      const openness = handOpenness(marks);
      const palm = palmPoint(marks);
      const mapped = mapCameraPoint(palm.x, palm.y);
      let hand = camera.hands.get(index);
      if (!hand) {
        hand = {
          state: openness <= HAND_FIST_ENTER ? 'closed' : 'open',
          closeFrames: 0,
          openFrames: 0,
          cooldownUntil: 0,
          x: mapped.x,
          y: mapped.y,
          lastSeen: nowMs
        };
        camera.hands.set(index, hand);
      }
      hand.x = lerp(hand.x, mapped.x, 0.5);
      hand.y = lerp(hand.y, mapped.y, 0.5);
      hand.lastSeen = nowMs;
      hand.openness = openness;
      if (run.phase === 'playing' && !anyOverlayOpen() && app.screen === null) {
        if (openness <= HAND_FIST_ENTER) {
          hand.closeFrames += 1;
          hand.openFrames = 0;
          if (hand.closeFrames >= 2 && hand.state !== 'closed' && nowMs >= hand.cooldownUntil) {
            hand.state = 'closed';
            triggerCameraGrab(hand.x, hand.y, index);
          }
        } else if (openness >= HAND_OPEN_EXIT) {
          hand.openFrames += 1;
          hand.closeFrames = 0;
          if (hand.openFrames >= 2 && hand.state === 'closed') {
            hand.state = 'open';
            hand.cooldownUntil = nowMs + COOLDOWN_MS;
          }
        }
      } else {
        hand.closeFrames = 0;
        hand.openFrames = 0;
        if (openness >= HAND_OPEN_EXIT) hand.state = 'open';
      }
    }
    camera.hands.forEach((hand) => {
      if (nowMs - hand.lastSeen > HAND_LOST_MS) {
        hand.state = 'open';
      }
    });
    updateHandCursorElements();
  }

  function mapCameraPoint(x, y) {
    const u = 1 - x;
    const mappedX = clamp(0.5 + (u - 0.5) * 1.06, 0.04, 0.96) * W;
    const mappedY = clamp(0.5 + (y - 0.5) * 1.06, 0.04, 0.96) * H;
    return { x: mappedX, y: mappedY };
  }

  function ensureHandCursorElements() {
    if (camera.cursors.length) return;
    for (let i = 0; i < 2; i += 1) {
      const cursor = document.createElement('div');
      cursor.className = 'hand-cursor';
      const dot = document.createElement('span');
      cursor.append(dot);
      els.handsLayer.append(cursor);
      camera.cursors.push(cursor);
    }
  }

  function updateHandCursorElements() {
    ensureHandCursorElements();
    const nowMs = now();
    camera.cursors.forEach((cursor, index) => {
      const hand = camera.hands.get(index);
      const visible = ['countdown', 'playing'].includes(run.phase) && hand && nowMs - hand.lastSeen <= HAND_LOST_MS && !anyOverlayOpen();
      cursor.classList.toggle('is-visible', Boolean(visible));
      cursor.classList.toggle('is-grabbing', Boolean(hand && hand.state === 'closed'));
      cursor.classList.toggle('is-pinching', Boolean(hand && hand.state === 'closed'));
      if (visible) {
        cursor.style.left = `${(hand.x / W) * 100}%`;
        cursor.style.top = `${(hand.y / H) * 100}%`;
      }
    });
  }

  function hideHandCursors() {
    camera.cursors.forEach((cursor) => cursor.classList.remove('is-visible', 'is-scan-warning'));
  }

  function clearHandCursors() {
    camera.cursors.forEach((cursor) => {
      cursor.classList.remove('is-visible', 'is-pinching', 'is-grabbing', 'is-scan-warning');
    });
  }

  function triggerCameraGrab(x, y, handIndex = null) {
    resolveGrab(x, y, 'camera', handIndex);
  }

  // ---------------------------------------------------------------------------
  // Round flow
  // ---------------------------------------------------------------------------
  function currentComboWindow() {
    const cfg = currentConfig();
    return cfg.comboWindow + (run.costume && run.costume.skillId === 'combo' ? 0.8 : 0);
  }

  function updateGame(dt) {
    run.elapsed += dt;
    run._lastDt = dt;
    run.timeLeft = Math.max(0, ROUND_SECONDS - run.elapsed);
    updateTimerUi();
    if (run.timeLeft <= 0) {
      endRound('time');
      return;
    }
    if (run.combo > 0) {
      run.comboLeft -= dt;
      if (els.comboBadge && !els.comboBadge.hidden) {
        const cfg = currentConfig();
        const ratio = clamp(run.comboLeft / currentComboWindow(), 0, 1);
        els.comboBadge.style.setProperty('--combo-left', String(ratio));
        els.comboBadge.classList.toggle('is-cooling', run.comboLeft <= 1.1);
      }
      if (run.comboLeft <= 0) {
        run.combo = 0;
        run.comboLeft = 0;
        updateComboUi();
      }
    }
    updateSpawns(dt);
    updateFruits(dt);
    updateEffects(dt);
    updateDangerScan();
    updateCameraAutoPause();
  }

  function updateTimerUi() {
    const seconds = Math.ceil(run.timeLeft);
    if (seconds !== run.lastTimerSecond) {
      run.lastTimerSecond = seconds;
      updateHud();
      if (seconds <= LAST_WARNING && seconds >= 1 && run.lastWarningShown !== seconds) {
        run.lastWarningShown = seconds;
        audio.warn(seconds);
      }
    }
  }

  function updateCameraAutoPause() {
    if (app.mode !== 'camera' || !camera.active) return;
    const t = now();
    if (!camera.noHandSince) return;
    if (t - camera.noHandSince > AUTO_PAUSE_HAND_MS && t - camera.autoPauseArmedAt > 1200) {
      pauseGame('hands');
    }
  }

  function durianNearPoint(point, scale = 1.7) {
    if (!point) return false;
    return run.fruits.some((fruit) => {
      if (fruit.type !== 'durian' || !fruit.hittable) return false;
      return Math.hypot(fruit.x - point.x, fruit.y - point.y) <= fruit.r * scale;
    });
  }

  function updateDangerScan() {
    const active = run.phase === 'playing' && run.costume && run.costume.skillId === 'scan';
    if (!active) {
      if (els.pointer) els.pointer.classList.remove('is-scan-warning');
      camera.cursors.forEach((cursor) => cursor.classList.remove('is-scan-warning'));
      return;
    }
    if (app.mode === 'camera') {
      camera.cursors.forEach((cursor, index) => {
        const hand = camera.hands.get(index);
        const visible = cursor.classList.contains('is-visible') && hand;
        const danger = visible && durianNearPoint({ x: hand.x, y: hand.y });
        cursor.classList.toggle('is-scan-warning', Boolean(danger));
      });
      if (els.pointer) els.pointer.classList.remove('is-scan-warning');
    } else {
      const danger = run.pointerDown || input.lastPoint ? durianNearPoint(input.lastPoint) : false;
      if (els.pointer) els.pointer.classList.toggle('is-scan-warning', Boolean(danger));
      camera.cursors.forEach((cursor) => cursor.classList.remove('is-scan-warning'));
    }
  }

  function currentConfig() {
    return difficultyConfig(app.difficulty);
  }

  function rollWaveTypes(count, durianChance, intro) {
    const types = [];
    for (let i = 0; i < count; i += 1) {
      types.push(Math.random() < durianChance ? 'durian' : 'orange');
    }
    return types;
  }

  function applyCostumeWaveTypes(types, intro) {
    if (intro || !run.costume) return types;
    const state = run.skillState;
    if (run.costume.skillId === 'popcorn' && state && state.popcornReady > 0 && types.includes('durian')) {
      const index = types.indexOf('durian');
      types[index] = 'popcorn';
      state.popcornReady -= 1;
      state.popcornUsed += 1;
      showSkillAlert('爆米花桶出现 · 抓中 +3', 'good', 1000);
      updateSkillChip();
    }
    return types;
  }

  function spawnWaveNow(types, intro) {
    const wave = {
      id: ++run.waveSeq,
      types: types.slice(),
      intro: Boolean(intro),
      hasDurian: types.includes('durian'),
      hasOrange: types.includes('orange'),
      duriansSpawned: types.filter((type) => type === 'durian').length,
      duriansSafe: 0,
      duriansCaught: 0,
      orangesCaught: 0,
      firstOrangeCaught: false,
      treasureAwarded: false
    };
    if (!run.waveMap) run.waveMap = new Map();
    run.waveMap.set(wave.id, wave);
    for (const type of types) spawnFruit(type, { intro, waveId: wave.id });
    return wave;
  }

  function spawnWave(options = {}) {
    const cfg = currentConfig();
    const intro = Boolean(options.intro);
    const wanted = Number.isFinite(options.count) ? options.count : randInt(WAVE_COUNT_MIN, WAVE_COUNT_MAX);
    const count = clamp(Math.round(wanted), WAVE_COUNT_MIN, WAVE_COUNT_MAX);
    const durianChance = intro ? 0 : clamp(Number.isFinite(options.durianChance) ? options.durianChance : cfg.durianRatio / 100, 0, 1);
    const types = applyCostumeWaveTypes(rollWaveTypes(count, durianChance, intro), intro);
    // The harbour commander gets a 0.8 s pre-wave warning for the first three
    // post-warm-up waves that actually contain a durian. The wave is queued
    // and spawned by updateSpawns when the warning finishes.
    if (!intro && run.costume && run.costume.skillId === 'warning' && types.includes('durian') && run.skillState.warningWaves < 3) {
      run.skillState.warningWaves += 1;
      run.pendingWave = { types, left: 0.8 };
      showSkillAlert('前方有刺 · 榴莲波 0.8 秒后出现', 'warning', 800);
      updateSkillChip();
      return 'pending';
    }
    spawnWaveNow(types, intro);
    return 'spawned';
  }

  function updateSpawns(dt) {
    const cfg = currentConfig();
    if (run.elapsed < INTRO_SECONDS) {
      run.waveTimer -= dt;
      if (run.waveTimer <= 0) {
        spawnWave({ intro: true, count: randInt(WAVE_COUNT_MIN, WAVE_COUNT_MAX) });
        run.waveTimer = rand(INTRO_WAVE_MIN, INTRO_WAVE_MAX);
      }
      return;
    }
    if (!run.introDone) {
      run.introDone = true;
      run.waveTimer = rand(0.05, 0.35);
      toast('热身结束 · 水果随机成波出现', 1700);
      audio.warn(10);
    }
    if (run.pendingWave) {
      run.pendingWave.left -= dt;
      if (run.pendingWave.left <= 0) {
        const pending = run.pendingWave;
        run.pendingWave = null;
        hideSkillAlert();
        spawnWaveNow(pending.types, false);
        run.waveTimer = rand(cfg.waveMin, cfg.waveMax);
        updateSkillChip();
      }
      return;
    }
    run.waveTimer -= dt;
    if (run.waveTimer <= 0) {
      const result = spawnWave({ intro: false, count: randInt(WAVE_COUNT_MIN, WAVE_COUNT_MAX), durianChance: cfg.durianRatio / 100 });
      if (result !== 'pending') run.waveTimer = rand(cfg.waveMin, cfg.waveMax);
    }
  }

  function currentSpeedMultiplier() {
    const cfg = currentConfig();
    if (run.elapsed < INTRO_SECONDS) return INTRO_SPEED;
    const progress = clamp((run.elapsed - INTRO_SECONDS) / Math.max(1, ROUND_SECONDS - INTRO_SECONDS), 0, 1);
    const base = lerp(cfg.speedStart, cfg.speedEnd, progress);
    const comboBoost = clamp(run.combo * cfg.comboBoost, 0, cfg.comboMax);
    return base * (1 + comboBoost);
  }

  function spanSafeX() {
    return { min: 176, max: 904 };
  }

  function spawnFruit(type, options = {}) {
    const intro = Boolean(options.intro);
    const isDurian = type === 'durian';
    const isPopcorn = type === 'popcorn';
    const S = currentSpeedMultiplier();
    const { min, max } = spanSafeX();
    const startX = rand(min, max);
    const dir = Math.random() < 0.5 ? -1 : 1;
    const driftAmount = intro ? rand(90, 240) : rand(130, isDurian ? 300 : 380);
    let drift = driftAmount * dir;
    let endX = clamp(startX + drift, min, max);
    if (Math.abs(endX - startX) < (intro ? 80 : 130)) {
      endX = clamp(startX - drift, min, max);
      if (Math.abs(endX - startX) < (intro ? 80 : 130)) {
        endX = startX < 540 ? startX + (intro ? 110 : 170) : startX - (intro ? 110 : 170);
      }
    }
    const T0 = intro ? rand(1.85, 2.05) : (isDurian ? rand(1.75, 2.0) : rand(1.6, 1.85));
    const T = clamp(T0 / S, 1.08, intro ? 2.6 : (isDurian ? 2.5 : 2.2));
    const h = intro ? rand(780, 980) : (isDurian ? rand(930, 1150) : rand(860, 1100));
    const fruit = {
      id: ++fruitSeq.value,
      type: isDurian ? 'durian' : (isPopcorn ? 'popcorn' : 'orange'),
      waveId: Number.isFinite(options.waveId) ? options.waveId : null,
      startX,
      endX,
      startY: 1720,
      x: startX,
      y: 1720,
      h,
      T,
      age: 0,
      r: isDurian ? 108 : 100,
      hitScale: isDurian ? 0.92 : 1.14,
      wobble: rand(0, Math.PI * 2),
      active: true,
      hittable: false,
      opacity: 1,
      safe: false,
      intro
    };
    run.fruits.push(fruit);
    return true;
  }

  function updateFruits(dt) {
    const alive = [];
    for (const fruit of run.fruits) {
      fruit.age += dt;
      const t = clamp(fruit.age / fruit.T, 0, 1.25);
      const p = Math.min(t, 1);
      fruit.x = lerp(fruit.startX, fruit.endX, p);
      fruit.y = fruit.startY - 4 * fruit.h * p * (1 - p);
      if (fruit.age <= fruit.T) {
        fruit.hittable = true;
        fruit.opacity = 1;
      } else {
        fruit.hittable = false;
        fruit.opacity = Math.max(0, 1 - (fruit.age - fruit.T) / 0.15);
        if (!fruit.safe) {
          fruit.safe = true;
          onFruitSafelyFell(fruit);
        }
      }
      if (fruit.age <= fruit.T + 0.16) alive.push(fruit);
    }
    run.fruits = alive;
  }

  function maybeAwardTreasure(wave) {
    if (!wave || !run.costume || run.costume.skillId !== 'treasure' || !run.skillState) return;
    if (wave.treasureAwarded || !wave.hasDurian || !wave.hasOrange) return;
    if (wave.orangesCaught < 1 || wave.duriansSpawned < 1 || wave.duriansSafe < wave.duriansSpawned) return;
    if (run.skillState.treasureBonus >= 5) return;
    wave.treasureAwarded = true;
    run.skillState.treasureBonus += 1;
    addSkillScore(1, W / 2, 820, '金币 +1');
    showSkillAlert('险中夺宝 · 金币 +1', 'good', 900);
    updateSkillChip();
  }

  function onFruitSafelyFell(fruit) {
    if (!run.costume || !fruit.waveId || !run.waveMap) return;
    const wave = run.waveMap.get(fruit.waveId);
    if (!wave) return;
    if (fruit.type === 'durian') wave.duriansSafe += 1;
    maybeAwardTreasure(wave);
  }

  function updateEffects(dt) {
    for (const particle of run.particles) {
      particle.age += dt;
      particle.x += particle.vx * dt;
      particle.y += particle.vy * dt;
      particle.vy += particle.gravity * dt;
      particle.rot += particle.vr * dt;
    }
    run.particles = run.particles.filter((p) => p.age < p.life);
    for (const burst of run.bursts) burst.age += dt;
    run.bursts = run.bursts.filter((b) => b.age < b.life);
    for (const ring of run.rings) ring.age += dt;
    run.rings = run.rings.filter((r) => r.age < r.life);
    for (const splat of run.splats) splat.age += dt;
    run.splats = run.splats.filter((s) => s.age < s.life);
    for (const splash of run.splashes) splash.age += dt;
    run.splashes = run.splashes.filter((s) => s.age < s.life);
    if (run.particles.length > 140) run.particles.splice(0, run.particles.length - 140);
    for (const floater of run.floaters) {
      floater.age += dt;
      floater.y -= 58 * dt;
    }
    run.floaters = run.floaters.filter((f) => f.age < f.life);
  }

  function effectiveDurianPenalty() {
    const cfg = currentConfig();
    const reduction = run.costume && run.costume.skillId === 'lenient' ? 2 : 0;
    return Math.max(0, cfg.penalty - reduction);
  }

  function activeMitigation(hasDurian) {
    if (!hasDurian || !run.costume || !run.skillState) return null;
    const state = run.skillState;
    if (run.costume.skillId === 'lightning' && state.lightningAvailable) return 'lightning';
    if (run.costume.skillId === 'save' && state.saveAvailable) return 'save';
    if (run.costume.skillId === 'shield' && state.shields > 0) return 'shield';
    return null;
  }

  function applyOrangeSkill(fruit) {
    if (!run.costume || !run.skillState) return;
    const skill = run.costume.skillId;
    const state = run.skillState;
    const count = run.orangeTotal;
    const wave = fruit.waveId && run.waveMap ? run.waveMap.get(fruit.waveId) : null;
    let bonus = 0;
    let label = '';
    if (skill === 'rescue' && fruit.T > 0 && fruit.age / fruit.T > 0.5) {
      state.rescued += 1;
      if (state.rescued % 4 === 0 && state.rescueBonus < 4) {
        bonus = 1;
        state.rescueBonus += 1;
        label = '救回 +1';
      }
    } else if (skill === 'juice' && count % 6 === 0 && state.juiceBottles < 6) {
      bonus = 1;
      state.juiceBottles += 1;
      label = '橘汁 +1';
    } else if (skill === 'captain' && run.elapsed >= INTRO_SECONDS && wave && !wave.firstOrangeCaught) {
      wave.firstOrangeCaught = true;
      if (state.captainBonus < 8) {
        bonus = 1;
        state.captainBonus += 1;
        label = '首捞 +1';
      }
    } else if (skill === 'mail') {
      const rewards = { 8: 2, 16: 3, 24: 4 };
      if (rewards[count]) {
        bonus = rewards[count];
        state.mailDelivered += 1;
        label = `信件 +${bonus}`;
      } else if (count > 24 && count % 8 === 0) {
        bonus = 3;
        state.mailDelivered += 1;
        label = '急件 +3';
      }
    } else if (skill === 'disco') {
      if (state.discoRemaining > 0) {
        bonus = 2;
        state.discoRemaining -= 1;
        label = '聚光 +2';
        if (state.discoRemaining <= 0) {
          state.discoProgress = 0;
          setDiscoGlow(false);
          updateSkillChip();
        }
      } else {
        state.discoProgress += 1;
        if (state.discoProgress >= 5) {
          state.discoProgress = 0;
          state.discoRemaining = 4;
          setDiscoGlow(true);
          showSkillAlert('全场聚光 · 接下来 4 颗双倍', 'good', 900);
        }
      }
    }
    if (skill === 'popcorn' && count > 0 && count % 8 === 0 && state.popcornUsed + state.popcornReady < 3) {
      state.popcornReady += 1;
      showSkillAlert('爆米花已备好 · 下一波榴莲变爆米花', 'good', 1000);
      updateSkillChip();
    }
    if (skill === 'save' && count >= 10 && !state.saveAvailable && state.saveUsed === 0) {
      state.saveAvailable = true;
      showSkillAlert('关键扑救就绪 · 可挡一次榴莲', 'good', 1000);
    }
    if (skill === 'shield' && count >= 20 && !state.shield20Added && state.shields < 2) {
      state.shield20Added = true;
      state.shields += 1;
      showSkillAlert('第二面鼓盾已获得', 'good', 1000);
    }
    if (bonus > 0) {
      addSkillScore(bonus, fruit.x, fruit.y - 56, label);
    }
    updateSkillChip();
  }

  function resolveGrab(x, y, source = 'screen', handIndex = null) {
    if (run.phase !== 'playing' || anyOverlayOpen() || app.screen !== null) return;
    const cfg = currentConfig();
    if (source === 'screen') {
      addPointerPinch(x, y);
    }
    audio.press();
    const intro = run.elapsed < INTRO_SECONDS;
    const cameraScale = cfg.cameraAssist * (intro ? 1.22 : 1);
    const candidates = run.fruits.filter((fruit) => {
      if (!fruit.hittable) return false;
      let radius;
      if (source === 'camera') {
        radius = fruit.type === 'durian'
          ? fruit.r * Math.min(1.35, cameraScale * 0.78)
          : fruit.r * cameraScale;
      } else {
        radius = fruit.r * (fruit.type === 'durian' ? 0.98 : 1.18);
      }
      fruit._grabRadius = radius;
      return Math.hypot(fruit.x - x, fruit.y - y) <= radius;
    });
    if (candidates.length === 0) {
      addEmptyRipple(x, y);
      audio.empty();
      if (source === 'screen') addPointerShake();
      return;
    }
    const hasDurian = candidates.some((fruit) => fruit.type === 'durian');
    const mitigation = activeMitigation(hasDurian);
    const groups = groupCandidates(candidates);
    const scoredIds = new Set();
    let gained = 0;
    let popcornGained = 0;
    let comboBefore = run.combo;
    const scoreOrange = (fruit) => {
      if (fruit.type !== 'orange' || fruit.hittable === false) return;
      fruit.hittable = false;
      gained += 1;
      run.orangeTotal = (run.orangeTotal || 0) + 1;
      if (run.elapsed < INTRO_SECONDS) run.introOrangeCount += 1;
      if (currentSpeedMultiplier() >= 1.5) run.lateSpeedPicks += 1;
      scoredIds.add(fruit.id);
      addOrangeSplash(fruit.x, fruit.y);
      const wave = fruit.waveId && run.waveMap ? run.waveMap.get(fruit.waveId) : null;
      if (wave) {
        wave.orangesCaught += 1;
        maybeAwardTreasure(wave);
      }
      applyOrangeSkill(fruit);
    };
    const scorePopcorn = (fruit) => {
      if (fruit.type !== 'popcorn' || fruit.hittable === false) return;
      fruit.hittable = false;
      popcornGained += 1;
      scoredIds.add(fruit.id);
      addSplat(fruit.x, fruit.y, { count: 8, radius: 82, colors: ['#f4d36b', '#f8e1a3', '#b95b25'] });
      addSkillScore(3, fruit.x, fruit.y - 48, '爆米花 +3', '#a67c1d');
      showSkillAlert('爆米花桶 +3 分', 'good', 800);
    };
    if (hasDurian && !mitigation) {
      // Preserve the original rule: if a group contains a durian, that group
      // is a failure; unrelated safe groups still score their oranges.
      for (const group of groups) {
        if (group.some((fruit) => fruit.type === 'durian')) continue;
        group.forEach((fruit) => {
          if (fruit.type === 'orange') scoreOrange(fruit);
          else if (fruit.type === 'popcorn') scorePopcorn(fruit);
        });
      }
    } else {
      candidates.forEach((fruit) => {
        if (fruit.type === 'orange') scoreOrange(fruit);
        else if (fruit.type === 'popcorn') scorePopcorn(fruit);
      });
    }
    if (gained > 0 || popcornGained > 0) {
      run.score += gained;
      if (gained > 0) {
        run.combo += gained;
        const comboWindow = currentComboWindow();
        run.comboLeft = comboWindow;
        run.maxCombo = Math.max(run.maxCombo, run.combo);
        if (run.costume && run.costume.skillId === 'multi' && gained >= 2 && run.skillState.multiBonus < 5) {
          run.skillState.multiBonus += 1;
          addSkillScore(1, x, y - 70, '二垒安打 +1');
        }
        if (run.costume && run.costume.skillId === 'combo') {
          const beforeMilestone = Math.floor(comboBefore / 6);
          const afterMilestone = Math.floor(run.combo / 6);
          const gainedMilestones = Math.max(0, afterMilestone - beforeMilestone);
          const points = Math.min(gainedMilestones * 2, Math.max(0, 10 - run.skillState.comboBonus));
          if (points > 0) {
            run.skillState.comboBonus += points;
            addSkillScore(points, x, y - 96, `连击 +${points}`);
          }
        }
        updateComboUi(true);
      }
      updateHud();
      bumpScoreHud();
      if (gained > 0) addFloater(x, y - 38, `+${gained}`, gained > 1 ? 132 : 104);
      if (!hasDurian || mitigation) audio.hit(gained || popcornGained);
    }
    if (source === 'camera' && Number.isInteger(handIndex) && gained > 0) {
      run.handGrabCount[handIndex] = (run.handGrabCount[handIndex] || 0) + gained;
    }
    if (hasDurian) {
      run.durianHits += 1;
    }
    if (hasDurian && !mitigation) {
      const durian = candidates.find((fruit) => fruit.type === 'durian');
      const actualPenalty = Math.min(run.score, effectiveDurianPenalty());
      if (actualPenalty > 0) {
        run.score -= actualPenalty;
        updateHud();
      }
      run.penaltyTaken = actualPenalty;
      run.penaltyTotal += actualPenalty;
      run.combo = 0;
      run.comboLeft = 0;
      run.skillState.saveAvailable = false;
      setDiscoGlow(false);
      updateComboUi();
      if (durian) {
        addDurianImpact(durian.x, durian.y);
        if (actualPenalty > 0) addFloater(durian.x, durian.y - 80, `-${actualPenalty}`, 116, '#8d2e27');
      }
      run.fruits = run.fruits.filter((fruit) => !scoredIds.has(fruit.id));
      endRound('durian');
      return;
    }
    if (hasDurian && mitigation) {
      const durian = candidates.find((fruit) => fruit.type === 'durian');
      run.combo = 0;
      run.comboLeft = 0;
      run.skillState.saveAvailable = false;
      if (mitigation === 'lightning') {
        run.skillState.lightningAvailable = false;
        const extra = candidates.filter((fruit) => fruit.type === 'durian').length;
        if (extra > 0) {
          addSkillScore(extra, x, y - 118, `点刺成橘 +${extra}`, '#7c895d');
        }
        showSkillAlert('闪电救场 · 榴莲变橘子', 'good', 1000);
      } else if (mitigation === 'save') {
        run.skillState.saveUsed = 1;
        const actualPenalty = Math.min(run.score, effectiveDurianPenalty());
        if (actualPenalty > 0) {
          run.score -= actualPenalty;
          run.penaltyTotal += actualPenalty;
          run.penaltyTaken = actualPenalty;
          addFloater(durian ? durian.x : x, (durian ? durian.y : y) - 80, `-${actualPenalty}`, 100, '#8d2e27');
        }
        showSkillAlert(`关键扑救 · 继续游戏${actualPenalty ? ` · -${actualPenalty}` : ''}`, 'save', 1100);
      } else if (mitigation === 'shield') {
        run.skillState.shields -= 1;
        showSkillAlert('重鼓护场 · 免罚救场', 'good', 1000);
      }
      run.fruits = run.fruits.filter((fruit) => !candidates.includes(fruit));
      updateComboUi();
      updateHud();
      updateSkillChip();
      return;
    }
    // No failure: remove all touched fruit.
    if (scoredIds.size) {
      run.fruits = run.fruits.filter((fruit) => !scoredIds.has(fruit.id));
    }
    setDiscoGlow(run.skillState && run.skillState.discoRemaining > 0);
    updateSkillChip();
  }

  function groupCandidates(candidates) {
    const parent = candidates.map((_, i) => i);
    const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
    const union = (a, b) => { const ra = find(a); const rb = find(b); if (ra !== rb) parent[rb] = ra; };
    for (let i = 0; i < candidates.length; i += 1) {
      for (let j = i + 1; j < candidates.length; j += 1) {
        const a = candidates[i];
        const b = candidates[j];
        const ra = a._grabRadius || a.r * a.hitScale;
        const rb = b._grabRadius || b.r * b.hitScale;
        if (Math.hypot(a.x - b.x, a.y - b.y) <= ra + rb) union(i, j);
      }
    }
    const groups = new Map();
    candidates.forEach((candidate, i) => {
      const root = find(i);
      if (!groups.has(root)) groups.set(root, []);
      groups.get(root).push(candidate);
    });
    return Array.from(groups.values());
  }

  function addSplat(x, y, options = {}) {
    const count = options.count || 7;
    const radius = options.radius || 90;
    const colors = options.colors || ['#e2873d', '#f4b266', '#b95b25'];
    const blobs = [];
    for (let i = 0; i < count; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const distance = rand(radius * 0.08, radius * 0.92);
      blobs.push({
        dx: Math.cos(angle) * distance,
        dy: Math.sin(angle) * distance * rand(0.55, 1.15),
        r: rand(radius * 0.06, radius * 0.3),
        color: colors[randInt(0, colors.length - 1)]
      });
    }
    run.splats.push({
      x,
      y,
      blobs,
      age: 0,
      life: options.life || 0.82,
      front: Boolean(options.front),
      alpha: options.alpha || 0.8
    });
    if (run.splats.length > 24) run.splats.splice(0, run.splats.length - 24);
  }

  function addOrangeSplash(x, y) {
    const reduced = settings.reduceMotion;
    const juiceCount = reduced ? 7 : 36;
    const colors = ['#e2671c', '#f08a22', '#ffb52e', '#d94a1e', '#c96f2d', '#ffd27a', '#f7d8b6'];
    for (let i = 0; i < juiceCount; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(180, reduced ? 390 : 820);
      const size = rand(7, 25);
      run.particles.push({
        x: x + rand(-22, 22),
        y: y + rand(-18, 18),
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - rand(20, 190),
        gravity: 1080,
        size,
        w: size * rand(0.75, 2.4),
        h: size,
        color: colors[randInt(0, colors.length - 1)],
        age: 0,
        life: rand(0.34, 0.92),
        rot: angle,
        vr: rand(-8, 8)
      });
    }
    const chunks = reduced ? 2 : 7;
    for (let i = 0; i < chunks; i += 1) {
      const angle = rand(0, Math.PI * 2);
      const size = rand(16, 34);
      run.particles.push({
        x: x + rand(-16, 16), y: y + rand(-12, 12),
        vx: Math.cos(angle) * rand(130, 380), vy: Math.sin(angle) * rand(120, 330) - 120,
        gravity: 1050, size, w: size * rand(0.8, 1.6), h: size * rand(0.45, 1.15),
        color: ['#b95b25', '#c96f2d', '#7c895d'][randInt(0, 2)],
        age: 0, life: rand(0.48, 0.9), rot: rand(0, Math.PI * 2), vr: rand(-10, 10)
      });
    }
    for (let i = 0; i < (reduced ? 2 : 7); i += 1) {
      const angle = rand(0, Math.PI * 2);
      run.particles.push({
        x: x + rand(-6, 6), y: y + rand(-6, 6),
        vx: Math.cos(angle) * rand(50, 230), vy: Math.sin(angle) * rand(50, 230) - 80,
        gravity: 520, size: rand(3, 8), w: rand(3, 8), h: rand(3, 8),
        color: '#f7d8b6', age: 0, life: rand(0.22, 0.55), rot: rand(0, 6), vr: rand(-4, 4)
      });
    }
    for (let i = 0; i < (reduced ? 2 : 7); i += 1) {
      const angle = rand(0, Math.PI * 2);
      const size = rand(24, 46);
      run.particles.push({
        x: x + rand(-12, 12), y: y + rand(-12, 12),
        vx: Math.cos(angle) * rand(240, 680), vy: Math.sin(angle) * rand(210, 620) - 150,
        gravity: 1050, size, w: size * rand(1.05, 2.7), h: size * rand(0.7, 1.35),
        color: ['#e2671c', '#f08a22', '#d94a1e', '#ffb52e'][randInt(0, 3)],
        age: 0, life: rand(0.55, 0.98), rot: angle, vr: rand(-7, 7)
      });
    }
    for (let i = 0; i < (reduced ? 2 : 6); i += 1) {
      const angle = rand(0, Math.PI * 2);
      run.particles.push({
        x: x + rand(-8, 8), y: y + rand(-8, 8),
        vx: Math.cos(angle) * rand(530, 940), vy: Math.sin(angle) * rand(470, 900) - 90,
        gravity: 700, size: 6, w: rand(46, 130), h: rand(4, 9),
        color: ['#f08a22', '#ffd27a', '#e2671c'][randInt(0, 2)],
        age: 0, life: rand(0.24, 0.5), rot: angle, vr: 0
      });
    }
    run.splashes.push({ x, y, age: 0, life: reduced ? 0.22 : 0.36, size: reduced ? 300 : 720, rot: rand(-0.22, 0.22) });
    if (run.splashes.length > 8) run.splashes.splice(0, run.splashes.length - 8);
    run.rings.push({ x, y, age: 0, life: 0.5, startR: 22, endR: 190, color: 'rgba(255, 220, 172, 0.78)', width: 7 });
    run.rings.push({ x, y, age: 0.035, life: 0.44, startR: 16, endR: 260, color: 'rgba(185, 91, 37, 0.48)', width: 3 });
    run.bursts.push({ x, y, age: 0, life: 0.46, size: reduced ? 250 : 470, rotation: rand(-0.18, 0.18) });
    addSplat(x, y, { count: reduced ? 3 : 11, radius: reduced ? 56 : 132, colors, life: 0.95, alpha: 0.95 });
    document.documentElement.style.setProperty('--fx-x', `${(x / W) * 100}%`);
    document.documentElement.style.setProperty('--fx-y', `${(y / H) * 100}%`);
    els.flash.classList.add('is-hit');
    clearTimeout(run.flashTimeout);
    run.flashTimeout = setTimeout(() => els.flash.classList.remove('is-hit'), 110);
    if (!reduced) {
      stage.classList.remove('is-jolted');
      void stage.offsetWidth;
      stage.classList.add('is-jolted');
      clearTimeout(run.joltTimeout);
      run.joltTimeout = setTimeout(() => stage.classList.remove('is-jolted'), 160);
    }
    haptic([10, 18]);
  }

  function addDurianImpact(x, y) {
    const reduced = settings.reduceMotion;
    const bloodColors = ['#7e2424', '#9b2f2c', '#b23a2c', '#c24b36', '#642122'];
    for (let i = 0; i < (reduced ? 10 : 48); i += 1) {
      const angle = rand(0, Math.PI * 2);
      const speed = rand(160, reduced ? 420 : 880);
      const size = rand(8, reduced ? 20 : 34);
      run.particles.push({
        x: x + rand(-50, 50), y: y + rand(-35, 35),
        vx: Math.cos(angle) * speed, vy: Math.sin(angle) * speed - rand(40, 210),
        gravity: reduced ? 700 : 1060, size, w: size * rand(.75, 2.6), h: size,
        color: bloodColors[randInt(0, bloodColors.length - 1)],
        age: 0, life: rand(0.45, reduced ? 1.0 : 1.55),
        rot: angle, vr: rand(-9, 9)
      });
    }
    addSplat(x, y, { count: reduced ? 7 : 24, radius: 260, colors: bloodColors, life: 2.2, alpha: 0.82, front: true });
    addSplat(W * 0.19, H * 0.26, { count: 9, radius: 165, colors: bloodColors, life: 2.5, alpha: 0.5, front: true });
    addSplat(W * 0.83, H * 0.7, { count: 8, radius: 190, colors: bloodColors, life: 2.5, alpha: 0.48, front: true });
    run.rings.push({ x, y, age: 0, life: 0.9, startR: 40, endR: 480, color: 'rgba(185, 58, 45, 0.74)', width: 12 });
    run.rings.push({ x, y, age: 0.06, life: 0.8, startR: 20, endR: 320, color: 'rgba(58, 52, 46, 0.25)', width: 4 });
    showStageSplatter();
    els.flash.classList.add('is-danger');
    stage.classList.remove('is-shaking');
    void stage.offsetWidth;
    stage.classList.add('is-shaking');
    clearTimeout(run.shakeTimeout);
    run.shakeTimeout = setTimeout(() => {
      stage.classList.remove('is-shaking');
      els.flash.classList.remove('is-danger');
    }, reduced ? 180 : 760);
    haptic([35, 30, 80, 35, 150]);
  }

  function showStageSplatter() {
    if (!els.stageSplatter) return;
    els.stageSplatter.hidden = false;
    els.stageSplatter.classList.remove('is-active');
    void els.stageSplatter.offsetWidth;
    els.stageSplatter.classList.add('is-active');
  }

  function hideStageSplatter() {
    if (!els.stageSplatter) return;
    els.stageSplatter.hidden = true;
    els.stageSplatter.classList.remove('is-active');
  }

  function addEmptyRipple(x, y) {
    run.rings.push({ x, y, age: 0, life: 0.34, startR: 18, endR: 92, color: 'rgba(185, 91, 37, 0.3)', width: 3 });
    if (settings.reduceMotion) return;
    for (let i = 0; i < 3; i += 1) {
      run.particles.push({ x, y, vx: rand(-50, 50), vy: rand(-90, -30), gravity: 260, size: rand(4, 8), color: 'rgba(185, 91, 37, .35)', age: 0, life: rand(.2, .35), rot: 0, vr: 0 });
    }
  }

  function addFloater(x, y, text, size = 60, color = '#a94920') {
    run.floaters.push({ x, y, text, size, color, age: 0, life: 0.9, rotation: rand(-0.04, 0.04) });
  }

  function endRound(reason) {
    if (run.phase !== 'playing') return;
    run.phase = 'roundOver';
    run.endReason = reason === 'durian' ? 'durian' : 'time';
    run.timeLeft = Math.max(0, ROUND_SECONDS - run.elapsed);
    run.endingLeft = reason === 'durian' ? 1.45 : 0.62;
    setStagePlayingClass(false);
    hidePointer();
    hideHandCursors();
    if (els.pointer) els.pointer.classList.remove('is-scan-warning');
    camera.cursors.forEach((cursor) => cursor.classList.remove('is-scan-warning'));
    setHidden(els.playStatus, true);
    updateHud(true);
    audio.stopMusic();
    audio.stopOrangeBurst();
    setDiscoGlow(false);
    hideSkillAlert();
    if (els.pointer) els.pointer.classList.remove('is-scan-warning');
    camera.cursors.forEach((cursor) => cursor.classList.remove('is-scan-warning'));
    if (reason === 'durian') {
      audio.failure();
      if (!settings.reduceMotion) stage.classList.add('is-shaking');
    } else {
      audio.victory();
    }
    updateBrowserTitle('捏橘子 · 本局结束');
  }

  function finalizeRunScore() {
    if (run.scoreFinalized) return;
    run.scoreFinalized = true;
    if (run.score < 0) run.score = 0;
    if (run.costume && run.costume.skillId === 'farmer') {
      const before = run.score;
      const after = Math.max(0, Math.round(before * 1.05));
      run.farmerBonus = after - before;
      run.score = after;
    }
    run.finalScore = Math.max(0, Math.round(run.score));
    run.pointsEarned = run.finalScore;
  }

  function awardRunPoints(record) {
    if (!record) return false;
    if (mascots.lastRunId === record.runId) return true;
    const earned = Math.max(0, Math.floor(safeNumber(record.pointsEarned, record.score)));
    const stats = updateAchievementStats(mascots.stats, run, record);
    const base = {
      ...mascots,
      points: mascots.points + earned,
      stats,
      lastRunId: record.runId
    };
    const evaluated = evaluateUnlockedAchievements(base, {
      run,
      record,
      stats,
      profile: base
    });
    const saved = persistMascots(evaluated.profile);
    if (saved) {
      run.newAchievements = evaluated.newly;
      updateWalletUI();
      updateHomeUI();
      updateAchievementBadges();
      if (app.screen === 'result') renderResultAchievements();
    }
    return saved;
  }

  function finishRound() {
    finalizeRunScore();
    run.phase = 'result';
    app.screen = 'result';
    setHudVisible(false);
    hideCountdown();
    stage.classList.remove('is-shaking', 'is-jolted');
    els.flash.classList.remove('is-danger', 'is-hit');
    hideStageSplatter();
    app.screen = 'result';
    updateCameraBackground();
    createResultRecord();
    saveResultIfNeeded();
    hideAllScreens();
    const target = screens.find((s) => s.dataset.screen === 'result');
    if (target) target.hidden = false;
    fillResultScreen({ playSound: true });
    setOverlayOpenState();
    renderAllBoards();
    updateBrowserTitle('捏橘子 · 本局结算');
  }

  function createResultRecord() {
    if (run.record) return run.record;
    run.record = {
      runId: run.runId,
      nickname: player.nickname,
      score: run.finalScore,
      reason: run.endReason === 'durian' ? 'durian' : 'time',
      mode: app.mode,
      difficulty: app.difficulty,
      board: run.board,
      costumeId: run.costumeId,
      costumeName: run.costume ? run.costume.name : '红披风',
      kingdom: run.costume ? run.costume.kingdom : 'orange',
      pointsEarned: run.pointsEarned,
      skillBonus: run.skillBonus,
      endedAt: new Date().toISOString()
    };
    return run.record;
  }

  function saveResultIfNeeded() {
    if (app.resultSaved) return true;
    const record = createResultRecord();
    const previousBest = store.best ? store.best.score : null;
    const recordSaved = saveRecord(record);
    run.recordSaved = recordSaved;
    run.newRecord = recordSaved && (previousBest === null || record.score > previousBest);
    run.realNewRecord = recordSaved && previousBest !== null && record.score > previousBest;
    const pointsSaved = recordSaved ? awardRunPoints(record) : false;
    app.resultSaved = recordSaved && pointsSaved;
    app.lastResultRecord = record;
    renderResultSaveState();
    return app.resultSaved;
  }

  function renderResultSaveState() {
    const errorBox = $('#result-save-error');
    if (!errorBox) return;
    errorBox.hidden = app.resultSaved;
    if (!app.resultSaved) {
      const label = errorBox.querySelector('span');
      if (label) label.textContent = '成绩或积分暂时没有保存上，本局分数还在。';
    }
  }

  function retrySave() {
    if (!run.record) return;
    const previousBest = store.best ? store.best.score : null;
    const recordSaved = saveRecord(run.record);
    run.recordSaved = recordSaved;
    run.newRecord = recordSaved && (previousBest === null || run.record.score > previousBest);
    run.realNewRecord = recordSaved && previousBest !== null && run.record.score > previousBest;
    const pointsSaved = recordSaved ? awardRunPoints(run.record) : false;
    const saved = recordSaved && pointsSaved;
    app.resultSaved = saved;
    renderResultSaveState();
    if (saved) {
      fillResultScreen({ playSound: true });
      renderAllBoards();
      toast('成绩与积分已保存');
      audio.button();
    } else {
      toast('成绩或积分仍然无法保存，请检查浏览器存储权限');
      audio.error();
    }
  }

  function fillResultScreen(options = {}) {
    if (!run.record) return;
    const record = run.record;
    const fail = record.reason === 'durian';
    const stamp = $('#result-stamp');
    stamp.textContent = fail ? 'GAME OVER' : 'TIME UP';
    stamp.classList.toggle('is-fail', fail);
    const cfg = difficultyConfig(record.difficulty || app.difficulty);
    const boardLabel = record.board === 'mascot' ? '吉祥物榜' : '经典榜';
    $('#result-headline').textContent = fail ? '抓到榴莲了！' : '时间到！';
    if (fail) {
      $('#result-desc').textContent = run.penaltyTotal > 0
        ? `榴莲爆炸，本局结束。本局累计扣分 −${run.penaltyTotal} 分。`
        : '榴莲爆炸，本局结束。';
    } else {
      $('#result-desc').textContent = '你坚持完了 60 秒。';
    }
    $('#result-mode').textContent = `${cfg.name} · ${record.mode === 'camera' ? '摄像头模式' : '屏幕模式'} · ${boardLabel}`;
    $('#result-reason-label').textContent = fail
      ? (run.penaltyTotal > 0 ? `榴莲 · −${run.penaltyTotal}` : '榴莲结束')
      : '60 秒完成';
    if (els.resultPoints) els.resultPoints.textContent = `+${record.pointsEarned}`;
    if (els.resultWallet) els.resultWallet.textContent = String(mascots.points);
    if (els.resultCostume) {
      const costume = COSTUMES[record.costumeId] || currentCostume();
      els.resultCostume.textContent = `${costume.kingName} · ${costume.name}`;
    }
    if (els.resultSkill) {
      const costume = COSTUMES[record.costumeId] || currentCostume();
      const bits = [`服装「${costume.name}」· ${costume.skillName}`];
      if (run.skillBonus > 0) bits.push(`技能加分 +${run.skillBonus}`);
      if (run.farmerBonus > 0) bits.push(`丰收结算 +${run.farmerBonus}`);
      if (run.penaltyTotal > 0) bits.push(`榴莲扣分 −${run.penaltyTotal}`);
      els.resultSkill.textContent = bits.join(' · ');
      els.resultSkill.hidden = false;
    }
    if (els.resultCombo) els.resultCombo.textContent = `最高连击 ×${run.maxCombo}`;
    $('#result-art-burst').hidden = fail;
    $('#result-art-durian').hidden = !fail;
    const bestScore = store.best ? store.best.score : (run.previousBest === null ? null : run.previousBest);
    $('#result-best').textContent = bestScore === null ? '暂无' : String(bestScore);
    $('#result-best').classList.toggle('is-empty', bestScore === null);
    if (els.resultBlood) els.resultBlood.hidden = !fail;
    if (els.resultPlayer) els.resultPlayer.textContent = record.nickname;
    if (els.resultRank) {
      if (!app.resultSaved) {
        els.resultRank.textContent = '成绩或积分待保存';
      } else {
        const rankIndex = store.records.findIndex((item) => item.runId === record.runId);
        els.resultRank.textContent = rankIndex >= 0 ? `本机第 ${rankIndex + 1} 名` : '未进本机前 20';
      }
    }
    const isNew = app.resultSaved && run.newRecord;
    const tag = $('#result-new-record');
    tag.hidden = !isNew;
    if (isNew) {
      // Restart the label animation after each result.
      tag.style.animation = 'none';
      void tag.offsetWidth;
      tag.style.animation = '';
    }
    animateResultScore(record.score);
    renderResultSaveState();
    renderResultAchievements();
    if (options.playSound && !fail && isNew && !settings.reduceMotion) {
      spawnConfetti();
    }
  }

  function animateResultScore(finalScore) {
    const el = $('#result-score');
    if (!el) return;
    if (settings.reduceMotion) {
      el.textContent = String(finalScore);
      return;
    }
    const start = now();
    const duration = 700;
    const from = 0;
    const tick = () => {
      const t = clamp((now() - start) / duration, 0, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      el.textContent = String(Math.round(lerp(from, finalScore, eased)));
      if (t < 1) requestAnimationFrame(tick);
      else el.textContent = String(finalScore);
    };
    requestAnimationFrame(tick);
  }

  function spawnConfetti() {
    clearConfetti();
    const colors = ['#e2873d', '#f4b266', '#f7d8b6', '#7c895d', '#b95b25'];
    const count = 24;
    for (let i = 0; i < count; i += 1) {
      const piece = document.createElement('i');
      piece.style.left = `${rand(4, 96)}%`;
      piece.style.setProperty('--bit-color', colors[i % colors.length]);
      piece.style.setProperty('--fall-duration', `${rand(2.1, 3.2)}s`);
      piece.style.setProperty('--fall-delay', `${rand(0, .5)}s`);
      piece.style.setProperty('--fall-drift', `${rand(-40, 40)}px`);
      piece.style.setProperty('--fall-rotate', `${rand(180, 620)}deg`);
      if (i % 3 === 0) {
        piece.style.width = '5px';
        piece.style.height = '5px';
      }
      els.confetti.append(piece);
    }
    window.setTimeout(clearConfetti, 3800);
  }

  function clearConfetti() {
    if (els.confetti) els.confetti.replaceChildren();
  }

  // ---------------------------------------------------------------------------
  // Input
  // ---------------------------------------------------------------------------
  function stagePointFromEvent(event) {
    const rect = stage.getBoundingClientRect();
    return {
      x: clamp((event.clientX - rect.left) / rect.width, 0, 1) * W,
      y: clamp((event.clientY - rect.top) / rect.height, 0, 1) * H
    };
  }

  function isUiTarget(target) {
    return Boolean(target && target.closest && target.closest('.hud, button, input, a, .screen, .overlay, .modal-card'));
  }

  function updatePointerPosition(point) {
    if (!els.pointer) return;
    els.pointer.style.left = `${(point.x / W) * 100}%`;
    els.pointer.style.top = `${(point.y / H) * 100}%`;
  }

  function showPointer(point) {
    if (!els.pointer) return;
    input.lastPoint = { x: point.x, y: point.y };
    updatePointerPosition(point);
    els.pointer.classList.add('is-visible');
  }

  function hidePointer() {
    input.lastPoint = null;
    if (els.pointer) els.pointer.classList.remove('is-visible', 'is-pinching', 'is-scan-warning');
  }

  function resetCursors() {
    input.activePointerId = null;
    run.pointerDown = false;
    hidePointer();
    clearHandCursors();
    camera.hands.forEach((hand) => {
      hand.state = 'open';
      hand.closeFrames = 0;
      hand.openFrames = 0;
      hand.cooldownUntil = 0;
      hand.hasTriggered = false;
    });
  }

  function addPointerShake() {
    if (!els.pointer) return;
    els.pointer.classList.remove('is-pinching');
    void els.pointer.offsetWidth;
    els.pointer.classList.add('is-pinching');
    window.setTimeout(() => els.pointer.classList.remove('is-pinching'), 100);
  }

  function addPointerPinch(x, y) {
    if (!els.pointer) return;
    updatePointerPosition({ x, y });
    els.pointer.classList.add('is-visible', 'is-pinching');
    window.setTimeout(() => els.pointer.classList.remove('is-pinching'), 150);
  }

  function handlePointerMove(event) {
    if (app.screen !== null || run.phase !== 'playing') return;
    if (event.pointerType === 'touch') return;
    if (isUiTarget(event.target)) {
      hidePointer();
      return;
    }
    showPointer(stagePointFromEvent(event));
  }

  function handlePointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (run.phase !== 'playing' || app.screen !== null) return;
    if (isUiTarget(event.target)) return;
    if (input.activePointerId !== null) return;
    const point = stagePointFromEvent(event);
    input.activePointerId = event.pointerId;
    run.pointerDown = true;
    showPointer(point);
    els.pointer.classList.add('is-pinching');
    audio.ensure();
    resolveGrab(point.x, point.y, 'screen');
    try { stage.setPointerCapture(event.pointerId); } catch (err) { /* Safari */ }
    event.preventDefault();
  }

  function handlePointerUp(event) {
    if (input.activePointerId !== null && event.pointerId !== input.activePointerId) return;
    input.activePointerId = null;
    run.pointerDown = false;
    els.pointer.classList.remove('is-pinching');
    if (event.pointerType === 'touch') {
      clearTimeout(input.pointerHideTimer);
      input.pointerHideTimer = window.setTimeout(() => hidePointer(), 450);
    }
  }

  function handlePointerCancel() {
    input.activePointerId = null;
    run.pointerDown = false;
    els.pointer.classList.remove('is-pinching');
  }

  // ---------------------------------------------------------------------------
  // Render
  // ---------------------------------------------------------------------------
  let lastFrame = now();
  function loop(frameNow) {
    const dt = Math.min(0.05, Math.max(0, (frameNow - lastFrame) / 1000));
    lastFrame = frameNow;
    if (run.phase === 'countdown') {
      if (run.countdownKind === 'start' || run.countdownKind === 'resume') {
        if (run.countdownKind === 'resume') {
          // Resuming uses the same visual countdown, but does not advance gameplay.
          run.countdownLeft -= dt;
          if (run.countdownLeft <= 0) {
            run.phase = 'playing';
            hideCountdown();
            setStagePlayingClass(true);
            updateHud(true);
            resetCameraGestures();
            camera.autoPauseArmedAt = now();
            audio.startMusic();
            audio.go();
          } else {
            const num = Math.ceil(run.countdownLeft);
            if (num !== run.countdownShown && num >= 1) {
              run.countdownShown = num;
              setCountdownNumber(num);
              audio.countdown(num);
            }
          }
        } else {
          updateCountdown(dt);
        }
      }
    } else if (run.phase === 'playing') {
      updateGame(dt);
    } else if (run.phase === 'roundOver') {
      updateEffects(dt);
      run.endingLeft -= dt;
      if (run.endingLeft <= 0) finishRound();
    }
    if (app.mode === 'camera' && run.phase === 'playing') updateHandCursorElements();
    render();
    requestAnimationFrame(loop);
  }

  function render() {
    ctx.clearRect(0, 0, W, H);
    if (!['countdown', 'playing', 'paused', 'roundOver'].includes(run.phase)) return;
    drawGameBackgroundDetails();
    drawSplats(false);
    drawShadows();
    const oranges = run.fruits.filter((fruit) => fruit.type === 'orange');
    const durians = run.fruits.filter((fruit) => fruit.type === 'durian');
    const popcorns = run.fruits.filter((fruit) => fruit.type === 'popcorn');
    for (const fruit of oranges) drawOrange(fruit);
    for (const fruit of durians) drawDurian(fruit);
    for (const fruit of popcorns) drawPopcorn(fruit);
    drawSplats(true);
    drawSplashes();
    drawBursts();
    drawRings();
    drawParticles();
    drawFloaters();
  }

  function drawGameBackgroundDetails() {
    ctx.save();
    ctx.globalAlpha = 0.35;
    ctx.strokeStyle = 'rgba(185, 91, 37, 0.15)';
    ctx.lineWidth = 2;
    for (let i = 0; i < 3; i += 1) {
      const y = 1630 + i * 54;
      ctx.beginPath();
      ctx.ellipse(W / 2, y, 260 + i * 76, 22 + i * 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  function drawShadows() {
    ctx.save();
    for (const fruit of run.fruits) {
      if (fruit.type === 'orange') {
        const height = clamp(fruit.y, 500, 1720);
        const near = 1 - (1710 - height) / 1220;
        const alpha = clamp(0.035 + near * 0.075, 0.02, 0.13);
        const width = 210 * (0.55 + near * 0.45);
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#4c433b';
        ctx.beginPath();
        ctx.ellipse(fruit.x, 1730, width / 2, 24, 0, 0, Math.PI * 2);
        ctx.fill();
      } else {
        const alpha = 0.055;
        ctx.globalAlpha = alpha;
        ctx.fillStyle = '#4c433b';
        ctx.beginPath();
        ctx.ellipse(clamp(fruit.x, 100, W - 100), 1705, 76, 16, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawOrange(fruit) {
    const bob = Math.sin(fruit.age * 6 + fruit.wobble) * 2.5;
    ctx.save();
    ctx.globalAlpha = fruit.opacity;
    if (sprites.orange) {
      const size = 220;
      ctx.drawImage(sprites.orange, fruit.x - size / 2, fruit.y - size / 2 + bob, size, size);
    } else {
      ctx.fillStyle = '#e2873d';
      ctx.beginPath();
      ctx.arc(fruit.x, fruit.y, 95, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawDurian(fruit) {
    const jitterX = Math.sin(fruit.age * 19 + fruit.wobble) * 2;
    const jitterY = Math.cos(fruit.age * 17 + fruit.wobble) * 1.8;
    ctx.save();
    ctx.globalAlpha = fruit.opacity;
    if (sprites.durian) {
      const width = 236;
      const height = width * (sprites.durian.naturalHeight / sprites.durian.naturalWidth || 1);
      ctx.drawImage(sprites.durian, fruit.x - width / 2 + jitterX, fruit.y - height / 2 + jitterY, width, height);
    } else {
      ctx.fillStyle = '#6e7748';
      ctx.beginPath();
      ctx.arc(fruit.x, fruit.y, 110, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function drawPopcorn(fruit) {
    const bob = Math.sin(fruit.age * 7 + fruit.wobble) * 2;
    const jitterX = Math.sin(fruit.age * 13 + fruit.wobble) * 1.3;
    const x = fruit.x + jitterX;
    const y = fruit.y + bob;
    ctx.save();
    ctx.globalAlpha = fruit.opacity;
    // shadow / glow
    ctx.fillStyle = 'rgba(58, 52, 46, 0.13)';
    ctx.beginPath();
    ctx.ellipse(x, y + 84, 66, 13, 0, 0, Math.PI * 2);
    ctx.fill();
    // bucket body
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(Math.sin(fruit.age * 3 + fruit.wobble) * 0.06);
    ctx.fillStyle = '#f8f3e8';
    ctx.strokeStyle = '#3a342e';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(-64, -38);
    ctx.lineTo(64, -38);
    ctx.lineTo(48, 76);
    ctx.lineTo(-48, 76);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // red stripes
    ctx.fillStyle = '#c94c3b';
    for (let i = -1; i <= 1; i += 1) {
      ctx.beginPath();
      ctx.moveTo(i * 30 - 10, -35);
      ctx.lineTo(i * 30 + 10, -35);
      ctx.lineTo(i * 30 + 7, 73);
      ctx.lineTo(i * 30 - 7, 73);
      ctx.closePath();
      ctx.fill();
    }
    // rim
    ctx.fillStyle = '#f4d36b';
    ctx.beginPath();
    ctx.ellipse(0, -42, 70, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // popcorn kernels
    const kernels = [
      [-38, -56, 14], [-14, -66, 15], [14, -58, 14], [38, -66, 13],
      [-26, -78, 12], [4, -84, 13], [28, -80, 11]
    ];
    for (const [kx, ky, kr] of kernels) {
      ctx.fillStyle = '#fff4d2';
      ctx.beginPath();
      ctx.arc(kx, ky, kr, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#b95b25';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    // shine
    ctx.fillStyle = 'rgba(255,255,255,0.5)';
    ctx.fillRect(-53, -18, 7, 25);
    ctx.restore();
    ctx.restore();
  }

  function drawSplats(front) {
    for (const splat of run.splats) {
      if (splat.front !== front) continue;
      const t = clamp(splat.age / splat.life, 0, 1);
      const alpha = (1 - t) * (splat.alpha || 0.8);
      ctx.save();
      ctx.globalAlpha = alpha;
      for (const blob of splat.blobs) {
        ctx.fillStyle = blob.color;
        ctx.beginPath();
        ctx.arc(splat.x + blob.dx, splat.y + blob.dy, blob.r * (0.9 + t * 0.35), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  }

  function drawSplashes() {
    if (!sprites.splashOrange) return;
    for (const splash of run.splashes) {
      const t = clamp(splash.age / splash.life, 0, 1);
      const scale = lerp(0.58, 1.28, 1 - Math.pow(1 - t, 2));
      const alpha = Math.max(0, 1 - t) * 0.9;
      const size = splash.size * scale;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(splash.x, splash.y);
      ctx.rotate(splash.rot);
      ctx.drawImage(sprites.splashOrange, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  function drawBursts() {
    if (!sprites.burst) return;
    for (const burst of run.bursts) {
      const t = clamp(burst.age / burst.life, 0, 1);
      const scale = lerp(0.62, 1.42, 1 - Math.pow(1 - t, 3));
      const alpha = Math.max(0, 1 - t * 0.9);
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(burst.x, burst.y);
      ctx.rotate(burst.rotation || 0);
      const size = burst.size * scale;
      ctx.drawImage(sprites.burst, -size / 2, -size / 2, size, size);
      ctx.restore();
    }
  }

  function drawRings() {
    for (const ring of run.rings) {
      const t = clamp(ring.age / ring.life, 0, 1);
      const eased = 1 - Math.pow(1 - t, 2);
      const radius = lerp(ring.startR, ring.endR, eased);
      ctx.save();
      ctx.globalAlpha = (1 - t) * 0.85;
      ctx.strokeStyle = ring.color;
      ctx.lineWidth = ring.width;
      ctx.beginPath();
      ctx.arc(ring.x, ring.y, radius, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }
  }

  function drawParticles() {
    for (const particle of run.particles) {
      const t = particle.age / particle.life;
      ctx.save();
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.translate(particle.x, particle.y);
      ctx.rotate(particle.rot);
      ctx.fillStyle = particle.color;
      const pw = particle.w || particle.size;
      const ph = particle.h || particle.size;
      ctx.fillRect(-pw / 2, -ph / 2, pw, ph);
      ctx.restore();
    }
  }

  function drawFloaters() {
    for (const floater of run.floaters) {
      const t = floater.age / floater.life;
      const alpha = t < 0.72 ? 1 : (1 - t) / 0.28;
      const pop = 1 + Math.max(0, 1 - t * 5) * 0.32;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(floater.x, floater.y);
      ctx.rotate(floater.rotation || 0);
      ctx.scale(pop, pop);
      ctx.font = `400 ${floater.size}px ${FONT}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.lineWidth = 14;
      ctx.strokeStyle = 'rgba(255, 249, 239, 0.94)';
      ctx.strokeText(floater.text, 0, 0);
      ctx.fillStyle = floater.color || '#a94920';
      ctx.fillText(floater.text, 0, 0);
      ctx.restore();
    }
  }

  function clearArena() {
    run.fruits = [];
    run.particles = [];
    run.floaters = [];
    run.bursts = [];
    run.rings = [];
    run.splats = [];
    run.splashes = [];
    hideStageSplatter();
    ctx.clearRect(0, 0, W, H);
    hidePointer();
    hideHandCursors();
    setHidden(els.playStatus, true);
  }

  // ---------------------------------------------------------------------------
  // Events
  // ---------------------------------------------------------------------------
  function bindEvents() {
    ['pointerdown', 'keydown'].forEach((type) => {
      document.addEventListener(type, () => {
        if (app.screen === 'home') syncHomeSound();
      }, { passive: true });
    });
    $$('.mode-card').forEach((card) => {
      card.addEventListener('click', () => selectMode(card.dataset.mode));
    });
    if (els.homeTitleButton) els.homeTitleButton.addEventListener('click', toggleHomeKingdom);
    if (els.homeHero) els.homeHero.addEventListener('click', triggerHeroDuang);
    if (els.homeOutfitApply) {
      els.homeOutfitApply.addEventListener('click', () => {
        if (!els.homeOutfitApply.disabled) applyHomePreview();
      });
    }
    if (els.homeOutfitPrev) els.homeOutfitPrev.addEventListener('click', () => scrollHomeOutfits(-1));
    if (els.homeOutfitNext) els.homeOutfitNext.addEventListener('click', () => scrollHomeOutfits(1));
    $('#btn-start').addEventListener('click', startRequested);
    $('#btn-tutorial-start').addEventListener('click', tutorialPrimary);
    $('#btn-tutorial-skip').addEventListener('click', tutorialSkip);
    $('#btn-again').addEventListener('click', () => { audio.button(); startRequested(); });

    $('#btn-sound').addEventListener('click', toggleMuted);
    $('#btn-pause').addEventListener('click', () => { audio.button(); pauseGame('manual'); });
    $('#btn-restart').addEventListener('click', () => { audio.button(); openRestartConfirm(false); });
    $('#btn-resume').addEventListener('click', () => { audio.button(); resumeGame(); });
    $('#btn-pause-restart').addEventListener('click', () => { audio.button(); openRestartConfirm(true); });
    $('#btn-exit').addEventListener('click', () => { audio.button(); openExitConfirm(); });
    $('#btn-confirm-cancel').addEventListener('click', () => { audio.button(); confirmNo(); });
    $('#btn-confirm-ok').addEventListener('click', () => { audio.button(); confirmYes(); });
    $('#btn-clear-board').addEventListener('click', () => { audio.button(); openClearBoardConfirm(); });
    els.boardTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        if (!tab.dataset.board) return;
        app.boardTab = tab.dataset.board;
        audio.button();
        renderLeaderboard();
      });
    });
    els.costumeTabs.forEach((tab) => {
      tab.addEventListener('click', () => {
        audio.button();
        setCostumeTab(tab.dataset.kingdom);
      });
    });
    if (els.costumeGrid) {
      els.costumeGrid.addEventListener('click', (event) => {
        const card = event.target.closest('[data-costume-id]');
        if (!card) return;
        app.costumeSelected = card.dataset.costumeId;
        handleCostumeCardSecret(card.dataset.costumeId);
        audio.button();
        renderCostumeScreen();
      });
    }
    if (els.costumeAction) {
      els.costumeAction.addEventListener('click', () => {
        audio.ensure();
        buyOrEquipSelectedCostume();
      });
    }
    if (els.achievementTabs) {
      els.achievementTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
          app.achievementTab = tab.dataset.achCat || 'all';
          audio.button();
          renderAchievementsScreen();
        });
      });
    }
    document.addEventListener('click', (event) => {
      const claim = event.target.closest('[data-claim-ach]');
      if (claim) {
        event.preventDefault();
        audio.ensure();
        claimAchievementIds([claim.dataset.claimAch]);
        return;
      }
      const claimAll = event.target.closest('#result-claim-all, #achievements-claim-all');
      if (claimAll) {
        event.preventDefault();
        audio.ensure();
        claimAllAchievements();
      }
    });
    $('#btn-settings-done').addEventListener('click', () => { audio.button(); closeSettings(); });
    $('#result-save-retry') && $('#result-save-retry').addEventListener('click', retrySave);

    $('#btn-camera-enable').addEventListener('click', enableCamera);
    $('#btn-camera-screen').addEventListener('click', () => {
      audio.button();
      camera.cancelRequested = true;
      const pending = app.cameraPendingStart;
      app.cameraPendingStart = false;
      closeOverlay(els.overlayCamera);
      selectMode('screen');
      if (pending) beginRound();
      else showScreen('home');
    });

    $$('.switch[data-setting]').forEach((button) => {
      button.addEventListener('click', () => toggleSetting(button.dataset.setting));
    });
    if (els.installButton) els.installButton.addEventListener('click', installApp);
    if (els.rotateDismiss) {
      els.rotateDismiss.addEventListener('click', () => {
        if (els.rotateHint) els.rotateHint.classList.add('is-dismissed');
        audio.button();
      });
    }
    if (els.syncGenerate) els.syncGenerate.addEventListener('click', generateSaveCode);
    if (els.syncImport) els.syncImport.addEventListener('click', importSaveCode);
    if (els.syncDownload) els.syncDownload.addEventListener('click', downloadSaveFile);
    if (els.syncLink) els.syncLink.addEventListener('click', copyRestoreLink);
    if (els.syncFileButton && els.syncFile) {
      els.syncFileButton.addEventListener('click', () => els.syncFile.click());
      els.syncFile.addEventListener('change', () => {
        const file = els.syncFile.files && els.syncFile.files[0];
        if (file) importSaveFile(file);
        els.syncFile.value = '';
      });
    }
    els.nicknameInput.addEventListener('change', commitNickname);
    els.nicknameInput.addEventListener('blur', commitNickname);
    els.nicknameInput.addEventListener('keydown', (event) => {
      if (event.key === 'Enter') {
        event.preventDefault();
        commitNickname();
        closeSettings();
      }
    });

    document.addEventListener('click', (event) => {
      const open = event.target.closest('[data-open]');
      if (open) {
        const kind = open.dataset.open;
        audio.button();
        if (kind === 'leaderboard') {
          openLeaderboard(open.dataset.from === 'result' ? 'result' : (app.screen === 'result' ? 'result' : 'home'));
        } else if (kind === 'settings') {
          openSettings();
        } else if (kind === 'tutorial') {
          showScreen('tutorial', { pendingStart: false });
        } else if (kind === 'difficulty') {
          showScreen('difficulty');
        } else if (kind === 'costumes') {
          openCostumes();
        } else if (kind === 'achievements') {
          openAchievements();
        } else if (kind === 'sync') {
          openSyncOverlay();
        }
        return;
      }
      const close = event.target.closest('[data-close]');
      if (close) {
        audio.button();
        const what = close.dataset.close;
        if (what === 'tutorial') showScreen('home');
        else if (what === 'leaderboard') closeLeaderboard();
        else if (what === 'settings') closeSettings();
        else if (what === 'difficulty') showScreen('home');
        else if (what === 'costumes') closeCostumes();
        else if (what === 'achievements') closeAchievements();
        else if (what === 'sync') closeSyncOverlay();
        else if (what === 'camera') closeCameraOverlay();
        return;
      }
      const go = event.target.closest('[data-go]');
      if (go) {
        audio.button();
        goHome();
      }
    });

    // Clicking the dark area around a confirm or camera panel cancels it.
    [els.overlayConfirm, els.overlayCamera, els.overlaySync].forEach((overlay) => {
      overlay.addEventListener('click', (event) => {
        if (event.target !== overlay) return;
        if (overlay === els.overlayConfirm) confirmNo();
        else if (overlay === els.overlaySync) closeSyncOverlay();
        else closeCameraOverlay();
      });
    });

    stage.addEventListener('pointermove', handlePointerMove);
    stage.addEventListener('pointerdown', handlePointerDown);
    stage.addEventListener('pointerup', handlePointerUp);
    stage.addEventListener('pointercancel', handlePointerCancel);
    stage.addEventListener('pointerleave', (event) => {
      if (event.pointerType === 'mouse' && input.activePointerId === null) hidePointer();
    });
    stage.addEventListener('contextmenu', (event) => {
      if (run.phase === 'playing') event.preventDefault();
    });

    document.addEventListener('visibilitychange', () => {
      if (document.hidden && run.phase === 'playing') pauseGame('focus');
    });
    window.addEventListener('blur', () => {
      if (run.phase === 'playing') pauseGame('focus');
    });
    window.addEventListener('resize', () => {
      if (run.phase === 'playing') updateHud();
    });
    window.addEventListener('beforeunload', () => {
      releaseCamera();
    });

    document.addEventListener('keydown', handleKeyDown);
  }

  function handleKeyDown(event) {
    const isTyping = event.target && /^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName);
    if (event.key === 'Tab' && trapOverlayFocus(event)) return;
    if (isTyping) {
      if (event.key === 'Escape') {
        event.target.blur();
      }
      return;
    }
    const key = event.key;
    if (key === 'Escape') {
      if (!els.overlayConfirm.hidden) { event.preventDefault(); confirmNo(); return; }
      if (!els.overlayCamera.hidden) { event.preventDefault(); closeCameraOverlay(); return; }
      if (!els.overlaySync.hidden) { event.preventDefault(); closeSyncOverlay(); return; }
      if (!els.overlayPause.hidden) { event.preventDefault(); resumeGame(); return; }
      if (app.screen === 'leaderboard') { event.preventDefault(); audio.button(); closeLeaderboard(); return; }
      if (app.screen === 'settings') { event.preventDefault(); audio.button(); closeSettings(); return; }
      if (app.screen === 'tutorial') { event.preventDefault(); audio.button(); showScreen('home'); return; }
      if (app.screen === 'difficulty') { event.preventDefault(); audio.button(); showScreen('home'); return; }
      if (app.screen === 'costumes') { event.preventDefault(); audio.button(); closeCostumes(); return; }
      if (app.screen === 'achievements') { event.preventDefault(); audio.button(); closeAchievements(); return; }
      if (run.phase === 'playing') { event.preventDefault(); pauseGame('manual'); return; }
    }
    if (key === ' ' || key === 'Spacebar') {
      const active = document.activeElement;
      if (active && (active.tagName === 'BUTTON' || active.tagName === 'INPUT' || active.tagName === 'TEXTAREA')) return;
      if (app.screen === 'home' && run.phase === 'idle') {
        event.preventDefault();
        startRequested();
        return;
      }
      if (run.phase === 'playing') { event.preventDefault(); pauseGame('manual'); return; }
      if (run.phase === 'paused' && !els.overlayPause.hidden) { event.preventDefault(); resumeGame(); return; }
    }
    if ((key === 'm' || key === 'M') && !isTyping) {
      event.preventDefault();
      toggleMuted();
    }
  }


  function trapOverlayFocus(event) {
    const overlay = [els.overlayConfirm, els.overlayCamera, els.overlayPause, els.overlaySync].find((item) => item && !item.hidden);
    if (!overlay) return false;
    const focusables = Array.from(overlay.querySelectorAll('button:not([disabled]), input:not([disabled]), a[href], [tabindex]:not([tabindex="-1"])'))
      .filter((element) => element.offsetParent !== null);
    if (focusables.length === 0) return false;
    const first = focusables[0];
    const last = focusables[focusables.length - 1];
    const current = document.activeElement;
    if (!overlay.contains(current)) {
      event.preventDefault();
      first.focus();
      return true;
    }
    if (event.shiftKey && current === first) {
      event.preventDefault();
      last.focus();
      return true;
    }
    if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
      return true;
    }
    return false;
  }

  // ---------------------------------------------------------------------------
  // Small focus detail: keep the clicked target as a stable return point.
  // ---------------------------------------------------------------------------
  document.addEventListener('focusin', (event) => {
    if (!event.target.closest('.stage')) return;
  });

})();
