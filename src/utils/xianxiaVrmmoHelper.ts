import {
  EidolonEquipmentState,
  EidolonInventoryItem,
  EidolonPartyRelationItem,
  EidolonQuestItem,
  EidolonSkillMasteryItem,
  EidolonSkillRank,
  MvuEidolonVrmmoMeta,
  MvuSnapshot,
  WorldInfo,
  XianxiaVrmmoProfile,
  XianxiaVrmmoStarterWeaponId,
} from '../types/ark';
import {
  XIANXIA_VRMMO_GRAND_REGIONS,
  XIANXIA_VRMMO_REALMS,
  XIANXIA_VRMMO_REGIONS,
  getXianxiaVrmmoWeaponById,
  resolveXianxiaRealmTier,
  resolveXianxiaVrmmoStartLocation,
} from '../data/xianxiaVrmmoBuiltInLorebook';
import {
  EIDOLON_REAL_COUNTRIES,
  createEmptyEidolonEquipmentSlot,
  deduplicateEidolonPartyRelations,
  parseEidolonCustomSkillsInput,
  sanitizeEidolonEquipmentState,
  syncEidolonVrmmoSnapshotFromMeta,
} from './eidolonVrmmoMvuHelper';

export const XIANXIA_VRMMO_SPIRIT_ROOTS: string[] = [
  'Tam Linh Căn (Mộc · Thủy · Thổ — Cân bằng, bền bỉ, hợp hái dược & trận cơ)',
  'Tam Linh Căn (Kim · Hỏa · Thổ — Thiên về luyện khí, khoáng thạch & công phạt)',
  'Tứ Linh Căn (Ngũ hành tạp căn — Dẫn khí chậm nhưng tương thích rộng, hợp đan-phù-trận)',
  'Song Linh Căn (Phong · Mộc — Nhanh nhẹn, hợp thám hiểm sơn dã & độn thuật)',
  'Song Linh Căn (Băng · Thủy — Tĩnh tâm, kháng hàn khí & cảm ứng thủy mạch tốt)',
  'Đơn Linh Căn (Thiên tư hiếm — Dẫn khí nhanh nhưng dễ bị tông môn & kẻ xấu nhòm ngó)',
];

export const XIANXIA_VRMMO_DAO_EMBRYOS: string[] = [
  'Phàm Thai Ngộ Đạo (Bình ổn, ít tâm ma, từng bước cảm ngộ thực tế)',
  'Thanh Minh Linh Thai (Tâm cảnh trong sáng, kháng nhiễu loạn tâm ma & ảo trận tốt)',
  'Huyền Mạch Cổ Thai (Cảm ứng mạnh với cổ trận, bí cảnh & tàn giản thượng cổ)',
  'Bách Thảo Linh Thai (Tương thích sâu với dược tính, sinh cơ & đan đạo)',
  'Kiếm Tâm Sơ Thai (Tư duy sắc bén, hợp kiếm ý & công phạt nhưng cần giữ vững đạo tâm)',
  'Thái Sơ Hỗn Thai (Phôi đạo hiếm còn ngủ yên — ổn định trước biến hóa lớn, cần cơ duyên khai mở)',
];

export const XIANXIA_VRMMO_PHYSIQUES: string[] = [
  'Phàm Thân Kiên Cố (Nhục thân dẻo dai, chịu đòn và đường trường tốt)',
  'Sơn Dã Tẩy Luyện Thể (Chịu đói rét, leo trèo & kháng chướng khí rừng núi tốt)',
  'Thanh Mộc Sinh Cơ Thể (Hồi phục ngoại thương khá nhanh, kháng độc thảo nhẹ)',
  'Hàn Hỏa Bách Luyện Thể (Kháng nhiệt địa hỏa & hàn khí khá, hợp đào khoáng & luyện khí)',
  'Khinh Linh Cân Cốt Thể (Nhẹ nhàng linh hoạt, hao ít thể lực khi truy tung/độn tẩu)',
  'Huyền Thiết Cổ Thể (Chịu tải binh khí/pháp bảo nặng tốt, nhưng thân pháp kém linh hoạt hơn)',
];

export const XIANXIA_VRMMO_ROOT_BONES: string[] = [
  'Trung Chính Kinh Mạch (Kinh mạch đều đặn, đột phá tiểu cảnh giới an toàn, dễ điều dưỡng)',
  'Kiên Hậu Đan Điền (Đan điền chắc chắn, giảm nặng tổn hại căn cơ khi trọng thương/tử vong)',
  'Tế Nhuyễn Linh Mạch (Kinh mạch mềm dẻo, chịu được dược lực đan dược khá tốt khi xung quan)',
  'Hậu Tích Bạc Phát Cốt (Tu tiến chậm nhưng mỗi tầng rất chắc, ít bị phù phiếm linh lực)',
  'Phàm Cốt Tích Luyện (Căn cốt phổ thông — cần tĩnh dưỡng kỹ và đan phụ trợ khi phá đại cảnh)',
  'Cổ Mạch Hậu Bồi (Kinh mạch rộng, chịu tải chân khí mạnh khi đột phá nhưng tốn linh thạch bồi dưỡng)',
];

const XIANXIA_VRMMO_PROFILE_CACHE_PREFIX = 'ark_xianxia_vrmmo_profile_v1_';

export function normalizeXianxiaVrmmoProfile(
  input?: Partial<XianxiaVrmmoProfile> | null,
): XianxiaVrmmoProfile {
  const defaultCountry = EIDOLON_REAL_COUNTRIES[0];
  const resolvedLocation = resolveXianxiaVrmmoStartLocation(
    input?.starterRegionId,
    input?.starterRegionName,
  );
  const weapon = getXianxiaVrmmoWeaponById(input?.starterWeaponId);
  const validRealm =
    XIANXIA_VRMMO_REALMS.find((r) => r.id === input?.startingRealmId)?.id ||
    'luyen_khi_1';

  const realCountry = (input?.realCountry || defaultCountry.country).trim();
  const matchedCountry = EIDOLON_REAL_COUNTRIES.find(
    (c) => c.country.toLowerCase() === realCountry.toLowerCase(),
  );

  return {
    realCountry: realCountry || defaultCountry.country,
    realCity:
      (input?.realCity || '').trim() ||
      matchedCountry?.defaultCity ||
      defaultCountry.defaultCity,
    realProfession:
      (input?.realProfession || '').trim() || 'Người chơi độc lập (Đời thực 2026)',
    startingCash:
      (input?.startingCash || '').trim() ||
      matchedCountry?.defaultCash ||
      defaultCountry.defaultCash,
    daoName: (input?.daoName || '').trim() || 'Thanh Phong',
    inGameGender: (input?.inGameGender || '').trim() || 'Nam',
    inGameAppearance:
      (input?.inGameAppearance || '').trim() ||
      'Dáng người gọn gàng, khoác thanh bố đạo bào giản dị, ánh mắt trầm tĩnh cảnh giác',
    spiritRoot:
      (input?.spiritRoot || '').trim() || XIANXIA_VRMMO_SPIRIT_ROOTS[0],
    daoEmbryo:
      (input?.daoEmbryo || '').trim() || XIANXIA_VRMMO_DAO_EMBRYOS[0],
    physique:
      (input?.physique || '').trim() || XIANXIA_VRMMO_PHYSIQUES[0],
    rootBone:
      (input?.rootBone || '').trim() || XIANXIA_VRMMO_ROOT_BONES[0],
    starterRegionId: resolvedLocation.starterRegionId,
    starterRegionName: resolvedLocation.starterRegionName,
    starterWeaponId: weapon.id as XianxiaVrmmoStarterWeaponId,
    pathPreference:
      input?.pathPreference === 'huong_tong_mon' ? 'huong_tong_mon' : 'tan_tu',
    startLoggedIn:
      typeof input?.startLoggedIn === 'boolean' ? input.startLoggedIn : true,
    startingRealmId: validRealm,
    customStarterTechniques: (input?.customStarterTechniques || '').trim() || undefined,
    inheritedSaveSummary: (input?.inheritedSaveSummary || '').trim() || undefined,
    inheritedSaveSourceName:
      (input?.inheritedSaveSourceName || '').trim() || undefined,
    inheritedSaveRelations: Array.isArray(input?.inheritedSaveRelations)
      ? input.inheritedSaveRelations.map((s) => String(s || '').trim()).filter(Boolean).slice(0, 12)
      : undefined,
  };
}

export function saveXianxiaVrmmoProfileCache(
  worldName: string,
  profile: XianxiaVrmmoProfile,
): void {
  try {
    const key = `${XIANXIA_VRMMO_PROFILE_CACHE_PREFIX}${(worldName || 'default').trim().toLowerCase()}`;
    window.localStorage.setItem(key, JSON.stringify(profile));
  } catch {
    // ignore storage quota errors
  }
}

export function loadXianxiaVrmmoProfileCache(
  worldName?: string,
): XianxiaVrmmoProfile | undefined {
  try {
    const key = `${XIANXIA_VRMMO_PROFILE_CACHE_PREFIX}${(worldName || 'default').trim().toLowerCase()}`;
    const raw = window.localStorage.getItem(key);
    if (!raw) return undefined;
    return normalizeXianxiaVrmmoProfile(JSON.parse(raw));
  } catch {
    return undefined;
  }
}

export function resolveXianxiaVrmmoProfile(world?: WorldInfo): XianxiaVrmmoProfile {
  if (world?.xianxiaVrmmoProfile) {
    return normalizeXianxiaVrmmoProfile(world.xianxiaVrmmoProfile);
  }
  const cached = loadXianxiaVrmmoProfileCache(world?.name);
  if (cached) return cached;
  return normalizeXianxiaVrmmoProfile(undefined);
}

/**
 * Anti-inflation stat compression: clamps base stats & survival ceilings strictly
 * to the active cultivation realm / sub-stage so late-game stats NEVER balloon.
 */
