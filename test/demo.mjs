// Rebuilds web/demo.json, the castle behind the main menu. Run it after changing the save format.
import { Sim } from '../web/js/sim.js'; import fs from 'fs';
const s = new Sim({ seed: 5, demo: 'aldric', foes: ['yelda'], diff: 0 }); for (let i = 0; i < 4100; i++) { s.tick(); s.ev.length = 0; } fs.writeFileSync(new URL('../web/demo.json', import.meta.url), JSON.stringify(s.save()));
