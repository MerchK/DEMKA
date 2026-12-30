// Названия оружия как в игре. Ключ — то, что записано в демке (без префикса weapon_).
const NAMES = {
  glock: 'Glock-18', hkp2000: 'P2000', usp_silencer: 'USP-S', p250: 'P250', fiveseven: 'Five-SeveN', tec9: 'Tec-9', cz75a: 'CZ75-Auto', deagle: 'Desert Eagle', revolver: 'R8 Revolver', elite: 'Dual Berettas',
  mac10: 'MAC-10', mp9: 'MP9', mp7: 'MP7', mp5sd: 'MP5-SD', ump45: 'UMP-45', p90: 'P90', bizon: 'PP-Bizon',
  galilar: 'Galil AR', famas: 'FAMAS', ak47: 'AK-47', m4a1: 'M4A4', m4a1_silencer: 'M4A1-S', sg556: 'SG 553', aug: 'AUG',
  ssg08: 'SSG 08', awp: 'AWP', g3sg1: 'G3SG1', scar20: 'SCAR-20',
  nova: 'Nova', xm1014: 'XM1014', mag7: 'MAG-7', sawedoff: 'Sawed-Off', m249: 'M249', negev: 'Negev',
  hegrenade: 'Осколочная граната', flashbang: 'Световая граната', smokegrenade: 'Дымовая граната', molotov: 'Коктейль Молотова', incgrenade: 'Зажигательная граната', inferno: 'Огонь', decoy: 'Ложная граната',
  taser: 'Zeus x27', planted_c4: 'Взрыв C4', c4: 'C4', world: 'Падение', knife: 'Нож', knife_t: 'Нож', bayonet: 'Штык-нож',
};
const key = w => String(w || '').replace(/^weapon_/, '').toLowerCase();
const isKnife = w => /^(knife|bayonet)/.test(key(w));
const name = w => { const k = key(w); return NAMES[k] || (isKnife(k) ? 'Нож' : k || 'Неизвестно'); };
const GUNS = new Set(Object.keys(NAMES).slice(0, Object.keys(NAMES).indexOf('negev') + 1));
module.exports = { name, key, isKnife, GUNS };