export function clampXianxiaVrmmoStatsByRealm(meta: MvuEidolonVrmmoMeta): MvuEidolonVrmmoMeta {
  const tier = resolveXianxiaRealmTier(
    meta.cultivationRealm || meta.currentClass,
    meta.cultivationSubStage,
  );
  const clampStat = (val: unknown, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return Math.min(tier.statCap, Math.max(1, fallback));
    return Math.max(1, Math.min(tier.statCap, Math.round(n)));
  };

  const baseStats = {
    STR: clampStat(meta.baseStats?.STR, tier.statMin + 1),
    AGI: clampStat(meta.baseStats?.AGI, tier.statMin + 1),
    VIT: clampStat(meta.baseStats?.VIT, tier.statMin + 1),
    INT: clampStat(meta.baseStats?.INT, tier.statMin + 1),
    WIS: clampStat(meta.baseStats?.WIS, tier.statMin + 1),
  };

  // Allow +25% ceiling headroom for physique/technique bonuses while preventing runaway inflation
  const maxAllowedHp = Math.round(tier.hpMax * 1.25);
  const maxAllowedMp = Math.round(tier.mpMax * 1.25);
  const hpMax = Math.max(
    60,
    Math.min(maxAllowedHp, Math.round(Number(meta.survival?.hpMax) || tier.hpMax)),
  );
  const mpMax = Math.max(
    40,
    Math.min(maxAllowedMp, Math.round(Number(meta.survival?.mpMax) || tier.mpMax)),
  );
  const hp = Math.max(0, Math.min(hpMax, Math.round(Number(meta.survival?.hp) ?? hpMax)));
  const mp = Math.max(0, Math.min(mpMax, Math.round(Number(meta.survival?.mp) ?? mpMax)));

  const clampHidden = (val: unknown, cap: number, fallback: number): number => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.max(0, Math.min(cap, Math.round(n)));
  };

  return {
    ...meta,
    modeVariant: 'xianxia_vrmmo',
    cultivationRealm: meta.cultivationRealm?.trim() || `${tier.realm} · ${tier.subStage}`,
    cultivationSubStage: meta.cultivationSubStage?.trim() || tier.subStage,
    realmProgress: Math.max(
      0,
      Math.min(100, Math.round(Number(meta.realmProgress ?? meta.exp ?? 5) || 0)),
    ),
    daoHeart: Math.max(
      0,
      Math.min(100, Math.round(Number(meta.daoHeart ?? 72) || 72)),
    ),
    level: tier.order,
    exp: Math.max(
      0,
      Math.min(100, Math.round(Number(meta.realmProgress ?? meta.exp ?? 5) || 0)),
    ),
    expMax: 100,
    baseStats,
    hiddenStats: {
      Fame: clampHidden(meta.hiddenStats?.Fame, 10000, 0),
      Art: clampHidden(meta.hiddenStats?.Art, 150, 5),
      Leadership: clampHidden(meta.hiddenStats?.Leadership, 150, 3),
      Luck: clampHidden(meta.hiddenStats?.Luck, 100, 10),
      Endurance: clampHidden(meta.hiddenStats?.Endurance, 150, 10),
    },
    survival: {
      hp,
      hpMax,
      mp,
      mpMax,
      stamina: Math.max(
        0,
        Math.min(100, Math.round(Number(meta.survival?.stamina) ?? 100)),
      ),
      hunger: Math.max(
        0,
        Math.min(100, Math.round(Number(meta.survival?.hunger) ?? 90)),
      ),
      fatigue: Math.max(
        0,
        Math.min(100, Math.round(Number(meta.survival?.fatigue) ?? 5)),
      ),
    },
  };
}

export function buildXianxiaStarterEquipment(
  weaponId?: XianxiaVrmmoStarterWeaponId,
): EidolonEquipmentState {
  const weapon = getXianxiaVrmmoWeaponById(weaponId);
  return {
    mainHand: {
      name: weapon.name,
      quality: 'Phàm Phẩm',
      statsOrEffect: weapon.statsOrEffect,
      durabilityOrStatus: 'Độ bền: 100/100',
      isEmpty: false,
    },
    offHand: createEmptyEidolonEquipmentSlot(),
    armor: {
      name: 'Thanh Bố Đạo Bào',
      quality: 'Phàm Phẩm',
      statsOrEffect: '+3 Phòng ngự · Chắn gió sương cơ bản',
      durabilityOrStatus: 'Độ bền: 100/100',
      isEmpty: false,
    },
    cloak: createEmptyEidolonEquipmentSlot(),
    accessory: createEmptyEidolonEquipmentSlot(),
    mount: createEmptyEidolonEquipmentSlot(),
  };
}

export function createDefaultXianxiaVrmmoMeta(
  profileInput?: Partial<XianxiaVrmmoProfile> | null,
  mcName?: string,
): MvuEidolonVrmmoMeta {
  const p = normalizeXianxiaVrmmoProfile(profileInput);
  const loc = resolveXianxiaVrmmoStartLocation(
    p.starterRegionId,
    p.starterRegionName,
  );
  const tier =
    XIANXIA_VRMMO_REALMS.find((r) => r.id === p.startingRealmId) ||
    XIANXIA_VRMMO_REALMS[0];
  const weapon = getXianxiaVrmmoWeaponById(p.starterWeaponId);
  const daoTitle =
    p.daoName && p.daoName !== 'Thanh Phong'
      ? p.daoName
      : (mcName || p.daoName || 'Thanh Phong').trim();

  const baseTechniques: EidolonSkillMasteryItem[] = [
    {
      name: 'Dẫn Khí Quyết (Phàm Giai · Đại Trà)',
      rank: 'Sơ cấp',
      progress: 5,
      category: 'Công pháp Luyện Khí',
      note: 'Công pháp dẫn khí nhập thể phổ thông lưu truyền khắp đại lục, tốc độ hấp thụ linh khí chậm nhưng ổn định.',
    },
    {
      name: `Nhập Môn ${weapon.combatStyle}`,
      rank: 'Sơ cấp',
      progress: 10,
      category: 'Chiến kỹ căn bản',
      note: 'Kỹ thuật sử dụng binh khí căn bản để tự vệ trước linh thú hoang dã.',
    },
  ];

  const customTechs = parseEidolonCustomSkillsInput(
    p.customStarterTechniques,
    'Sơ cấp' as EidolonSkillRank,
    5,
    'Chiến Đấu',
  );
  const existingNames = new Set(baseTechniques.map((s) => s.name.toLowerCase()));
  for (const ct of customTechs) {
    if (!existingNames.has(ct.name.toLowerCase())) {
      baseTechniques.push(ct);
      existingNames.add(ct.name.toLowerCase());
    }
  }

  const starterInventory: EidolonInventoryItem[] = [
    {
      name: 'Ngọc Giản Dẫn Khí Quyết (Bản Đại Trà)',
      category: 'Bản thiết kế',
      quantity: 1,
      quality: 'Phàm Phẩm',
      effect: 'Khẩu quyết luyện khí nhập môn phổ thông',
    },
    {
      name: 'Lương Khô & Bình Nước Sạch',
      category: 'Tiêu hao',
      quantity: 3,
      quality: 'Phàm Phẩm',
      effect: 'Bổ sung thể lực & độ no khi thám hiểm đại lục',
    },
    {
      name: `Bản Đồ Sơ Lược ${loc.grandRegion.name}`,
      category: 'Vật phẩm nhiệm vụ',
      quantity: 1,
      quality: 'Phàm Phẩm',
      effect: `Đánh dấu lối đi quanh ${loc.spotName} và tuyến đường tới ${loc.marketHub.split('(')[0].trim()}`,
    },
  ];

  const starterQuests: EidolonQuestItem[] = [
    {
      title:
        p.pathPreference === 'huong_tong_mon'
          ? 'Tích Lũy Linh Thạch & Căn Cơ Cho Khảo Hạch Sơn Môn'
          : 'Lập Thân Tán Tu: Thám Hiểm Vùng & Giao Thương Phường Thị',
      rank: 'E',
      status: 'Đang làm',
      summary:
        p.pathPreference === 'huong_tong_mon'
          ? `Khởi đầu tại ${loc.spotName} (${loc.grandRegion.name}), dò xét nguồn linh thảo/khoáng thạch, rèn tu vi và chuẩn bị dự kỳ tuyển đệ tử năm đầu (${loc.nearbySectGate.split('(')[0].trim()}).`
          : `Ổn định bước chân tại ${loc.spotName} (${loc.grandRegion.name}), tìm kiếm linh thảo/linh khoáng theo chu kỳ hồi phục và giao thương an toàn tại ${loc.marketHub.split('(')[0].trim()}.`,
      reward: 'Linh Thạch, tư nguyên tu hành & cơ hội tham dự Đấu Giá Hội định kỳ',
    },
  ];

  const rawMeta: MvuEidolonVrmmoMeta = {
    modeVariant: 'xianxia_vrmmo',
    realDatetime: '2026-06-15 · 20:00 (Tối · Giờ địa phương)',
    realCountry: p.realCountry,
    realCity: p.realCity,
    realWorldLocation: `Nơi ở cá nhân tại ${p.realCity}`,
    realWorldCompanions: 'Ở một mình',
    realProfession: p.realProfession,
    cashBalance: p.startingCash,
    realAssets: ['Thiết bị Thần Thức Liên Kết (Neural Dive Gear)'],
    accountLockoutUntil: 'Sẵn sàng nhập giới',
    isLoggedIn: p.startLoggedIn,
    ign: daoTitle,
    inGameGender: p.inGameGender,
    inGameAppearance: p.inGameAppearance,
    inGameTime: 'Thái Sơ Lịch · Năm 1 · Tháng 1 · Ngày 1 · Giờ Thìn (07:30)',
    region: loc.regionDisplayName,
    subLocation: loc.subLocation,
    starterVillage: loc.spotName,
    hasGraduatedStarterVillage: true,
    level: tier.order,
    exp: 5,
    expMax: 100,
    gold: '8 Hạ Phẩm Linh Thạch',
    spiritStones: '8 Hạ Phẩm Linh Thạch',
    rmtRateNote:
      '1.000 Hạ = 1 Trung (10 USD) · 1.000 Trung = 1 Thượng (10.000 USD) · Sàn chỉ nhận Trung Phẩm, tối thiểu 10 Trung Phẩm (= 100 USD)/lần (Hạ Phẩm dùng nội bộ)',
    guildName: 'Tán Tu Tự Do (Chưa gia nhập Tông Môn)',
    sectStatus: 'Tán Tu Tự Do (Chưa gia nhập Tông Môn)',
    notorietyStatus: 'Vô Danh Tán Tu',
    cultivationRealm: `${tier.realm} · ${tier.subStage}`,
    cultivationSubStage: tier.subStage,
    realmProgress: 5,
    spiritRoot: p.spiritRoot,
    daoEmbryo: p.daoEmbryo || XIANXIA_VRMMO_DAO_EMBRYOS[0],
    physique: p.physique || XIANXIA_VRMMO_PHYSIQUES[0],
    rootBone: p.rootBone || XIANXIA_VRMMO_ROOT_BONES[0],
    foundationStatus: 'Căn cơ nguyên vẹn (Ổn định)',
    daoHeart: 75,
    auctionCountdown: `Còn 29 ngày mở Đấu Giá Hội định kỳ tại ${loc.marketHub.split('(')[0].trim()}`,
    resourceCycleNote: loc.ecologyCycle,
    activeEncounter: 'Chưa kích hoạt kỳ ngộ',
    deathPenaltyNote: 'Không có tổn thương tử vong',
    offlineSeclusionNote: p.startLoggedIn
      ? 'Đang trực tuyến (tự động Bế Quan khi ngắt kết nối)'
      : `Đang tự động Bế Quan tại ${loc.spotName}`,
    seclusionLocationNote: `${loc.spotName} (${loc.spawnCategoryLabel} · linh khí tự nhiên)`,
    baseStats: {
      STR: tier.statMin + 1,
      AGI: tier.statMin + 2,
      VIT: tier.statMin + 1,
      INT: tier.statMin + 2,
      WIS: tier.statMin + 2,
    },
    hiddenStats: {
      Fame: 0,
      Art: 6,
      Leadership: 3,
      Luck: 12,
      Endurance: 10,
    },
    survival: {
      hp: tier.hpMax,
      hpMax: tier.hpMax,
      mp: tier.mpMax,
      mpMax: tier.mpMax,
      stamina: 100,
      hunger: 92,
      fatigue: 5,
    },
    currentClass: `${tier.realm} · ${tier.subStage}`,
    classCategory: 'Chiến Đấu',
    classTier:
      tier.order >= 6 ? 'Bậc 4' : tier.order >= 5 ? 'Bậc 3' : tier.order >= 4 ? 'Bậc 2' : 'Bậc 1',
    isHiddenClass: false,
    evolutionPath: 'Luyện Khí → Trúc Cơ → Kim Đan → Nguyên Anh → Hóa Thần → Đại Thừa',
    skills: baseTechniques,
    equipment: buildXianxiaStarterEquipment(p.starterWeaponId),
    inventory: starterInventory,
    quests: starterQuests,
    // ZERO randomly spawned fake friends or companions at server launch!
    partyAndRelationships: [],
    recentLog: `Đặt chân tới ${loc.spotName} (${loc.spawnCategoryLabel} thuộc ${loc.grandRegion.name}) với thân phận Tán Tu chưa vào Tông Môn, bắt đầu hành trình sinh tồn và săn tài nguyên tự nhiên.`,
  };

  return clampXianxiaVrmmoStatsByRealm(rawMeta);
}

