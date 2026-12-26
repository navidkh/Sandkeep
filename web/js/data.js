// Names are [English, Persian]. Costs: w wood, s stone, i iron, p pitch, g gold.
export const GOODS = {
  wood: { n: ['Wood', 'چوب'], buy: 4, at: 'stock' }, stone: { n: ['Stone', 'سنگ'], buy: 7, at: 'stock' }, iron: { n: ['Iron', 'آهن'], buy: 22, at: 'stock' }, pitch: { n: ['Pitch', 'قیر'], buy: 12, at: 'stock' },
  wheat: { n: ['Wheat', 'گندم'], buy: 8, at: 'stock' }, flour: { n: ['Flour', 'آرد'], buy: 12, at: 'stock' }, rose: { n: ['Roses', 'گل سرخ'], buy: 9, at: 'stock' }, sherbet: { n: ['Sherbet', 'شربت'], buy: 16, at: 'stock' },
  dates: { n: ['Dates', 'خرما'], buy: 6, at: 'food', food: 1 }, cheese: { n: ['Cheese', 'پنیر'], buy: 6, at: 'food', food: 1 }, bread: { n: ['Bread', 'نان'], buy: 6, at: 'food', food: 1 },
  bow: { n: ['Bow', 'کمان'], buy: 20, at: 'arms' }, xbow: { n: ['Crossbow', 'کمان زنبورکی'], buy: 36, at: 'arms' }, spear: { n: ['Spear', 'نیزه'], buy: 14, at: 'arms' }, sword: { n: ['Sword', 'شمشیر'], buy: 44, at: 'arms' }, armor: { n: ['Armour', 'زره'], buy: 40, at: 'arms' }, horse: { n: ['Horse', 'اسب'], buy: 50, at: 'arms' },
};
export const FOODS = ['dates', 'cheese', 'bread'];
export const sellPrice = (g) => Math.floor(GOODS[g].buy / 2);
// lev: 1 walkable top, 2 joins ground and top. on: terrain it needs. job: what the worker does.
const B = (n, cat, z, cost, hp, o = {}) => ({ n, cat, z, cost, hp, ...o });
export const BLD = {
  keep: B(['Keep', 'ارگ'], '', 5, {}, 4000, { stone: 1, d: ['Your home. Lose your lord and the game is over.', 'خانه‌ی شما. اگر فرمانروا کشته شود بازی تمام است.'] }),
  stock: B(['Stockpile', 'انبار'], 'eco', 3, { w: 5 }, 500, { d: ['Holds raw goods. A closer one saves walking.', 'جای مواد خام. هرچه نزدیک‌تر، رفت‌وآمد کمتر.'] }),
  food: B(['Granary', 'انبار غله'], 'food', 3, { w: 10 }, 500, { d: ['Feeds your people. Different foods lift morale.', 'غذای مردم. تنوع غذا روحیه را بالا می‌برد.'] }),
  arms: B(['Armoury', 'اسلحه‌خانه'], 'war', 3, { w: 10 }, 600, { d: ['Holds weapons for the barracks.', 'سلاح‌های پادگان اینجا می‌ماند.'] }),
  house: B(['House', 'خانه'], 'town', 2, { w: 8 }, 250, { d: ['Room for 8 more people.', 'جا برای ۸ نفر دیگر.'] }),
  woodcutter: B(['Woodcutter', 'هیزم‌شکن'], 'eco', 2, { w: 3 }, 200, { job: { tree: 1, out: 'wood', n: 8, t: 60 }, d: ['Fells the nearest trees.', 'نزدیک‌ترین درخت‌ها را می‌برد.'] }),
  quarry: B(['Quarry', 'معدن سنگ'], 'eco', 3, { w: 15 }, 400, { on: 3, crew: 2, job: { out: 'stone', n: 6, t: 110 }, d: ['Place it on grey rock.', 'روی سنگ خاکستری بسازید.'] }),
  ironmine: B(['Iron mine', 'معدن آهن'], 'eco', 3, { w: 18 }, 400, { on: 4, crew: 2, job: { out: 'iron', n: 2, t: 120 }, d: ['Place it on red ore.', 'روی سنگ سرخ بسازید.'] }),
  pitchrig: B(['Pitch rig', 'چاه قیر'], 'eco', 3, { w: 18 }, 300, { on: 5, job: { out: 'pitch', n: 3, t: 120 }, d: ['Place it on black seeps.', 'روی چشمه‌ی سیاه بسازید.'] }),
  market: B(['Market', 'بازار'], 'eco', 3, { w: 15 }, 350, { d: ['Buy, sell and set automatic trades.', 'خرید، فروش و تجارت خودکار.'] }),
  dates: B(['Date grove', 'نخلستان'], 'food', 3, { w: 10 }, 150, { on: 1, flat: 1, job: { out: 'dates', n: 7, t: 150 }, d: ['Quick, simple food. Needs grass.', 'غذای ساده و سریع. زمین سبز می‌خواهد.'] }),
  goats: B(['Goat farm', 'بزداری'], 'food', 3, { w: 14 }, 150, { on: 1, job: { out: 'cheese', n: 8, t: 165 }, d: ['Makes cheese. Needs grass.', 'پنیر می‌دهد. زمین سبز می‌خواهد.'] }),
  wheat: B(['Wheat farm', 'گندم‌زار'], 'food', 3, { w: 12 }, 150, { on: 1, flat: 1, job: { out: 'wheat', n: 4, t: 130 }, d: ['Wheat for the mill. Needs grass.', 'گندم برای آسیاب. زمین سبز می‌خواهد.'] }),
  mill: B(['Windmill', 'آسیاب بادی'], 'food', 2, { w: 20 }, 300, { crew: 2, job: { in: 'wheat', ni: 3, out: 'flour', n: 3, t: 35 }, d: ['Turns wheat into flour.', 'گندم را آرد می‌کند.'] }),
  bakery: B(['Bakery', 'نانوایی'], 'food', 2, { w: 12, g: 30 }, 250, { job: { in: 'flour', ni: 1, out: 'bread', n: 9, t: 90 }, d: ['One flour becomes nine loaves.', 'هر آرد نُه نان می‌شود.'] }),
  roses: B(['Rose garden', 'گلستان'], 'town', 3, { w: 12 }, 150, { on: 1, flat: 1, job: { out: 'rose', n: 3, t: 130 }, d: ['Roses for sherbet. Needs grass.', 'گل برای شربت. زمین سبز می‌خواهد.'] }),
  presser: B(['Sherbet maker', 'شربت‌سازی'], 'town', 2, { w: 14 }, 250, { job: { in: 'rose', ni: 1, out: 'sherbet', n: 1, t: 70 }, d: ['Turns roses into sherbet.', 'گل را شربت می‌کند.'] }),
  tavern: B(['Sherbet house', 'شربت‌خانه'], 'town', 2, { w: 16, g: 50 }, 250, { job: { in: 'sherbet', ni: 1, serve: 420, t: 30 }, d: ['Serves 24 people. Big morale boost.', 'برای ۲۴ نفر. روحیه را خیلی بالا می‌برد.'] }),
  garden: B(['Garden', 'باغچه'], 'town', 2, { g: 40 }, 80, { flat: 1, mood: 1, d: ['Lifts morale, slows work a little.', 'روحیه را بالا می‌برد، کار کمی کند می‌شود.'] }),
  naqqal: B(['Storyteller', 'نقّال'], 'town', 2, { w: 6, g: 90 }, 120, { mood: 2, d: ['Tales in the square. Lifts morale.', 'قصه در میدان. روحیه را بالا می‌برد.'] }),
  stocks: B(['Stocks', 'پالهنگ'], 'town', 1, { w: 8, g: 20 }, 80, { mood: -1, d: ['Faster work, lower morale.', 'کار سریع‌تر، روحیه پایین‌تر.'] }),
  well: B(['Well', 'چاه آب'], 'town', 1, { s: 4 }, 200, { stone: 1, d: ['Puts out fires nearby.', 'آتش اطراف را خاموش می‌کند.'] }),
  fletcher: B(['Fletcher', 'کمان‌سازی'], 'war', 2, { w: 16, g: 60 }, 250, { modes: ['bow', 'xbow'], job: { in: 'wood', ni: 2, out: 'bow', n: 1, t: 170 }, d: ['Makes bows or crossbows.', 'کمان یا کمان زنبورکی می‌سازد.'] }),
  spearer: B(['Spear maker', 'نیزه‌سازی'], 'war', 2, { w: 14, g: 40 }, 250, { job: { in: 'wood', ni: 1, out: 'spear', n: 1, t: 130 }, d: ['Makes spears from wood.', 'از چوب نیزه می‌سازد.'] }),
  smith: B(['Swordsmith', 'شمشیرسازی'], 'war', 2, { w: 18, g: 100 }, 300, { job: { in: 'iron', ni: 1, out: 'sword', n: 1, t: 210 }, d: ['Makes swords from iron.', 'از آهن شمشیر می‌سازد.'] }),
  armourer: B(['Armourer', 'زره‌سازی'], 'war', 2, { w: 18, g: 100 }, 300, { job: { in: 'iron', ni: 1, out: 'armor', n: 1, t: 200 }, d: ['Makes armour from iron.', 'از آهن زره می‌سازد.'] }),
  stable: B(['Stable', 'اصطبل'], 'war', 3, { w: 24, g: 150 }, 350, { job: { out: 'horse', n: 1, t: 330 }, d: ['Breeds horses for knights.', 'اسب شوالیه‌ها را پرورش می‌دهد.'] }),
  barracks: B(['Barracks', 'پادگان'], 'war', 3, { w: 10, s: 15 }, 700, { stone: 1, troops: ['spearman', 'archer', 'xbowman', 'pikeman', 'swordsman', 'knight'], d: ['Trains soldiers who need weapons.', 'سربازانی که سلاح لازم دارند.'] }),
  camp: B(['Mercenary camp', 'اردوی مزدوران'], 'war', 3, { w: 10, g: 80 }, 400, { troops: ['slinger', 'raider', 'rider', 'firepot'], d: ['Hires fighters for gold alone.', 'جنگجو فقط با طلا.'] }),
  guild: B(['Siege workshop', 'کارگاه محاصره'], 'war', 3, { w: 20, g: 100 }, 400, { troops: ['ladder', 'ram', 'catapult'], d: ['Ladders, rams and catapults.', 'نردبان، دژکوب و منجنیق.'] }),
  palisade: B(['Palisade', 'پرچین'], 'wall', 1, { w: 1 }, 160, { line: 1, d: ['Cheap wooden fence. Drag to build.', 'حصار چوبی ارزان. بکشید تا ساخته شود.'] }),
  wall: B(['Wall', 'دیوار'], 'wall', 1, { s: 1 }, 520, { stone: 1, line: 1, lev: 1, d: ['Soldiers can stand on it. Drag to build.', 'سرباز رویش می‌ایستد. بکشید تا ساخته شود.'] }),
  stairs: B(['Stairs', 'پله'], 'wall', 1, { s: 1 }, 400, { stone: 1, lev: 2, d: ['Way up. Put it inside, touching the wall.', 'راه بالا رفتن. داخل قلعه و چسبیده به دیوار.'] }),
  gate: B(['Gatehouse', 'دروازه'], 'wall', 3, { s: 16 }, 1700, { stone: 1, lev: 2, d: ['Opens only for your side. Also a way up.', 'فقط برای شما باز می‌شود. راه بالا هم هست.'] }),
  tower: B(['Tower', 'برج'], 'wall', 3, { s: 20 }, 2200, { stone: 1, lev: 1, d: ['Archers on top shoot much further.', 'کماندار روی آن خیلی دورتر می‌زند.'] }),
  ballista: B(['Ballista tower', 'برج زنبورک'], 'wall', 3, { s: 24, w: 20, g: 120 }, 2200, { stone: 1, lev: 1, gun: { r: 14, dmg: 130, cd: 40 }, d: ['Shoots siege engines and riders by itself.', 'خودش ادوات و سواران را می‌زند.'] }),
  spikes: B(['Spike pit', 'چاله‌ی نیزه'], 'wall', 1, { w: 4 }, 50, { flat: 1, d: ['Hidden. Badly hurts the first enemies on it.', 'پنهان است و به اولین دشمن‌ها آسیب سخت می‌زند.'] }),
  pitch: B(['Pitch trench', 'خندق قیر'], 'wall', 1, { p: 1 }, 50, { flat: 1, line: 1, d: ['Bursts into flame under enemies.', 'زیر پای دشمن آتش می‌گیرد.'] }),
};
export const CATS = { wall: ['Defence', 'دفاع'], eco: ['Industry', 'صنعت'], food: ['Food', 'غذا'], town: ['Town', 'شهر'], war: ['Army', 'ارتش'] };
// arm: 0 none 1 light 2 heavy. sp tiles/s, cd ticks (10/s), b damage to buildings
export const UNIT = {
  peasant: { n: ['Peasant', 'رعیت'], hp: 30, sp: 2.1, dmg: 0 },
  worker: { n: ['Worker', 'کارگر'], hp: 30, sp: 2.1, dmg: 0 },
  lord: { n: ['Lord', 'فرمانروا'], hp: 1100, dmg: 65, b: 10, cd: 11, sp: 1.6, arm: 2, r: 1.5 },
  spearman: { n: ['Spearman', 'نیزه‌دار'], hp: 95, dmg: 14, b: 5, cd: 9, sp: 2.3, arm: 0, r: 1.5, g: 8, w: ['spear'], d: ['Cheap and quick.', 'ارزان و چابک.'] },
  archer: { n: ['Archer', 'کماندار'], hp: 65, dmg: 13, b: 1, cd: 13, sp: 2.1, arm: 0, r: 8.5, rng: 1, g: 12, w: ['bow'], d: ['Long range. Best on walls.', 'برد بلند. بهترین جا روی دیوار.'] },
  xbowman: { n: ['Crossbowman', 'زنبورک‌انداز'], hp: 95, dmg: 38, b: 2, cd: 26, sp: 1.6, arm: 1, r: 7.5, rng: 1, bolt: 1, g: 20, w: ['xbow'], d: ['Slow, but pierces armour.', 'کند، اما زره را می‌شکافد.'] },
  pikeman: { n: ['Pikeman', 'نیزه‌دار سنگین'], hp: 260, dmg: 17, b: 7, cd: 10, sp: 1.6, arm: 2, r: 1.7, g: 20, w: ['spear', 'armor'], d: ['Holds a gap. Strong against riders.', 'شکاف را نگه می‌دارد. قوی برابر سوار.'] },
  swordsman: { n: ['Swordsman', 'شمشیرزن'], hp: 300, dmg: 46, b: 14, cd: 11, sp: 1.3, arm: 2, r: 1.5, g: 30, w: ['sword', 'armor'], d: ['Slow, heavy, deadly.', 'کند، سنگین، مرگبار.'] },
  knight: { n: ['Knight', 'شوالیه'], hp: 290, dmg: 48, b: 10, cd: 10, sp: 3.3, arm: 2, r: 1.6, cav: 1, g: 45, w: ['sword', 'armor', 'horse'], d: ['Fast and heavy.', 'سریع و سنگین.'] },
  slinger: { n: ['Slinger', 'فلاخن‌انداز'], hp: 50, dmg: 8, b: 1, cd: 11, sp: 2.4, arm: 0, r: 6, rng: 1, g: 16, d: ['Cheap missiles.', 'پرتابگر ارزان.'] },
  raider: { n: ['Raider', 'یورشگر'], hp: 130, dmg: 25, b: 9, cd: 9, sp: 2.5, arm: 1, r: 1.5, g: 55, d: ['Quick curved blade.', 'تیغ خمیده و سریع.'] },
  rider: { n: ['Horse archer', 'سوار کماندار'], hp: 130, dmg: 12, b: 1, cd: 13, sp: 3.5, arm: 1, r: 7, rng: 1, cav: 1, g: 85, d: ['Shoots while riding.', 'در حال تاختن تیر می‌زند.'] },
  firepot: { n: ['Fire thrower', 'آتش‌انداز'], hp: 90, dmg: 24, b: 24, cd: 28, sp: 2, arm: 0, r: 4, rng: 1, fire: 1, g: 90, d: ['Sets troops and buildings alight.', 'سرباز و ساختمان را آتش می‌زند.'] },
  ladder: { n: ['Ladder crew', 'نردبان‌دار'], hp: 75, dmg: 0, b: 0, cd: 10, sp: 2.2, arm: 1, r: 1.5, g: 10, w0: 4, d: ['Opens a way over a wall.', 'راهی از روی دیوار باز می‌کند.'] },
  ram: { n: ['Ram', 'دژکوب'], hp: 750, dmg: 20, b: 95, cd: 22, sp: 1.1, arm: 3, r: 1.6, eng: 1, g: 120, w0: 20, d: ['Breaks gates and walls.', 'دروازه و دیوار را می‌شکند.'] },
  catapult: { n: ['Catapult', 'منجنیق'], hp: 260, dmg: 45, b: 120, cd: 60, sp: 1, arm: 3, r: 13, min: 3, rng: 1, eng: 1, g: 150, w0: 20, d: ['Smashes walls from far away.', 'دیوار را از دور خرد می‌کند.'] },
};
export const isSoldier = (k) => k !== 'peasant' && k !== 'worker';
export const RATION = [0, .5, 1, 1.5, 2], RATION_M = [-10, -4, 0, 4, 8], TAX = [0, .6, 1, 1.5, 2.1, 2.8], TAX_M = [1, -2, -4, -7, -11, -16];
export const MONTH = 300;
// Rival lords. Original characters.
export const LORDS = {
  brask: { n: ['Captain Brask', 'ناخدا براسک'], c: 0xd98324, lv: 1, r: 8, mix: { spearman: 6, slinger: 3 }, wave: 8, grow: 3, every: 2300, first: 3300, garr: 5, siege: { ladder: 2 }, d: ['Loud, broke and careless. A good first enemy.', 'پر سروصدا، بی‌پول و بی‌احتیاط. دشمن خوبی برای شروع.'],
    say: { hi: ['Your well is my well now, neighbour!', 'همسایه! از امروز چاه تو چاه من است!'], atk: ['Up, lads! Last one over the wall pays!', 'بلند شوید بچه‌ها! هرکس آخر برسد حساب می‌کند!'], hurt: ['Hey! That wall was nearly paid for!', 'آهای! قسط این دیوار هنوز تمام نشده بود!'], die: ['Tell them... I was winning.', 'بگویید... داشتم می‌بردم.'] } },
  mahvash: { n: ['Mahvash of the Dunes', 'مهوشِ ریگزار'], c: 0x8e44ad, lv: 2, r: 8, mix: { rider: 5, raider: 4, slinger: 2 }, wave: 9, grow: 4, every: 1900, first: 3000, garr: 7, siege: { ladder: 3 }, raid: 1, d: ['Fast riders who burn farms before you wake.', 'سواران تندرو که پیش از بیداری شما مزرعه را می‌زنند.'],
    say: { hi: ['The sand hides many hoofprints.', 'شن، رد پای خیلی اسب‌ها را پنهان می‌کند.'], atk: ['Ride! Be gone before the dust settles.', 'بتازید! پیش از نشستن غبار برگردید.'], hurt: ['You strike where I stood yesterday.', 'جایی را زدی که دیروز بودم.'], die: ['The dunes will cover us both.', 'ریگزار هر دوی ما را می‌پوشاند.'] } },
  aldric: { n: ['Baron Aldric', 'بارون آلدریک'], c: 0x3c78d8, lv: 3, r: 9, mix: { swordsman: 4, archer: 4, pikeman: 3 }, wave: 10, grow: 4, every: 2500, first: 4300, garr: 12, siege: { ram: 1, ladder: 2 }, d: ['Slow, armoured and very sure of himself.', 'کند، زره‌پوش و بسیار مغرور.'],
    say: { hi: ['Kneel now. It is easier on the knees.', 'حالا زانو بزن. برای زانوهایت بهتر است.'], atk: ['Forward. At a walk. They cannot stop us.', 'پیش. آرام. کسی جلودار ما نیست.'], hurt: ['A scratch on good steel.', 'خراشی روی فولاد خوب.'], die: ['Iron... rusts.', 'آهن هم... زنگ می‌زند.'] } },
  yelda: { n: ['Yelda the Ember Queen', 'یلدا، ملکه‌ی آتش'], c: 0xd0342c, lv: 4, r: 9, mix: { firepot: 3, raider: 5, archer: 4 }, wave: 13, grow: 5, every: 2200, first: 3900, garr: 12, siege: { ladder: 3, catapult: 1 }, d: ['Fire first, questions later. Build wells.', 'اول آتش، بعد حرف. چاه آب بسازید.'],
    say: { hi: ['Do you smell smoke? You will.', 'بوی دود می‌آید؟ به‌زودی می‌آید.'], atk: ['Light the torches. All of them.', 'مشعل‌ها را روشن کنید. همه را.'], hurt: ['Good. I was getting cold.', 'خوب شد. داشت سردم می‌شد.'], die: ['Embers sleep. They do not die.', 'اخگر می‌خوابد، نمی‌میرد.'] } },
  zarvan: { n: ['Zarvan the Patient', 'زَروانِ صبور'], c: 0x1f9d7a, lv: 4, r: 11, mix: { archer: 6, xbowman: 4, pikeman: 5 }, wave: 18, grow: 7, every: 3300, first: 5400, garr: 22, siege: { catapult: 2, ladder: 3 }, d: ['High walls, long waits, then one huge blow.', 'دیوار بلند، انتظار طولانی، بعد یک ضربه‌ی بزرگ.'],
    say: { hi: ['I have waited nine years. Take your time.', 'نُه سال صبر کرده‌ام. عجله نکن.'], atk: ['The hour has come. As I said it would.', 'ساعتش رسید. همان‌طور که گفته بودم.'], hurt: ['Walls are only slow rivers.', 'دیوار فقط رودی کند است.'], die: ['So this was the hour.', 'پس ساعتش این بود.'] } },
  corvane: { n: ['Corvane Blackbanner', 'کوروینِ سیاه‌پرچم'], c: 0x3a3a46, lv: 5, r: 11, mix: { knight: 4, swordsman: 5, xbowman: 5, archer: 3 }, wave: 16, grow: 7, every: 2400, first: 4200, garr: 20, siege: { catapult: 2, ram: 1, ladder: 3 }, d: ['The best commander on the road. No weak side.', 'بهترین فرمانده‌ی جاده. نقطه‌ضعف ندارد.'],
    say: { hi: ['I read your walls like a letter.', 'دیوارهایت را مثل نامه می‌خوانم.'], atk: ['Raise the black. No second summons.', 'پرچم سیاه بالا. بار دومی در کار نیست.'], hurt: ['Noted. It will not work twice.', 'یادداشت شد. بار دوم جواب نمی‌دهد.'], die: ['Well played. Truly.', 'خوب بازی کردی. واقعاً.'] } },
};
// Campaign. goal: kill all rivals, surv = months to hold, res = goods to store, pop = people
const M = (n, story, o) => ({ n, story, ...o });
export const CAMPAIGN = [
  M(['The Dry Well', 'چاه خشک'], ['Your father\'s keep still stands on the Amber Road, though the roof leaks sand. Feed the few who stayed and stack some wood. People first, walls later.', 'ارگ پدرتان هنوز کنار جاده‌ی کهربا ایستاده، هرچند از سقفش شن می‌ریزد. به آن‌ها که مانده‌اند غذا بدهید و چوب جمع کنید. اول مردم، بعد دیوار.'], { seed: 11, res: { wood: 120, dates: 60 }, pop: 18, gold: 300, tut: 1 }),
  M(['Footprints', 'رد پا'], ['Bandits have seen your smoke. They come in small bands and hate walls. Put archers on something high and hold for six months.', 'راهزن‌ها دود اجاق شما را دیده‌اند. دسته‌های کوچک می‌آیند و از دیوار بیزارند. کمانداران را جای بلند بگذارید و شش ماه دوام بیاورید.'], { seed: 23, surv: 6, horde: { mix: { spearman: 3, slinger: 2 }, n: 5, grow: 2, every: 500, first: 900 }, gold: 600 }),
  M(['A Loud Neighbour', 'همسایه‌ی پر سروصدا'], ['Captain Brask has built a fort within shouting distance, and he does shout. Raise an army and end the noise.', 'ناخدا براسک قلعه‌ای در فاصله‌ی یک فریاد ساخته، و مدام هم فریاد می‌زند. ارتشی بسازید و این سروصدا را تمام کنید.'], { seed: 37, foes: ['brask'], gold: 900 }),
  M(['Bread and Roses', 'نان و گل سرخ'], ['Refugees arrive daily. They will stay if there is bread, sherbet and a good story at dusk.', 'هر روز پناهنده می‌رسد. اگر نان و شربت و قصه‌ای خوب سر شب باشد، می‌مانند.'], { seed: 41, pop: 50, res: { bread: 60, sherbet: 6 }, gold: 700, horde: { mix: { raider: 1, slinger: 2 }, n: 4, grow: 2, every: 1200, first: 2400 } }),
  M(['Hoofbeats', 'صدای سم'], ['Mahvash of the Dunes takes what she can carry and burns the rest. Guard the farms, then find her camp.', 'مهوشِ ریگزار هرچه بتواند می‌برد و بقیه را می‌سوزاند. از مزرعه‌ها محافظت کنید، بعد اردوگاهش را پیدا کنید.'], { seed: 53, foes: ['mahvash'], gold: 1000 }),
  M(['The Iron Baron', 'بارون آهنین'], ['Aldric wants a toll from every caravan on the road. His men are slow. Your crossbows need not be.', 'آلدریک از هر کاروان جاده باج می‌خواهد. مردانش کندند. زنبورک‌های شما لازم نیست کند باشند.'], { seed: 67, foes: ['aldric'], gold: 1200 }),
  M(['Ten Months of Smoke', 'ده ماه دود'], ['The passes are closed and every sword without a master is walking to your gate. Hold for ten months.', 'گردنه‌ها بسته است و هر شمشیر بی‌صاحبی به سمت دروازه‌ی شما می‌آید. ده ماه دوام بیاورید.'], { seed: 71, surv: 10, horde: { mix: { spearman: 4, raider: 3, archer: 3, ladder: 1, ram: .3 }, n: 9, grow: 5, every: 520, first: 900 }, gold: 1800 }),
  M(['The Ember Queen', 'ملکه‌ی آتش'], ['Yelda burned the southern towns and is walking north. Dig wells before you dig graves.', 'یلدا شهرهای جنوب را سوزاند و رو به شمال می‌آید. پیش از کندن گور، چاه آب بکنید.'], { seed: 83, foes: ['yelda'], gold: 1500 }),
  M(['Two Against the Road', 'دو نفر علیه جاده'], ['Brask and Mahvash share a map with your keep circled on it. Strike one before both arrive.', 'براسک و مهوش نقشه‌ای مشترک دارند که دور ارگ شما خط کشیده‌اند. پیش از رسیدن هر دو، یکی را بزنید.'], { seed: 97, foes: ['brask', 'mahvash'], gold: 1800 }),
  M(['The Patient Man', 'مرد صبور'], ['Nobody has seen Zarvan leave his walls. Nobody has entered them either. Bring catapults.', 'کسی ندیده زروان از دیوارهایش بیرون بیاید. کسی هم داخل نرفته. منجنیق بیاورید.'], { seed: 101, foes: ['zarvan'], gold: 1800 }),
  M(['Black Banner', 'پرچم سیاه'], ['Corvane sends a letter: your keep, or your name on a stone. He has already ordered the stone.', 'کوروین نامه‌ای می‌فرستد: یا ارگ، یا نامتان روی سنگ. سنگ را هم سفارش داده است.'], { seed: 113, foes: ['corvane'], gold: 2000 }),
  M(['The Amber Road', 'جاده‌ی کهربا'], ['All who ever wanted the road have come for it at once. Win here and the caravans sing your name.', 'هرکس که جاده را می‌خواست، حالا یک‌جا آمده. اینجا پیروز شوید تا کاروان‌ها نام شما را بخوانند.'], { seed: 127, foes: ['yelda', 'aldric', 'corvane'], gold: 2600 }),
];
// Warpath: twenty generated battles
export const TRAIL = Array.from({ length: 20 }, (_, i) => {
  const pool = ['brask', 'mahvash', 'aldric', 'yelda', 'zarvan', 'corvane'], n = i < 5 ? 1 : i < 13 ? 2 : 3, top = Math.min(5, 1 + Math.floor(i / 3)), foes = [];
  for (let k = 0; foes.length < n; k++) { const f = pool[Math.max(0, (top - k * 2 + ((i * 7) % 2) + 12) % (top + 1))]; foes.push(foes.includes(f) ? pool[(i + k * 5) % (top + 1)] : f); }
  return { foes, seed: 500 + i * 17, gold: 2200 - i * 50, ally: i > 7 && i % 3 === 2 ? pool[(i * 3) % 6] : null, diff: i < 6 ? 0 : i < 14 ? 1 : 2 };
});
