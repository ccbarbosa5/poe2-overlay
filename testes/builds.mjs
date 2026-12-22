// Builds minimas de varias classes, para testar o motor sem depender de personagens de ninguem.
const B = (classe, id, hab, gema, efeito, arma) => ({ classe, hab, xml: `<?xml version="1.0" encoding="UTF-8"?>
<PathOfBuilding2>
<Build level="40" className="${classe}" ascendClassName="None" mainSocketGroup="1" targetVersion="0_1" viewMode="IMPORT" characterLevelAutoMode="false"/>
<Skills activeSkillSet="1"><SkillSet id="1"><Skill enabled="true" mainActiveSkill="1" set1="true" set2="true"><Gem enabled="true" enableGlobal1="true" enableGlobal2="true" count="1" level="10" quality="0" nameSpec="${hab}" gemId="${gema}" skillId="${efeito}"/></Skill></SkillSet></Skills>
<Tree activeSpec="1"><Spec classId="${id}" ascendClassId="0" treeVersion="1_0" nodes=""/></Tree>
<Items activeItemSet="1"><Item id="1">Rarity: RARE
Teste
${arma}
Item Level: 40
Implicits: 0
</Item><ItemSet id="1"><Slot name="Weapon 1" itemId="1"/></ItemSet></Items>
</PathOfBuilding2>` });
const G = 'Metadata/Items/Gems/SkillGem', G1 = 'Metadata/Items/Gem/SkillGem';
export const BUILDS = [
  B('Ranger', 2, 'Lightning Arrow', G + 'LightningArrow', 'LightningArrowPlayer', 'Crude Bow'),
  B('Warrior', 6, 'Boneshatter', G + 'Boneshatter', 'BoneshatterPlayer', 'Wooden Club'),
  B('Sorceress', 7, 'Fireball', G1 + 'Fireball', 'FireballPlayer', 'Ashen Staff'),
  B('Monk', 10, 'Tempest Flurry', G + 'TempestFlurry', 'TempestFlurryPlayer', 'Wrapped Quarterstaff'),
  B('Huntress', 8, 'Lightning Spear', G + 'LightningSpear', 'LightningSpearPlayer', 'Hardwood Spear'),
  B('Witch', 1, 'Essence Drain', G + 'EssenceDrain', 'EssenceDrainPlayer', 'Withered Wand'),
];
export const ANEL = 'Item Class: Rings\nRarity: Rare\nTeste Bom\nRuby Ring\n--------\nItem Level: 40\n--------\n+25% to Fire Resistance (implicit)\n--------\n+80 to maximum Life\nAdds 10 to 20 Physical Damage to Attacks\n30% increased Lightning Damage\n+30% to Cold Resistance';
export const ANEL_PT = 'Classe do Item: Anéis\nRaridade: Raro\nTeste Bom\nAnel de Rubi\n--------\nNível do Item: 40\n--------\n+25% à Resistência a Dano de Fogo (implicit)\n--------\n+80 de Vida máxima\n+30% à Resistência a Dano de Frio';