export function sanitizeXianxiaVrmmoMeta(
  raw: Partial<MvuEidolonVrmmoMeta> | Record<string, unknown> | null | undefined,
  fallback?: MvuEidolonVrmmoMeta | null,
): MvuEidolonVrmmoMeta {
  const base = fallback || createDefaultXianxiaVrmmoMeta();
  if (!raw || typeof raw !== 'object') return clampXianxiaVrmmoStatsByRealm(base);
  const rec = raw as Record<string, unknown>;

  const str = (key: string, fb: string): string => {
    const v = rec[key];
    return typeof v === 'string' && v.trim() ? v.trim() : fb;
  };
  const num = (val: unknown, fb: number): number => {
    const n = Number(val);
    return Number.isFinite(n) ? n : fb;
  };

  const spiritStones = str('spiritStones', str('gold', base.spiritStones || base.gold));
  const sectStatus = str('sectStatus', str('guildName', base.sectStatus || base.guildName));
  const cultivationRealm = str(
    'cultivationRealm',
    str('currentClass', base.cultivationRealm || base.currentClass),
  );
  const cultivationSubStage = str(
    'cultivationSubStage',
    base.cultivationSubStage || 'Tầng 1',
  );

  const rawBaseStats =
    rec.baseStats && typeof rec.baseStats === 'object'
      ? (rec.baseStats as Record<string, unknown>)
      : {};
  const rawHiddenStats =
    rec.hiddenStats && typeof rec.hiddenStats === 'object'
      ? (rec.hiddenStats as Record<string, unknown>)
      : {};
  const rawSurvival =
    rec.survival && typeof rec.survival === 'object'
      ? (rec.survival as Record<string, unknown>)
      : {};

  const equipment = sanitizeEidolonEquipmentState(
    (rec.equipment as Partial<EidolonEquipmentState> | undefined) || base.equipment,
  );

  const rawSkills = Array.isArray(rec.skills) ? rec.skills : base.skills;
  const skills: EidolonSkillMasteryItem[] = rawSkills
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const rankRaw = String(item.rank || 'Sơ cấp').trim();
      const rank: EidolonSkillRank =
        /viên\s*mãn|bậc\s*thầy|master/i.test(rankRaw)
          ? 'Bậc thầy'
          : /đại\s*thành|cao\s*cấp|advanced/i.test(rankRaw)
            ? 'Cao cấp'
            : /tiểu\s*thành|trung\s*cấp|intermediate/i.test(rankRaw)
              ? 'Trung cấp'
              : 'Sơ cấp';
      return {
        name: String(item.name || 'Công pháp').trim().slice(0, 96),
        rank,
        progress: Math.max(0, Math.min(100, Math.round(num(item.progress, 5)))),
        category:
          typeof item.category === 'string' && item.category.trim()
            ? item.category.trim()
            : 'Công pháp / Pháp thuật',
        note:
          typeof item.note === 'string' && item.note.trim()
            ? item.note.trim().slice(0, 180)
            : undefined,
      };
    })
    .filter((s) => s.name.length > 0)
    .slice(0, 24);

  const rawInv = Array.isArray(rec.inventory) ? rec.inventory : base.inventory;
  const inventory: EidolonInventoryItem[] = rawInv
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item): EidolonInventoryItem => {
      const cat: EidolonInventoryItem['category'] =
        item.category === 'Tác phẩm chế tác' ||
        item.category === 'Bản thiết kế' ||
        item.category === 'Tiêu hao' ||
        item.category === 'Vật phẩm nhiệm vụ'
          ? item.category
          : 'Nguyên liệu';
      return {
        name: String(item.name || '').trim().slice(0, 96),
        category: cat,
        quantity: Math.max(1, Math.round(num(item.quantity, 1))),
        quality:
          typeof item.quality === 'string' && item.quality.trim()
            ? item.quality.trim()
            : 'Phàm Phẩm',
        effect:
          typeof item.effect === 'string' && item.effect.trim()
            ? item.effect.trim().slice(0, 200)
            : undefined,
        estimatedGold:
          typeof item.estimatedGold === 'string' && item.estimatedGold.trim()
            ? item.estimatedGold.trim()
            : undefined,
      };
    })
    .filter((i) => i.name.length > 0)
    .slice(0, 40);

  const rawQuests = Array.isArray(rec.quests) ? rec.quests : base.quests;
  const quests: EidolonQuestItem[] = rawQuests
    .filter((item): item is Record<string, unknown> => Boolean(item && typeof item === 'object'))
    .map((item) => {
      const rankStr = String(item.rank || 'E').trim().toUpperCase();
      const rank: EidolonQuestItem['rank'] =
        rankStr === 'S' ||
        rankStr === 'A' ||
        rankStr === 'B' ||
        rankStr === 'C' ||
        rankStr === 'D' ||
        rankStr === 'F'
          ? rankStr
          : 'E';
      const statusStr = String(item.status || 'Đang làm').trim();
      const status: EidolonQuestItem['status'] =
        statusStr === 'Hoàn thành' || statusStr === 'Thất bại' || statusStr === 'Ẩn'
          ? statusStr
          : 'Đang làm';
      return {
        title: String(item.title || '').trim().slice(0, 110),
        rank,
        status,
        summary:
          typeof item.summary === 'string' && item.summary.trim()
            ? item.summary.trim().slice(0, 220)
            : undefined,
        reward:
          typeof item.reward === 'string' && item.reward.trim()
            ? item.reward.trim().slice(0, 140)
            : undefined,
      };
    })
    .filter((q) => q.title.length > 0)
    .slice(0, 16);

  const rawParty = Array.isArray(rec.partyAndRelationships)
    ? (rec.partyAndRelationships as EidolonPartyRelationItem[])
    : base.partyAndRelationships;
  const partyAndRelationships = deduplicateEidolonPartyRelations(rawParty);

  const merged: MvuEidolonVrmmoMeta = {
    ...base,
    modeVariant: 'xianxia_vrmmo',
    realDatetime: str('realDatetime', base.realDatetime),
    realCountry: str('realCountry', base.realCountry),
    realCity: str('realCity', base.realCity),
    realWorldLocation: str('realWorldLocation', base.realWorldLocation),
    realWorldCompanions: str('realWorldCompanions', base.realWorldCompanions),
    realProfession: str('realProfession', base.realProfession),
    cashBalance: str('cashBalance', base.cashBalance),
    realAssets: Array.isArray(rec.realAssets)
      ? rec.realAssets.map((a) => String(a || '').trim()).filter(Boolean).slice(0, 16)
      : base.realAssets,
    accountLockoutUntil: str('accountLockoutUntil', base.accountLockoutUntil),
    isLoggedIn:
      typeof rec.isLoggedIn === 'boolean' ? rec.isLoggedIn : base.isLoggedIn,
    ign: str('ign', base.ign),
    inGameGender: str('inGameGender', base.inGameGender),
    inGameAppearance: str('inGameAppearance', base.inGameAppearance),
    inGameTime: str('inGameTime', base.inGameTime),
    region: str('region', base.region),
    subLocation: str('subLocation', base.subLocation),
    starterVillage: str('starterVillage', base.starterVillage),
    hasGraduatedStarterVillage: true,
    gold: spiritStones,
    spiritStones,
    guildName: sectStatus,
    sectStatus,
    notorietyStatus: str('notorietyStatus', base.notorietyStatus),
    cultivationRealm,
    cultivationSubStage,
    currentClass: cultivationRealm,
    realmProgress: Math.max(
      0,
      Math.min(100, Math.round(num(rec.realmProgress ?? rec.exp, base.realmProgress ?? 5))),
    ),
    spiritRoot: str('spiritRoot', base.spiritRoot || XIANXIA_VRMMO_SPIRIT_ROOTS[0]),
    daoEmbryo: str('daoEmbryo', base.daoEmbryo || XIANXIA_VRMMO_DAO_EMBRYOS[0]),
    physique: str('physique', base.physique || XIANXIA_VRMMO_PHYSIQUES[0]),
    rootBone: str('rootBone', base.rootBone || XIANXIA_VRMMO_ROOT_BONES[0]),
    foundationStatus: str(
      'foundationStatus',
      base.foundationStatus || 'Căn cơ nguyên vẹn (Ổn định)',
    ),
    daoHeart: Math.max(0, Math.min(100, Math.round(num(rec.daoHeart, base.daoHeart ?? 75)))),
    auctionCountdown: str('auctionCountdown', base.auctionCountdown || 'Đấu Giá Hội cuối tháng'),
    resourceCycleNote: str('resourceCycleNote', base.resourceCycleNote || ''),
    activeEncounter: str('activeEncounter', base.activeEncounter || 'Chưa kích hoạt kỳ ngộ'),
    deathPenaltyNote: str('deathPenaltyNote', base.deathPenaltyNote || 'Không có tổn thương tử vong'),
    offlineSeclusionNote: str(
      'offlineSeclusionNote',
      base.offlineSeclusionNote || 'Đang trực tuyến (tự động Bế Quan khi ngắt kết nối)',
    ),
    seclusionLocationNote: str(
      'seclusionLocationNote',
      base.seclusionLocationNote || `${str('starterVillage', base.starterVillage)}`,
    ),
    evolutionPath: str(
      'evolutionPath',
      base.evolutionPath || 'Luyện Khí → Trúc Cơ → Kim Đan → Nguyên Anh → Hóa Thần → Đại Thừa',
    ),
    baseStats: {
      STR: num(rawBaseStats.STR, base.baseStats.STR),
      AGI: num(rawBaseStats.AGI, base.baseStats.AGI),
      VIT: num(rawBaseStats.VIT, base.baseStats.VIT),
      INT: num(rawBaseStats.INT, base.baseStats.INT),
      WIS: num(rawBaseStats.WIS, base.baseStats.WIS),
    },
    hiddenStats: {
      Fame: num(rawHiddenStats.Fame, base.hiddenStats.Fame),
      Art: num(rawHiddenStats.Art, base.hiddenStats.Art),
      Leadership: num(rawHiddenStats.Leadership, base.hiddenStats.Leadership),
      Luck: num(rawHiddenStats.Luck, base.hiddenStats.Luck),
      Endurance: num(rawHiddenStats.Endurance, base.hiddenStats.Endurance),
    },
    survival: {
      hp: num(rawSurvival.hp, base.survival.hp),
      hpMax: num(rawSurvival.hpMax, base.survival.hpMax),
      mp: num(rawSurvival.mp, base.survival.mp),
      mpMax: num(rawSurvival.mpMax, base.survival.mpMax),
      stamina: num(rawSurvival.stamina, base.survival.stamina),
      hunger: num(rawSurvival.hunger, base.survival.hunger),
      fatigue: num(rawSurvival.fatigue, base.survival.fatigue),
    },
    skills: skills.length > 0 ? skills : base.skills,
    equipment,
    inventory,
    quests,
    partyAndRelationships,
    recentLog: str('recentLog', base.recentLog || ''),
  };

  return clampXianxiaVrmmoStatsByRealm(merged);
}

