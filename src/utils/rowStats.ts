import { roundToFixed } from "./substats";

export const getPercentageStat = (stat: any, toFixed: number) => {
  const result = Math.round((stat?.value || 0) * 1000) / 10;
  return result.toFixed(toFixed);
};

export const getStatsFromRow = (row: any) => {
  const stats = row.stats;
  if (!stats) return null;

  const hp = roundToFixed(stats.maxHp.value, 0);
  const atk = roundToFixed(stats.atk.value, 0);
  const def = roundToFixed(stats.def.value, 0);

  const cr = getPercentageStat(stats.critRate, 1);
  const cd = getPercentageStat(stats.critDamage, 1);
  const er = getPercentageStat(stats.energyRecharge, 1);
  const em = roundToFixed(stats.elementalMastery?.value, 0);

  const healBonus = getPercentageStat(stats.healingBonus, 1);

  const pyroDMG = getPercentageStat(stats.pyroDamageBonus, 1);
  const hydroDMG = getPercentageStat(stats.hydroDamageBonus, 1);
  const cryoDMG = getPercentageStat(stats.cryoDamageBonus, 1);
  const dendroDMG = getPercentageStat(stats.dendroDamageBonus, 1);
  const electroDMG = getPercentageStat(stats.electroDamageBonus, 1);
  const anemoDMG = getPercentageStat(stats.anemoDamageBonus, 1);
  const geoDMG = getPercentageStat(stats.geoDamageBonus, 1);
  const physicalDMG = getPercentageStat(stats.physicalDamageBonus, 1);

  return {
    hp,
    atk,
    def,
    cr,
    cd,
    er,
    em,
    healBonus,
    pyroDMG,
    hydroDMG,
    cryoDMG,
    dendroDMG,
    electroDMG,
    anemoDMG,
    geoDMG,
    physicalDMG,
  };
};
