// Fasetest: rig / quali / toernooi in lokale kalenderdagen.
// Gebruik: node tests/phases.test.js
const fs = require('fs'), vm = require('vm'), path = require('path');
const src = fs.readFileSync(path.join(__dirname, '..', 'app', 'phases.js'), 'utf8');
const ctx = { Date };
vm.runInNewContext(src + '\nthis.RG_PHASES = RG_PHASES; this.rgPhaseState = rgPhaseState;', ctx);
const { rgPhaseState, RG_PHASES } = ctx;

let failed = 0;
const check = (name, ok) => { console.log((ok ? 'PASS ' : 'FAIL ') + name); if(!ok) failed++; };
const near = (a, b) => Math.abs(a - b) < 1e-9;
const arr = (a, b) => a.length === b.length && a.every((x, i) => near(x, b[i]));
const at = (y, m, d, h = 12, min = 0) => rgPhaseState(new Date(y, m - 1, d, h, min));

check('fasen: drie, met korte namen', RG_PHASES.length === 3 && RG_PHASES.map(p => p.short).join() === 'Rig,Quali,Toernooi');

let s = at(2026, 12, 21);
check('21 dec 2026: voor de rig, 126 dagen', s.status === 'before' && s.daysUntilRig === 126 && arr(s.segments, [0,0,0]) && s.marker === null && s.phaseIndex === null);

s = at(2027, 4, 25);
check('25 apr: voor de rig, nog 1 dag', s.status === 'before' && s.daysUntilRig === 1);

s = at(2027, 4, 26);
check('26 apr: rig dag 1 van 21', s.status === 'during' && s.phaseIndex === 0 && s.dayInPhase === 1 && s.phaseDays === 21 && near(s.segments[0], 1/21) && s.daysUntilRig === 0);
check('26 apr: streepje op de balk', typeof s.marker === 'number' && s.marker > 0 && s.marker < 0.05);

s = at(2027, 5, 3);
check('3 mei: rig dag 8', s.status === 'during' && s.phaseIndex === 0 && s.dayInPhase === 8);

s = at(2027, 5, 16);
check('16 mei: rig dag 21, rig vol', s.phaseIndex === 0 && s.dayInPhase === 21 && arr(s.segments, [1,0,0]));

s = at(2027, 5, 17);
check('17 mei: quali dag 1 van 6', s.phaseIndex === 1 && s.dayInPhase === 1 && s.phaseDays === 6);

s = at(2027, 6, 6);
check('6 jun: toernooi dag 15, alles vol', s.phaseIndex === 2 && s.dayInPhase === 15 && arr(s.segments, [1,1,1]));

s = at(2027, 6, 7);
check('7 jun: afgelopen', s.status === 'after' && arr(s.segments, [1,1,1]) && s.marker === null && s.phaseIndex === null);

s = at(2027, 4, 26, 0, 30);
check('26 apr 00:30 lokale tijd: al rig dag 1', s.status === 'during' && s.dayInPhase === 1);

console.log(failed ? `\n${failed} test(s) mislukt` : '\nAlle fasetests geslaagd');
process.exit(failed ? 1 : 0);