export function mergeMvuXianxiaVrmmoMeta(
  prev?: MvuEidolonVrmmoMeta | null,
  incoming?: Partial<MvuEidolonVrmmoMeta> | null,
): MvuEidolonVrmmoMeta {
  const base = sanitizeXianxiaVrmmoMeta(prev);
  if (!incoming) return base;
  const mergedIncoming = sanitizeXianxiaVrmmoMeta(incoming, base);
  // Preserve prior met NPCs/companions so nobody is silently dropped when off-screen
  const combinedParty = deduplicateEidolonPartyRelations([
    ...(base.partyAndRelationships || []),
    ...(mergedIncoming.partyAndRelationships || []),
  ]);
  return clampXianxiaVrmmoStatsByRealm({
    ...mergedIncoming,
    partyAndRelationships: combinedParty,
  });
}

export function extractXianxiaVrmmoHudFromText(
  rawText: string,
  fallback?: MvuEidolonVrmmoMeta | null,
): MvuEidolonVrmmoMeta | null {
  if (!rawText || !/THÁI SƠ LINH GIỚI|TU TIÊN VRMMO HUD/i.test(rawText)) {
    return null;
  }
  const base = sanitizeXianxiaVrmmoMeta(fallback);
  const next: MvuEidolonVrmmoMeta = {
    ...base,
    baseStats: { ...base.baseStats },
    hiddenStats: { ...base.hiddenStats },
    survival: { ...base.survival },
  };

  const statusLine = /Trạng\s*thái:\s*([^|\n]+)(?:\|\s*(?:🔒\s*)?Thần\s*thức:\s*([^|\n]+))?(?:\|\s*(?:🧘\s*)?Bế\s*quan:\s*([^\n]+))?/i.exec(
    rawText,
  );
  if (statusLine) {
    const rawStatus = statusLine[1].trim();
    const st = rawStatus.toLowerCase();
    next.isLoggedIn =
      !(st.includes('ngoài đời') && !st.includes('trong linh giới')) &&
      !st.includes('offline') &&
      !st.includes('thoát');
    if (statusLine[2]?.trim()) {
      next.accountLockoutUntil = statusLine[2].trim();
    }
    if (statusLine[3]?.trim()) {
      next.offlineSeclusionNote = statusLine[3].trim();
    }
  }

  const realmMatch = /Cảnh giới:\s*([^|\n(]+)(?:\((\d{1,3})%\))?/i.exec(rawText);
  if (realmMatch) {
    next.cultivationRealm = realmMatch[1].trim();
    next.currentClass = next.cultivationRealm;
    if (realmMatch[2]) next.realmProgress = Number(realmMatch[2]);
  }
  const sectMatch = /Tông môn:\s*([^|\n]+)/i.exec(rawText);
  if (sectMatch) {
    next.sectStatus = sectMatch[1].trim();
    next.guildName = next.sectStatus;
  }
  const stonesMatch = /Linh thạch:\s*([^|\n]+)/i.exec(rawText);
  if (stonesMatch) {
    next.spiritStones = stonesMatch[1].trim();
    next.gold = next.spiritStones;
  }
  const locMatch = /Địa vực:\s*([^|\n]+)/i.exec(rawText);
  if (locMatch) {
    const parts = locMatch[1].split('·').map((s) => s.trim()).filter(Boolean);
    if (parts[0]) next.region = parts[0];
    if (parts.length > 1) next.subLocation = parts.slice(1).join(' · ');
  }
  const timeMatch = /Linh Giới(?:\s*\([^)]*\))?:\s*([^|\n]+)/i.exec(rawText);
  if (timeMatch) next.inGameTime = timeMatch[1].trim();
  const realTimeMatch = /Đời thực:\s*([^|\n]+)/i.exec(rawText);
  if (realTimeMatch) next.realDatetime = realTimeMatch[1].trim();

  const hpMatch = /Khí huyết\s*(\d+)\s*\/\s*(\d+)/i.exec(rawText);
  if (hpMatch) {
    next.survival.hp = Number(hpMatch[1]);
    next.survival.hpMax = Number(hpMatch[2]);
  }
  const mpMatch = /Linh lực\s*(\d+)\s*\/\s*(\d+)/i.exec(rawText);
  if (mpMatch) {
    next.survival.mp = Number(mpMatch[1]);
    next.survival.mpMax = Number(mpMatch[2]);
  }
  const stamMatch = /Thể lực\s*(\d{1,3})%/i.exec(rawText);
  if (stamMatch) next.survival.stamina = Number(stamMatch[1]);
  const daoHeartMatch = /Đạo tâm\s*(\d{1,3})/i.exec(rawText);
  if (daoHeartMatch) next.daoHeart = Number(daoHeartMatch[1]);

  const statMap: Array<[keyof MvuEidolonVrmmoMeta['baseStats'], RegExp]> = [
    ['STR', /(?:Căn cốt|STR)\s*[:：]?\s*(\d{1,4})/i],
    ['AGI', /(?:Thân pháp|AGI)\s*[:：]?\s*(\d{1,4})/i],
    ['VIT', /(?:Thể phách|VIT)\s*[:：]?\s*(\d{1,4})/i],
    ['INT', /(?:Thần thức|INT)\s*[:：]?\s*(\d{1,4})/i],
    ['WIS', /(?:Ngộ tính|WIS)\s*[:：]?\s*(\d{1,4})/i],
  ];
  for (const [key, rx] of statMap) {
    const m = rx.exec(rawText);
    if (m) next.baseStats[key] = Number(m[1]);
  }

  const hiddenMap: Array<[keyof MvuEidolonVrmmoMeta['hiddenStats'], RegExp]> = [
    ['Fame', /(?:Danh vọng|Fame)\s*[:：]?\s*(\d{1,6})/i],
    ['Art', /(?:Nghệ|Art)\s*[:：]?\s*(\d{1,4})/i],
    ['Luck', /(?:Cơ duyên|Khí vận|Luck)\s*[:：]?\s*(\d{1,4})/i],
    ['Leadership', /(?:Uy vọng|Lead)\s*[:：]?\s*(\d{1,4})/i],
  ];
  for (const [key, rx] of hiddenMap) {
    const m = rx.exec(rawText);
    if (m) next.hiddenStats[key] = Number(m[1]);
  }

  const auctionMatch = /Đấu Giá Hội:\s*([^|\n]+)/i.exec(rawText);
  if (auctionMatch) next.auctionCountdown = auctionMatch[1].trim();
  const encounterMatch = /Kỳ ngộ:\s*([^|\n]+)/i.exec(rawText);
  if (encounterMatch) next.activeEncounter = encounterMatch[1].trim();
  const foundationMatch = /Căn cơ:\s*([^|\n]+)/i.exec(rawText);
  if (foundationMatch) next.foundationStatus = foundationMatch[1].trim();
  const seclusionLocMatch = /Nơi\s*bế\s*quan:\s*([^|\n]+)/i.exec(rawText);
  if (seclusionLocMatch) next.seclusionLocationNote = seclusionLocMatch[1].trim();

  // Parse qualitative 4 cultivation traits line without clobbering numeric STR ("Căn cốt 10")
  const traitsLineMatch = /Tứ\s*Căn\s*Cơ\s*[:：]\s*([^\n]+)/i.exec(rawText);
  const traitsScope = traitsLineMatch ? traitsLineMatch[1] : rawText;
  const spiritRootMatch = /Linh\s*căn\s*[:：]\s*([^|·\n]+(?:\([^)]*\))?)/i.exec(traitsScope);
  if (spiritRootMatch && !/^\d+$/.test(spiritRootMatch[1].trim())) {
    next.spiritRoot = spiritRootMatch[1].trim();
  }
  const daoEmbryoMatch = /Đạo\s*thai\s*[:：]\s*([^|·\n]+(?:\([^)]*\))?)/i.exec(traitsScope);
  if (daoEmbryoMatch && !/^\d+$/.test(daoEmbryoMatch[1].trim())) {
    next.daoEmbryo = daoEmbryoMatch[1].trim();
  }
  const physiqueMatch = /Thể\s*chất\s*[:：]\s*([^|·\n]+(?:\([^)]*\))?)/i.exec(traitsScope);
  if (physiqueMatch && !/^\d+$/.test(physiqueMatch[1].trim())) {
    next.physique = physiqueMatch[1].trim();
  }
  if (traitsLineMatch) {
    const rootBoneMatch = /Căn\s*cốt\s*[:：]\s*([^|·\n]+(?:\([^)]*\))?)/i.exec(traitsLineMatch[1]);
    if (rootBoneMatch && !/^\d+$/.test(rootBoneMatch[1].trim())) {
      next.rootBone = rootBoneMatch[1].trim();
    }
  }

  return clampXianxiaVrmmoStatsByRealm(next);
}

export function syncXianxiaVrmmoSnapshotFromMeta(
  meta: MvuEidolonVrmmoMeta,
  existing?: MvuSnapshot | null,
  mcName?: string,
): MvuSnapshot {
  const clamped = clampXianxiaVrmmoStatsByRealm(meta);
  const synced = syncEidolonVrmmoSnapshotFromMeta(clamped, existing, mcName);
  const realmLabel = clamped.cultivationRealm || 'Luyện Khí · Tầng 1';
  const stones = clamped.spiritStones || clamped.gold || '0 Hạ Phẩm Linh Thạch';
  const aptitudeSummary = [
    clamped.spiritRoot ? `Linh căn: ${clamped.spiritRoot.split('(')[0].trim()}` : '',
    clamped.daoEmbryo ? `Đạo thai: ${clamped.daoEmbryo.split('(')[0].trim()}` : '',
    clamped.physique ? `Thể chất: ${clamped.physique.split('(')[0].trim()}` : '',
    clamped.rootBone ? `Căn cốt: ${clamped.rootBone.split('(')[0].trim()}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
  return {
    ...synced,
    eidolonVrmmo: clamped,
    destiny: {
      ...(synced.destiny || {
        name: clamped.ign || mcName || 'Tán Tu',
        realm: realmLabel,
        title: clamped.notorietyStatus || 'Vô Danh Tán Tu',
        aptitude: aptitudeSummary || clamped.spiritRoot || 'Tam Linh Căn',
        fortune: `Cơ duyên ${clamped.hiddenStats.Luck}`,
        location: `${clamped.region} · ${clamped.subLocation}`,
      }),
      name: clamped.ign || mcName || 'Tán Tu',
      realm: `${realmLabel} (${clamped.realmProgress ?? 0}%)`,
      title: clamped.notorietyStatus || 'Vô Danh Tán Tu',
      aptitude: aptitudeSummary || clamped.spiritRoot || 'Tam Linh Căn',
      faction: clamped.sectStatus || 'Tán Tu Tự Do (Chưa gia nhập Tông Môn)',
      bodyStatus: clamped.foundationStatus || 'Căn cơ ổn định',
      location: `${clamped.region} · ${clamped.subLocation}`,
    },
    vitals: {
      ...(synced.vitals || {}),
      hp: {
        current: clamped.survival.hp,
        max: clamped.survival.hpMax,
        label: 'Khí huyết',
      },
      qi: {
        current: clamped.survival.mp,
        max: clamped.survival.mpMax,
        label: 'Linh lực',
      },
      currency: stones,
      reputation: clamped.notorietyStatus || 'Vô Danh Tán Tu',
      condition: clamped.foundationStatus || 'Căn cơ ổn định',
    },
  };
}

export function buildXianxiaVrmmoImmutableSaveLockPromptBlock(
  meta?: MvuEidolonVrmmoMeta | null,
): string {
  if (!meta) return '';
  const m = clampXianxiaVrmmoStatsByRealm(meta);
  const tier = resolveXianxiaRealmTier(m.cultivationRealm, m.cultivationSubStage);
  const partyList =
    m.partyAndRelationships.length > 0
      ? m.partyAndRelationships
          .map((r) => `${r.name} (${r.role} · Thiện cảm ${r.affinity}/100)`)
          .join(' ; ')
      : 'Chưa có đồng hành (CẤM tự bịa bạn cũ hay spawn random người quen)';

  return [
    '[KHÓA BẤT BIẾN — THÁI SƠ LINH GIỚI · TU TIÊN VRMMO (CHỐNG LẠM PHÁT & NHẬP VAI 100%)]',
    `- Đạo hiệu: ${m.ign} | Cảnh giới: ${m.cultivationRealm} (Tiến độ ${m.realmProgress ?? 0}%) | Trạng thái căn cơ: ${m.foundationStatus || 'Ổn định'}.`,
    `- Tứ Đại Căn Cơ (KHÔNG làm phình chỉ số vượt trần cảnh giới): Linh căn [${m.spiritRoot || XIANXIA_VRMMO_SPIRIT_ROOTS[0]}] · Đạo thai [${m.daoEmbryo || XIANXIA_VRMMO_DAO_EMBRYOS[0]}] · Thể chất [${m.physique || XIANXIA_VRMMO_PHYSIQUES[0]}] · Căn cốt [${m.rootBone || XIANXIA_VRMMO_ROOT_BONES[0]}].`,
    `- Tông môn: ${m.sectStatus || 'Tán Tu Tự Do (Chưa gia nhập Tông Môn)'} | Linh thạch: ${m.spiritStones || m.gold}.`,
    `- Chỉ số ĐÃ NÉN THEO CẢNH GIỚI (Trần cảnh giới hiện tại = ${tier.statCap}, TUYỆT ĐỐI CẤM lạm phát vượt trần): Căn cốt ${m.baseStats.STR} · Thân pháp ${m.baseStats.AGI} · Thể phách ${m.baseStats.VIT} · Thần thức ${m.baseStats.INT} · Ngộ tính ${m.baseStats.WIS} | Ẩn: Danh vọng ${m.hiddenStats.Fame} · Nghệ ${m.hiddenStats.Art} · Cơ duyên ${m.hiddenStats.Luck} · Uy vọng ${m.hiddenStats.Leadership}.`,
    `- Sinh tồn & Đạo tâm: Khí huyết ${m.survival.hp}/${m.survival.hpMax} · Linh lực ${m.survival.mp}/${m.survival.mpMax} · Thể lực ${m.survival.stamina}% · Đạo tâm ${m.daoHeart ?? 75}/100.`,
    `- Địa vực hiện tại: ${m.region} · ${m.subLocation} | Quy mô đại lục: Ngũ Đại Vực (Đông Hoang, Trung Châu, Tây Mạc, Nam Cương, Bắc Nguyên) & Vô Tận Hải Vực với hàng trăm ngàn vùng địa lý lớn nhỏ, hàng trăm thành trì, hàng trăm phường thị lớn nhỏ, hàng chục tiên thành, hàng trăm tông môn & hàng chục đạo thống | Chu kỳ tài nguyên: ${m.resourceCycleNote || 'Hồi phục theo linh mạch tự nhiên'}.`,
    `- Nhịp thời gian tu tiên (1 ngày = 1 năm) & Bế Quan Offline: **1 ngày đời thực = 1 năm (365 ngày) trong Thái Sơ Linh Giới** (~1 giờ thực ≈ 15 ngày Linh Giới). Khi MC thoát khỏi Linh Giới về Đời Thực (offline, không phải đang khóa 24h tử vong), hóa thân **tự động tiến vào trạng thái Bế Quan tu luyện** tại động phủ/vị trí hiện tại (hoặc nơi ẩn nấp an toàn gần nhất nếu đang ở hoang dã). Khi online trở lại, hệ thống tự đối chiếu thời gian offline đã trôi qua (quy đổi 1 ngày thực = 1 năm Linh Giới) để cộng dồn Tu Vi / Linh Lực / Độ Thuần Thục Công Pháp tỷ lệ thuận theo: (a) tổng thời gian offline, (b) nồng độ linh khí nơi bế quan (Động phủ Tông Môn/Linh mạch/Tụ Linh Trận cao hơn hẳn quán trọ/hoang dã), (c) phẩm cấp công pháp & tư chất/Linh Căn, (d) đan dược hỗ trợ nếu có (trừ đúng số lượng), đồng thời hiển thị thông báo Thiên Đạo ngắn gọn về thời gian bế quan, linh khí nơi tu luyện và lượng tu vi tăng thêm. Tử vong vẫn giữ cứng **khóa thần thức 24 giờ đời thực** (= 1 năm Linh Giới) và **hao tổn thọ nguyên**.`,
    `- Trạng thái Bế Quan hiện hành: ${m.offlineSeclusionNote || 'Trực tuyến'} | Nơi bế quan/trú ẩn: ${m.seclusionLocationNote || m.subLocation}.`,
    `- Đấu Giá Hội định kỳ: ${m.auctionCountdown || 'Mở định kỳ cuối tháng tại Phường Thị'} | Kỳ ngộ: ${m.activeEncounter || 'Chưa kích hoạt'}.`,
    `- Nhân vật đã gặp / Đồng hành hiện có: ${partyList}.`,
    '- TUYỂN ĐỆ TỬ & TRẮC THÍ LINH CĂN NĂM ĐẦU MỞ GIỚI: Trong năm đầu (Năm 1 Thái Sơ Lịch), hàng trăm Tông Môn & hàng chục Đạo Thống khắp Ngũ Đại Vực – Hải Vực luân phiên mở đợt tuyển đệ tử & Trắc Thí Linh Căn; cả NPC lẫn nhân vật đại diện người chơi khác từ nhiều địa vực/thôn trấn/thành trì/phường thị/tiên thành/tông môn đều đổ về cạnh tranh suất nhập môn. Ai trượt hoặc không dự vẫn tự do hành tẩu với thân phận Tán Tu.',
    '- GIẾT NGƯỜI ĐOẠT BẢO NGẪU NHIÊN (RANDOM) & SÁT TÂM BIẾN ĐỔI: Ngoài khu bảo hộ của Phường Thị/Tiên Thành/sơn môn KHÔNG mặc định an toàn tuyệt đối; khi săn tài nguyên hiếm, vào Kỳ Ngộ/Bí Cảnh hay rời Phường Thị/Hắc Thị/Đấu Giá Hội mang bảo vật/Linh Thạch luôn có xác suất ngẫu nhiên gặp phục kích đoạt bảo từ cả **NPC nổi sát tâm** lẫn **tu sĩ đại diện người chơi khác đột ngột nổi sát tâm / đổi sát tâm lật mặt**.',
    '- KINH TẾ LINH THẠCH & CHỐNG CÀY RMT Ồ ẠT: 1.000 Hạ Phẩm = 1 Trung Phẩm (10 USD) · 1.000 Trung Phẩm = 1 Thượng Phẩm (10.000 USD). Sàn giao dịch chỉ chấp nhận Trung Phẩm tối thiểu 10 Trung Phẩm (= 100 USD)/lần; Hạ Phẩm chỉ dùng tu luyện/tiêu hao nội bộ. Đầu/trung kỳ tu sĩ ưu tiên giữ lại tích lũy hướng Thượng Phẩm (10.000 USD); đoàn đông cày RMT ồ ạt bị chế tài đúng thực tế (khó tụ họp trên đại lục hàng trăm ngàn địa vực, không chắc có Trung Phẩm 1–2 tuần đầu, cạn nguồn cục bộ, dễ bị phục kích tranh đoạt).',
    '- NPC, ĐỒNG ĐẠO TRÁI ĐẤT CÙNG LỨA, SHOWBIZ & CHÚ THÍCH NGOẶC ĐƠN `(...)`: ĐỒNG BỘ MỐC MỞ GIỚI (CẤM XUYÊN KHÔNG TRƯỚC): Thái Sơ Linh Giới vừa mở ra cho nhân loại Trái Đất; TẤT CẢ đồng đạo từ Trái Đất (gồm Main, idol có ngoặc `(Nghệ danh / Tên thật)` và người thường có ngoặc `(KR/CN/JP/VN/US...)`) đều mới bước vào tu tiên kể từ ngày mở giới (Tán Tu / Luyện Khí sơ–trung kỳ / mới nhập môn hoặc đang lang bạt — chỉ ngang vai phải lứa, TUYỆT ĐỐI CẤM làm sư huynh nội môn lâu năm, chân truyền thâm niên hay trưởng lão dạy đời). CHỈ NPC BẢN ĐỊA thuần túy (KHÔNG gắn ngoặc đơn `(...)`, VD: `Triệu Thanh Phong`, `Lý Chấp Sự`, `Huyền Chân Tử`) mới có thâm niên tông môn từ trước ngày mở giới và gọi Main là "tiểu tử mới nhập môn". Cả hai nhóm đều lão luyện cảnh giác (cấm "gà mờ"), không tự bịa bạn cũ/đồng hành vô căn cứ. Tên nhân vật Showbiz dùng đúng tên Hán Việt trong Bảng Quy Đổi Idol K-Pop luôn kích hoạt (`Kim Trân Ni (Jennie)`, `Lạp Lệ Sa (Lisa)`, `Phạm Ngọc Hân (Hanni)` giữ tên Việt; người ngoài bảng như `Bae Suzy` phiên âm Hán Việt tự nhiên). Mọi phần trong `(...)` CHỈ LÀ CHÚ THÍCH CHO USER ĐỌC, không phải bảng tên trong game; In-Character các bên không mặc nhiên biết thân phận thật trừ khi quen từ trước hoặc nghe tên Hán Việt na ná tên ngoài đời nên suy đoán. Nhập vai tu tiên 100% (cấm nhắc "người chơi", "game", "server", "thế giới khác", "EXP", "level", "NPC").',
  ].join('\n');
}

export function buildXianxiaVrmmoProfilePromptBlock(
  profileInput?: Partial<XianxiaVrmmoProfile> | null,
): string {
  const p = normalizeXianxiaVrmmoProfile(profileInput);
  const loc = resolveXianxiaVrmmoStartLocation(
    p.starterRegionId,
    p.starterRegionName,
  );
  const weapon = getXianxiaVrmmoWeaponById(p.starterWeaponId);
  const tier =
    XIANXIA_VRMMO_REALMS.find((r) => r.id === p.startingRealmId) ||
    XIANXIA_VRMMO_REALMS[0];

  return [
    '[HỒ SƠ KHỞI ĐẦU — THÁI SƠ LINH GIỚI · TU TIÊN VRMMO (KẾ THỪA LÕI VRMMO)]',
    `- Đạo hiệu / Danh xưng: ${p.daoName} · Giới tính: ${p.inGameGender} · Ngoại hình: ${p.inGameAppearance}.`,
    `- Cảnh giới mở màn: ${tier.realm} · ${tier.subStage} (Trần chỉ số nén chống lạm phát: ${tier.statMin}–${tier.statCap}).`,
    `- Tứ Đại Căn Cơ Tu Hành (Phân định rõ vai trò, giữ chặt trần nén chỉ số):`,
    `  + Linh Căn (dẫn khí · tương thích công pháp/dược/trận · cảm ứng cơ duyên · có thể nâng cấp qua Thiên Tài Địa Bảo hiếm nhưng vẫn chịu trần nén chỉ số): ${p.spiritRoot}.`,
    `  + Đạo Thai (nền đạo vận · đạo đồ & thần thông · kháng tâm ma/lôi kiếp · ổn định khi biến hóa lớn): ${p.daoEmbryo || XIANXIA_VRMMO_DAO_EMBRYOS[0]}.`,
    `  + Thể Chất (nhục thân · thể lực · kháng chướng khí/độc/môi trường/thương thế · chịu tải & độ bền binh khí/pháp bảo): ${p.physique || XIANXIA_VRMMO_PHYSIQUES[0]}.`,
    `  + Căn Cốt (độ vững kinh mạch & đan điền · an toàn đột phá · giảm nặng tổn hại căn cơ khi trọng thương/tử vong): ${p.rootBone || XIANXIA_VRMMO_ROOT_BONES[0]}.`,
    `- Thân phận mở màn: **Tán Tu Tự Do (Chưa gia nhập bất kỳ Tông Môn nào)** · Định hướng: ${p.pathPreference === 'huong_tong_mon' ? 'Tích lũy căn cơ & tài nguyên để tham dự khảo hạch gia nhập Tiên Môn' : 'Tán Tu Tự Do thám hiểm, săn tài nguyên, giao dịch Phường Thị & Đấu Giá Hội'}.`,
    `- Bộ khởi đầu cố định (KHÔNG cho sẵn thần công hay pháp bảo cao cấp): 1 Công pháp luyện khí đại trà (\`Dẫn Khí Quyết [Phàm Giai]\`), 1 Vũ khí cơ bản (\`${weapon.name} [Phàm Phẩm]\`), 1 Trang phục khởi đầu (\`Thanh Bố Đạo Bào [Phàm Phẩm]\`).`,
    `- Đại Vực & Điểm xuất phát mở màn (KHÔNG có bãi farm quái): **${loc.grandRegion.name}** · Phân loại điểm xuất phát: **${loc.spawnCategoryLabel}** · Điểm khởi đầu: **${loc.spotName}** (${loc.subLocation}) · Phường Thị/Tiên Thành gần nhất: ${loc.marketHub} · Tài nguyên khu vực: ${loc.naturalResources} · Chu kỳ sinh thái: ${loc.ecologyCycle} · Thế lực lân cận: ${loc.nearbySectGate}.`,
    `- Quy mô Phàm Giới thực tế: Toàn đại lục gồm **Ngũ Đại Vực (Đông Hoang, Trung Châu, Tây Mạc, Nam Cương, Bắc Nguyên) & Vô Tận Hải Vực** với **hàng trăm ngàn vùng địa lý lớn nhỏ, hàng trăm thành trì, hàng trăm phường thị lớn nhỏ, hàng chục tiên thành, hàng trăm tông môn và hàng chục đạo thống** (${loc.grandRegion.name}: ${loc.grandRegion.scaleNote}). Các tên gọi gợi ý chỉ là điểm mốc tiêu biểu, tuyệt đối không thu hẹp thế giới.`,
    `- Tỷ lệ thời gian tu tiên dài ngày (1 ngày = 1 năm): **1 ngày ngoài đời thực = 1 năm (365 ngày) trong Thái Sơ Linh Giới** (~1 giờ thực ≈ 15 ngày Linh Giới — đồng bộ bế quan dài ngày, đợt tuyển đệ tử năm đầu, chu kỳ tài nguyên & Đấu Giá Hội; phạt tử vong giữ cứng **khóa thần thức 24 giờ đời thực = 1 năm Linh Giới** và giữ cơ chế **hao tổn thọ nguyên** khi gặp biến cố/đột phá rủi ro).`,
    `- Tầng Đời Thực 2026 (Chỉ áp dụng khi nhân vật chủ động thoát giới/log out; khi đang trong Linh Giới tuyệt đối không phá vỡ nhập vai): ${p.realCountry} · ${p.realCity} · ${p.realProfession} · Vốn đời thực: ${p.startingCash}.`,
    ...(p.inheritedSaveSummary
      ? [
          `- Lịch sử kế thừa từ save cũ${p.inheritedSaveSourceName ? ` (${p.inheritedSaveSourceName})` : ''}: ${p.inheritedSaveSummary}`,
        ]
      : []),
    '- QUY TẮC BẮT BUỘC TOÀN CỤC:',
    '  1. CHỐNG LẠM PHÁT CHỈ SỐ & VAI TRÒ TỨ ĐẠI CĂN CƠ: Nén chặt biên độ chỉ số theo cảnh giới/tiểu cảnh giới; 4 yếu tố Linh Căn · Đạo Thai · Thể Chất · Căn Cốt tạo chiều sâu thực chiến (tốc độ dẫn khí, tương thích thuộc tính/đại đạo, kháng tâm ma/thiên kiếp, sức bền môi trường/thương tích, độ an toàn đột phá/giảm tổn hại căn cơ) mà KHÔNG thổi phồng chỉ số vượt trần cảnh giới; không biến tạp linh căn thành phế vật tuyệt đối cũng không biến đơn linh căn thành vô địch vô điều kiện.',
    '  2. KHÔNG BÃI FARM QUÁI — ĐI SĂN TÀI NGUYÊN TỰ NHIÊN & NHỊP THỜI GIAN 1 NGÀY THỰC = 1 NĂM LINH GIỚI: Bỏ hoàn toàn cơ chế quái spawn theo bãi cày cấp. Trọng tâm là thám hiểm, săn linh thảo, linh khoáng, linh thú/sinh linh hoang dã theo sinh cảnh có chu kỳ hồi phục sinh thái đồng bộ nhịp **1 ngày thực = 1 năm (365 ngày) Linh Giới** (~1 giờ thực ≈ 15 ngày Linh Giới).',
    '  3. QUY MÔ ĐẠI LỤC THỰC TẾ, TUYỂN ĐỆ TỬ NĂM ĐẦU, KỲ NGỘ & ĐẤU GIÁ HỘI: Phản ánh đúng Phàm Giới rộng hàng trăm ngàn vùng địa lý, hàng trăm thành trì & phường thị, hàng chục tiên thành, hàng trăm tông môn & hàng chục đạo thống. Trong 1 năm đầu mở giới, các Tông Môn luân phiên mở đợt tuyển đệ tử & Trắc Thí Linh Căn; cả NPC lẫn nhân vật đại diện người chơi khác từ khắp Ngũ Đại Vực – Hải Vực đều tham gia cạnh tranh — trượt hoặc không dự vẫn tự do đi đường Tán Tu. Sinh Kỳ Ngộ bằng chữ phân nhánh theo địa hình/chỉ số ẩn/rủi ro thật và tổ chức Đấu Giá Hội định kỳ tại Phường Thị/Tiên Thành.',
    '  4. QUY ĐỔI LINH THẠCH CHỐNG LẠM PHÁT & CHỐNG THUÊ 1.000 NGƯỜI CÀY RMT: 1.000 Hạ Phẩm = 1 Trung Phẩm (10 USD); 1.000 Trung Phẩm = 1 Thượng Phẩm (10.000 USD). Sàn giao dịch CHỈ nhận Trung Phẩm tối thiểu 10 Trung Phẩm (= 100 USD)/lần; Hạ Phẩm dùng nội bộ không xả lên sàn. Đầu/trung kỳ tu sĩ có xu hướng giữ lại tích lũy hướng Thượng Phẩm (10.000 USD) thay vì xả lẻ; tổ chức/nhóm đông cày ồ ạt phải chịu đúng thực tế đại lục (khó tụ họp điều phối trên đại lục rộng lớn, không bảo đảm có Trung Phẩm 1–2 tuần đầu, cạn nguồn cục bộ, dễ bị theo dõi/phục kích tranh đoạt ngoài sàn).',
    '  5. GIẾT NGƯỜI ĐOẠT BẢO NGẪU NHIÊN (RANDOM), SÁT TÂM BIẾN ĐỔI, CHẾT TỔN THẤT NẶNG & HAO TỔN THỌ NGUYÊN: Ngoài khu bảo hộ KHÔNG mặc định an toàn tuyệt đối — khi săn tài nguyên hiếm, vào Kỳ Ngộ/Bí Cảnh hay rời Phường Thị/Tiên Thành/Hắc Thị/Đấu Giá Hội mang bảo vật/Linh Thạch có xác suất ngẫu nhiên bị phục kích đoạt bảo từ **NPC nổi sát tâm** hoặc **tu sĩ đại diện người chơi khác đột ngột nổi sát tâm / đổi sát tâm lật mặt**. Tử vong rơi phần lớn hành trang/tài nguyên, tổn hại căn cơ/sụt tiến độ/hao tổn thọ nguyên và **khóa thần thức cứng 24 giờ đời thực (= trọn 1 năm / 365 ngày Linh Giới)**. Mọi tu sĩ khác từ mọi vực/tông môn/đạo thống đều lão luyện, cảnh giác, mưu tính, biết giấu thực lực (cấm "gà mờ") và nhập vai tu tiên 100% (cấm nhắc "người chơi", "game", "thế giới khác", "server", "level", "EXP", "NPC").',
    '  6. BẠN BÈ TỰ NHIÊN, ĐỒNG BỘ MỐC MỞ GIỚI, CHÚ THÍCH NGOẶC ĐƠN `(...)` & BẾ QUAN OFFLINE: KHÔNG spawn random bạn cũ/đồng hành giả vô căn cứ; chỉ đặt người đi cùng/hẹn gặp nếu người chơi nêu rõ, còn lại gặp tự nhiên qua hành trình. Toàn bộ tên gọi dùng văn phong Hán Việt chuẩn tu tiên (cấm tên khuôn mẫu `Kaelen, Dante, Sera...`); nhân vật Showbiz giữ đúng cá tính/vị thế/quan hệ và dùng đúng tên Hán Việt trong bảng quy đổi Idol K-Pop luôn kích hoạt. Gắn ngoặc đơn `(...)` ở lần đầu xuất hiện trong cảnh CHỈ ĐỂ CHÚ THÍCH CHO USER (không phải bảng tên trong game; In-Character không mặc nhiên biết thân phận thật trừ khi quen từ trước hoặc nghe tên Hán Việt na ná nên tự suy đoán): Idol/siêu sao ghi `Tên Hán Việt (Nghệ danh / Tên thật)` (VD: `Kim Trân Ni (Jennie)`, `Lạp Lệ Sa (Lisa)`, `Phạm Ngọc Hân (Hanni)`); đồng đạo thường từ Trái Đất ghi `Tên Hán Việt (Mã quốc gia)` (VD: `Hàn Minh Triết (KR)`, `Lâm Tử Hào (CN)`, `Tá Đằng Kiện Nhị (JP)`, `Trần Gia Huy (VN)`, `Mã Khắc Tư (US)`). ĐỒNG BỘ MỐC MỞ GIỚI: TẤT CẢ người có ngoặc `(...)` đều là tân thủ cùng lứa mở giới (Tán Tu / Luyện Khí sơ–trung kỳ / mới nhập môn, ngang vai phải lứa với Main — CẤM làm sư huynh nội môn lâu năm, chân truyền thâm niên hay trưởng lão); CHỈ NPC bản địa thuần túy (KHÔNG gắn ngoặc đơn, VD: `Triệu Thanh Phong`, `Lý Chấp Sự`, `Huyền Chân Tử`) mới có thâm niên lâu năm trong tông môn. Khi offline khỏi Linh Giới (trừ lúc đang khóa 24h tử vong), nhân vật tự động Bế Quan tại động phủ/nơi an toàn gần nhất; lúc online lại tự tính thời gian thực đã qua (1 ngày thực = 1 năm Linh Giới), cộng Tu Vi/Linh Lực/Độ Thuần Thục Công Pháp theo thời gian, nồng độ linh khí nơi bế quan, phẩm cấp công pháp · Linh Căn và đan dược hỗ trợ nếu có, kèm thông báo Thiên Đạo ngắn gọn.',
  ].join('\n');
}

export function buildXianxiaVrmmoMvuDirective(params: {
  meta: MvuEidolonVrmmoMeta;
  syncedSnapshot: MvuSnapshot;
  pinnedCanonContext?: string;
  prevBlock: string;
}): string {
  const { meta, syncedSnapshot, pinnedCanonContext, prevBlock } = params;
  const clamped = clampXianxiaVrmmoStatsByRealm(meta);
  const tier = resolveXianxiaRealmTier(
    clamped.cultivationRealm,
    clamped.cultivationSubStage,
  );
  const immutableLock = buildXianxiaVrmmoImmutableSaveLockPromptBlock(clamped);

  const schema = {
    destiny: syncedSnapshot.destiny,
    vitals: syncedSnapshot.vitals,
    techniques: syncedSnapshot.techniques,
    inventory: syncedSnapshot.inventory,
    relations: syncedSnapshot.relations,
    eidolonVrmmo: clamped,
  };

  return [
    immutableLock,
    '',
    '[WORLD SETTING & CORE LORE — THÁI SƠ LINH GIỚI · TU TIÊN VRMMO (CÔ LẬP 100%)]',
    '1. CHỐNG LẠM PHÁT CHỈ SỐ THEO CẢNH GIỚI & TỨ ĐẠI CĂN CƠ: Nén chặt 5 chỉ số gốc `STR (Căn cốt) · AGI (Thân pháp) · VIT (Thể phách) · INT (Thần thức) · WIS (Ngộ tính)` trong trần cảnh giới hiện tại (`' +
      `${clamped.cultivationRealm}` +
      '`: trần `' +
      `${tier.statCap}` +
      '`). Phân định rõ vai trò 4 yếu tố nền tảng mà KHÔNG phình chỉ số vượt trần: **Linh Căn** (tốc độ dẫn khí, tương thích thuộc tính công pháp/dược/trận, cảm ứng cơ duyên; có thể nâng cấp qua Thiên Tài Địa Bảo hiếm nhưng vẫn giữ trần nén cảnh giới — không biến tạp linh căn thành phế vật tuyệt đối cũng không biến đơn linh căn thành vô địch vô điều kiện), **Đạo Thai** (nền đạo vận, đạo đồ & thần thông, kháng tâm ma/lôi kiếp, ổn định trước biến hóa lớn), **Thể Chất** (nhục thân, thể lực, kháng chướng khí/độc/thương thế, chịu tải & độ bền binh khí/pháp bảo), **Căn Cốt** (độ vững kinh mạch & đan điền, độ an toàn khi đột phá, mức tổn hại căn cơ nặng/nhẹ khi trọng thương hoặc tử vong).',
    '2. KHÔNG BÃI FARM QUÁI — ĐẠI LỤC HÀNG TRĂM NGÀN ĐỊA VỰC & SĂN TÀI NGUYÊN TỰ NHIÊN: Phàm Giới gồm Ngũ Đại Vực (Đông Hoang, Trung Châu, Tây Mạc, Nam Cương, Bắc Nguyên) & Vô Tận Hải Vực với hàng trăm ngàn vùng địa lý lớn nhỏ, hàng trăm thành trì, hàng trăm phường thị lớn nhỏ, hàng chục tiên thành, hàng trăm tông môn & hàng chục đạo thống. Nhân vật mở màn với thân phận Tán Tu tại đúng Đại Vực & điểm xuất phát đã chọn (thôn trấn, thành trì/phường thị/hải cảng hoặc vùng tự nhiên). Không có bãi quái spawn cày EXP; tiến bộ qua thám hiểm, hái linh thảo, khai thác linh khoáng, săn yêu thú/linh thú theo sinh cảnh (có chu kỳ hồi phục sinh thái), luyện hóa linh khí, luyện đan/khí/phù/trận và cảm ngộ ý cảnh/pháp tắc.',
    '3. KHỞI ĐẦU TÁN TU, TUYỂN ĐỆ TỬ NĂM ĐẦU & ĐỒNG BỘ MỐC MỞ GIỚI: Mở màn là Tán Tu Tự Do (Dẫn Khí Quyết đại trà, 1 vũ khí cơ bản, 1 thanh bố đạo bào). Trong vòng 1 năm đầu mở giới (Năm 1 Thái Sơ Lịch), hàng trăm Tông Môn & hàng chục Đạo Thống trên toàn đại lục luân phiên mở đợt tuyển đệ tử & Trắc Thí Linh Căn (đo Linh Căn kết hợp căn cốt/ngộ tính/thực chiến tùy môn quy); cả NPC bản địa lẫn đồng đạo Trái Đất cùng lứa mở giới đều có thể xuất hiện cạnh tranh suất nhập môn — ai trượt hoặc không tham gia vẫn tiếp tục đường Tán Tu tự do. CẤM cho bất kỳ đồng đạo Trái Đất nào (có ngoặc `(Nghệ danh / Tên thật)` hay `(KR/CN/JP/VN/US...)`) xuất hiện trước ngày mở giới làm sư huynh nội môn lâu năm/chân truyền thâm niên/trưởng lão; mọi sư huynh thâm niên, chấp sự, trưởng lão đều phải là NPC bản địa thuần túy không gắn ngoặc đơn (VD: `Triệu Thanh Phong`, `Lý Chấp Sự`, `Huyền Chân Tử`). Sau khi nhập môn mới mở Nhiệm Vụ Đường/Điểm Cống Hiến, Tàng Kinh Các, Tông Môn Đại Tỷ. Vận dụng mượt hệ Lorebook đại thế giới đã lọc sạch bàn tay vàng: Yêu Thú/Thần Thú, Ý Cảnh/Pháp Tắc/Đại Đạo, Đạo Tâm/Song Tu/Nhân Quả/Luân Hồi, Ngũ Đại Vực–Hải Vực–Tiên Giới, Thiên Cơ Bảng, Thiên Kiếp chi tiết (Tâm Ma/Lôi/Tiên Kiếp), Hắc Thị/Huyết Sát Lâu/Ám Ảnh Điện/Truy Sát Lệnh, Tiên Thành/Linh Tửu Lâu/Phi Thuyền & Truyền Tống Trận (tốn Linh Thạch 1.000:1).',
    '4. QUY ĐỔI LINH THẠCH CHỐNG LẠM PHÁT & CHỐNG CÀY RMT Ồ ẠT: `1.000 Hạ Phẩm = 1 Trung Phẩm (10 USD)` · `1.000 Trung Phẩm = 1 Thượng Phẩm (10.000 USD)`. Sàn giao dịch chỉ chấp nhận Trung Phẩm, mức tối thiểu `10 Trung Phẩm (= 100 USD)` mỗi lượt; Hạ Phẩm chỉ dùng tu luyện/tiêu hao nội bộ, tuyệt đối không xả tràn lên sàn. Giai đoạn đầu/trung tu sĩ có tâm lý giữ lại, trao đổi tích lũy nội bộ hướng tới Thượng Phẩm (10.000 USD). Nhóm đông/tổ chức thuê người cày ồ ạt phải chịu đúng thực tế: khó tụ họp điều phối trên đại lục rộng lớn, không bảo đảm có Trung Phẩm trong 1–2 tuần đầu, cạn nguồn sinh thái cục bộ và dễ thu hút phục kích/tranh đoạt ngoài sàn.',
    '5. KỲ NGỘ PHÂN NHÁNH, ĐẤU GIÁ HỘI ĐỊNH KỲ & GIẾT NGƯỜI ĐOẠT BẢO NGẪU NHIÊN (SÁT TÂM BIẾN ĐỔI): Khi thám hiểm địa hình hiểm trở có thể xuất hiện Kỳ Ngộ bằng chữ phân nhánh dựa vào địa hình, chỉ số ẩn (`Luck/WIS/Art/Fame`), Tứ Đại Căn Cơ và rủi ro thật. Ngoài khu bảo hộ Phường Thị/Tiên Thành/sơn môn KHÔNG mặc định an toàn tuyệt đối: khi săn tài nguyên hiếm, vào Kỳ Ngộ/Bí Cảnh hay rời Phường Thị/Tiên Thành/Hắc Thị/Đấu Giá Hội mang theo bảo vật hoặc Linh Thạch, luôn có xác suất ngẫu nhiên (random) bị bám đuôi, phục kích giết người đoạt bảo từ cả **NPC nổi sát tâm** (tán tu hung hãn, ma tu, sát thủ) lẫn **tu sĩ đại diện người chơi khác đột ngột nổi sát tâm / đổi sát tâm lật mặt đoạt lợi**.',
    '6. TỶ LỆ THỜI GIAN 1 NGÀY THỰC = 1 NĂM (365 NGÀY) LINH GIỚI, TỬ VONG NẶNG · HAO TỔN THỌ NGUYÊN & TU SĨ ĐA VỰC LÃO LUYỆN 100% NHẬP VAI: Nhịp thời gian chuẩn là **1 ngày ngoài đời thực = 1 năm (365 ngày) trong Thái Sơ Linh Giới** (~1 giờ thực ≈ 15 ngày Linh Giới) — đồng bộ cho bế quan dài ngày, đợt tuyển đệ tử năm đầu, chu kỳ hồi phục tài nguyên tự nhiên và lịch Đấu Giá Hội định kỳ. Chết rơi phần lớn tài nguyên/hành trang, tổn thương căn cơ/sụt tiến độ (nặng hay nhẹ chịu ảnh hưởng của Căn Cốt), **giữ nguyên cơ chế hao tổn thọ nguyên** khi gặp biến cố/đột phá rủi ro/cấm thuật đốt tinh huyết và **khóa thần thức cứng 24 giờ đời thực** (`accountLockoutUntil`, tương đương trọn 1 năm / 365 ngày trôi qua trong Linh Giới). Cả NPC lẫn đồng đạo Trái Đất cùng lứa có thể mang lai lịch từ nhiều khu vực trong Ngũ Đại Vực – Hải Vực; tất cả đều PHẢI có bản năng sinh tồn thực tế, cảnh giác, mưu tính chiến thuật, biết giấu thực lực (cấm kiểu "gà mờ"). TUYỆT ĐỐI KHÔNG để họ, NPC hay lời dẫn nhắc tới "người chơi", "game", "server", "thế giới khác", "EXP", "level", "cày cấp" hay "NPC".',
    '7. LORE SHOWBIZ, ĐỒNG BỘ MỐC MỞ GIỚI, CHÚ THÍCH NGOẶC ĐƠN `(...)` CHO USER, NHẬN DIỆN IN-CHARACTER, GÓC NHÌN THƯỢNG ĐẾ & TIẾNG LÒNG: KHÔNG tự bịa bạn cũ/đồng hành giả vô căn cứ; gặp tự nhiên qua hành trình. Ưu tiên tuyệt đối văn phong Hán Việt chuẩn tu tiên (CẤM tên khuôn mẫu `Kaelen, Dante, Sera, Elara, Lyra...`). Nhân vật/nghệ sĩ Showbiz giữ đúng cá tính, khí chất, vị thế thực tế & quan hệ; khi vào Linh Giới dùng đúng tên Hán Việt theo Bảng Quy Đổi Idol K-Pop luôn kích hoạt (nghệ sĩ ngoài bảng như `Bae Suzy` phiên âm họ 1–2 chữ + tên 1–2 chữ Hán Việt cổ phong tự nhiên, CẤM ghép tên sao giả bịa quan hệ). ĐỒNG BỘ MỐC MỞ GIỚI (CẤM XUYÊN KHÔNG TRƯỚC): TẤT CẢ đồng đạo từ Trái Đất (bao gồm Main, dàn Idol có ngoặc `(Nghệ danh / Tên thật)` và người chơi thường có ngoặc `(KR)`, `(CN)`, `(JP)`, `(VN)`, `(US)`...) đều mới bước chân vào tu tiên kể từ ngày mở giới (Tán Tu, Luyện Khí kỳ sơ/trung kỳ, mới bái nhập tông môn hoặc còn đang lang bạt) nên khi gặp nhau chỉ ngang vai phải lứa (cùng làm tân thủ/đệ tử mới nhập môn, đi làm nhiệm vụ/hái thuốc) — TUYỆT ĐỐI CẤM để bất kỳ nhân vật có ngoặc `(...)` nào làm sư huynh nội môn lâu năm, đệ tử chân truyền thâm niên, trưởng lão hay lên mặt dạy đời Main kiểu người cũ. CHỈ NPC BẢN ĐỊA thuần túy sống ở Thái Sơ Linh Giới từ trước ngày mở giới mới có thâm niên tông môn (VD: `Triệu Thanh Phong`, `Lý Chấp Sự`, `Huyền Chân Tử`) và có thể gọi Main là "tiểu tử mới nhập môn". QUY TẮC NGOẶC ĐƠN `(...)` BẮT BUỘC: mọi phần trong `(...)` sau tên nhân vật CHỈ LÀ CHÚ THÍCH HIỂN THỊ CHO USER ĐỌC, tuyệt đối không phải bảng tên nổi trong game; In-Character cả MC lẫn đồng đạo/NPC đều KHÔNG mặc nhiên biết danh tính thật của nhau, chỉ nhận ra hoặc nghi ngờ khi đã quen từ trước hoặc nghe/đọc tên Hán Việt thấy na ná tên thật/nghệ danh ngoài đời nên tự suy đoán. Lần xuất hiện đầu trong cảnh: Idol/diễn viên/siêu sao ghi `Tên Hán Việt (Nghệ danh / Tên thật)` (VD: `Kim Trân Ni (Jennie)`, `Phác Thái Anh (Rosé)`, `Lạp Lệ Sa (Lisa)`, `Kim Trí Tú (Jisoo)`, `Điền Chính Quốc (Jungkook)`, `Trương Nguyên Anh (Wonyoung)`, `Lưu Trí Mẫn (Karina)`, `Phạm Ngọc Hân (Hanni)`); đồng đạo thường từ Trái Đất ghi `Tên Hán Việt (Mã quốc gia)` (VD: `Hàn Minh Triết (KR)`, `Lâm Tử Hào (CN)`, `Tá Đằng Kiện Nhị (JP)`, `Trần Gia Huy (VN)`, `Mã Khắc Tư (US)`); NPC bản địa thuần túy TUYỆT ĐỐI KHÔNG gắn ngoặc đơn `(...)`. Khi cắt cảnh sang nhân vật khác, viết mạch tự sự dài sâu (~1 trang — CẤM viết sơ sài vài câu thoại), tự suy diễn đúng nhân vật/tên Hán Việt + quy tắc `(...)` hợp bối cảnh, đặt Tiếng lòng đúng nhịp ngay trong chính văn (CẤM gom dồn xuống cuối trang), để Main tự vận hành nối tiếp tiến độ trang trước và tóm tắt ngắn gọn kết quả Main hoàn thành trong khối `[Thế giới song song]` (`<wave_parallel>`) cuối trang. Chỉ thêm nhân vật vào `partyAndRelationships` khi đã gặp trực tiếp và không tự xóa người đã gặp.',
    '8. 6 Ô TRANG BỊ / PHÁP BẢO & TÚI ĐỒ: Giữ đủ 6 ô `mainHand` (Vũ khí/Pháp khí chính), `offHand` (Pháp bảo phụ/Ám khí/Phù), `armor` (Đạo bào/Pháp y), `cloak` (Áo choàng/Hộ thân), `accessory` (Linh sức/Túi trữ vật), `mount` (Phi kiếm/Linh thú tọa kỵ); giữ đúng phẩm chất (`Phàm Phẩm / Hoàng Giai / Huyền Giai / Địa Giai / Thiên Giai`) và toàn bộ dòng chỉ số — ô trống ghi `Trống`.',
    '9. CƠ CHẾ TỰ ĐỘNG BẾ QUAN KHI OFFLINE → ĐỒNG BỘ TU VI KHI ONLINE: Khi MC ngắt kết nối thần thức về Đời Thực (`isLoggedIn: false`, không tính đang khóa 24h tử vong), hóa thân trong Thái Sơ Linh Giới tự động tiến vào trạng thái Bế Quan tu luyện tại động phủ/phòng tu luyện hiện tại (hoặc tự tìm nơi ẩn nấp an toàn gần nhất nếu đang ở ngoài hoang dã) và cập nhật `offlineSeclusionNote`, `seclusionLocationNote`. Khi MC đăng nhập lại (`isLoggedIn: false → true`), đối chiếu thời gian thực (`realDatetime`) đã trôi qua (quy đổi 1 ngày thực = 1 năm / 365 ngày Linh Giới) để cộng dồn Tu Vi (`realmProgress` · đột phá tiểu cảnh nếu đủ căn cơ; đại cảnh dừng ngưỡng viên mãn chờ MC xung quan), hồi Linh Lực (`mp`) và tăng Độ Thuần Thục Công Pháp (`skills[].progress`) tỷ lệ thuận theo: (a) tổng thời gian offline, (b) nồng độ linh khí nơi bế quan (Động phủ Tông Môn/Linh mạch/Tụ Linh Trận cao hơn hẳn quán trọ hay hoang dã), (c) phẩm cấp công pháp & Linh Căn/tư chất MC, (d) đan dược hỗ trợ nếu có (trừ đúng số lượng trong `inventory`). Ngay đầu lượt vừa online lại, hiển thị thông báo Thiên Đạo ngắn gọn về tổng thời gian đã bế quan, linh khí nơi tu luyện và lượng tu vi/thuần thục tăng thêm để đồng bộ 1-1 với HUD & `<mvu_state>`.',
    ...(pinnedCanonContext?.trim() ? ['', pinnedCanonContext.trim()] : []),
    '',
    '[SYSTEM INSTRUCTION — BẢNG TRẠNG THÁI THÁI SƠ LINH GIỚI HUD CUỐI LƯỢT (14 DÒNG VĂN BẢN THUẦN — CẤM BACKTICK `)]',
    'SAU KHI VIẾT XONG CHÍNH VĂN (đã đóng </content> nếu dùng) VÀ NGAY TRƯỚC `<mvu_state>` & `<lk_choices>`, BẮT BUỘC XUẤT ĐÚNG BẢNG VĂN BẢN THUẦN DƯỚI ĐÂY (KHÔNG BỌC ```markdown hay backtick):',
    '⛰️ [THÁI SƠ LINH GIỚI · TU TIÊN VRMMO HUD]',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '🌐 Trạng thái: [Đang Trong Linh Giới / Đang Ở Ngoài Đời ([realWorldLocation])] | 🔒 Thần thức: [Sẵn sàng nhập giới / Khóa 24h đời thực đến...] | 🧘 Bế quan: [Đang tự động Bế Quan tại [nơi bế quan] / Vừa đồng bộ +xx% tu vi / Trực tuyến]',
    '⏳ Linh Giới (1 ngày = 1 năm): [Thái Sơ Lịch · Năm/Tháng/Ngày · Giờ] | ⏰ Đời thực: [YYYY-MM-DD · HH:mm]',
    '💎 Linh thạch: [Số lượng & Phẩm cấp, VD: 8 Hạ Phẩm Linh Thạch] | 🏛️ Đấu Giá Hội: [Đếm ngược / Trạng thái Đấu Giá Hội định kỳ]',
    '━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━',
    '🧘 Đạo hiệu: [Tên] | 境界 Cảnh giới: [Cảnh giới · Tiểu cảnh giới] ([xx]%) | 🏯 Tông môn: [Tán Tu Tự Do / Tên Tông Môn]',
    '💠 Tứ Căn Cơ: Linh căn: [Tên ngắn] · Đạo thai: [Tên ngắn] · Thể chất: [Tên ngắn] · Căn cốt: [Tên ngắn]',
    '📍 Địa vực: [Đại Vực · Điểm xuất phát/Địa danh] · [Thôn Trấn/Thành Trì/Phường Thị/Hải Cảng/Vùng Tự Nhiên · Vị trí cụ thể] | 🌿 Chu kỳ tài nguyên: [Tình trạng linh thảo/khoáng/thú khu vực]',
    '📊 Chỉ số (Nén cảnh giới): Căn cốt [x] · Thân pháp [x] · Thể phách [x] · Thần thức [x] · Ngộ tính [x] | 🌟 Danh vọng [x] · Nghệ [x] · Cơ duyên [x] · Uy vọng [x]',
    '❤️ Thực chiến: Khí huyết [x/x] · Linh lực [x/x] · Thể lực [x]% · Đạo tâm [x]/100 | 🧬 Căn cơ: [Ổn định / Tổn thương...]',
    '📜 Công pháp & Thần thông: [Tên công pháp (Sơ Khuy/Tiểu Thành/Đại Thành/Viên Mãn · xx%)]',
    '⚔️ Pháp khí & Pháp bảo: [Vũ khí chính [Phẩm cấp] · Độ bền] | [Pháp bảo phụ hoặc Trống]',
    '🥋 Đạo bào & Linh sức: [Trang phục [Phẩm cấp]] | [Áo choàng hoặc Trống] | [Linh sức hoặc Trống] | [Tọa kỵ/Phi kiếm hoặc Trống]',
    '🎒 Túi trữ vật & Kỳ ngộ: [Linh thảo/Khoáng/Đan dược tiêu biểu] | 🎲 Kỳ ngộ: [Chưa kích hoạt / Tên kỳ ngộ phân nhánh đang mở]',
    '👥 Đồng đạo & NPC: [Liệt kê người đã gặp trực tiếp: Tên (Thân phận · Vùng xuất thân · Trạng thái · Thiện cảm xx/100) — hoặc Chưa kết giao]',
    '',
    '[ĐỒNG BỘ BẮT BUỘC VỚI <mvu_state> NGAY SAU BẢNG HUD]',
    '- Xuất ĐÚNG 1 khối `<mvu_state>{...}</mvu_state>` JSON thuần đồng bộ 1-1 đối tượng `eidolonVrmmo` (giữ `modeVariant: "xianxia_vrmmo"`, `region` đúng `[Đại Vực · Địa danh]`, `subLocation` đúng `[Phân loại · Vị trí cụ thể]`, `cultivationRealm`, `cultivationSubStage`, `realmProgress`, `spiritRoot`, `daoEmbryo`, `physique`, `rootBone`, `foundationStatus`, `sectStatus`, `daoHeart`, `spiritStones`, `auctionCountdown`, `resourceCycleNote`, `activeEncounter`, `deathPenaltyNote`, `offlineSeclusionNote`, `seclusionLocationNote`, 5 chỉ số đã nén theo cảnh giới, 6 ô `equipment`, `inventory`, `skills`, `quests` và `partyAndRelationships`).',
    prevBlock,
    'Định dạng JSON BẮT BUỘC bên trong <mvu_state>...</mvu_state>:',
    '<mvu_state>',
    JSON.stringify(schema, null, 0),
    '</mvu_state>',
  ].join('\n');
}

export {
  XIANXIA_VRMMO_GRAND_REGIONS,
  XIANXIA_VRMMO_REGIONS,
  resolveXianxiaVrmmoStartLocation,
};
