// Fasen van Roland Garros 2027: rig, qualifiers, toernooi.
// Los van de rest, zodat het zonder browser te testen is (tests/phases.test.js).
const RG_PHASES = [
  { key:'rig',  name:'Rig',        short:'Rig',      start:'2027-04-26', end:'2027-05-16' },
  { key:'qual', name:'Qualifiers', short:'Quali',    start:'2027-05-17', end:'2027-05-22' },
  { key:'tour', name:'Tournament', short:'Toernooi', start:'2027-05-23', end:'2027-06-06' },
];

// Kalenderdagnummer van een 'YYYY-MM-DD' of van een Date in lokale tijd (zomertijd speelt geen rol).
function _rgDayNo(v){
  if(typeof v === 'string'){ const [y, m, d] = v.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }
  return Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) / 86400000;
}

// Waar staan we vandaag? segments: per fase het verstreken deel (een begonnen dag telt mee);
// marker: positie van vandaag over de hele balk (midden van de dag), alleen tijdens het evenement.
function rgPhaseState(now){
  const today = _rgDayNo(now);
  const spans = RG_PHASES.map(p => ({ from: _rgDayNo(p.start), days: _rgDayNo(p.end) - _rgDayNo(p.start) + 1 }));
  const first = spans[0].from, last = spans[spans.length - 1].from + spans[spans.length - 1].days - 1;
  const total = last - first + 1;
  const segments = spans.map(s => Math.min(1, Math.max(0, (today - s.from + 1) / s.days)));
  const st = { status:'before', phaseIndex:null, dayInPhase:null, phaseDays:null,
               daysUntilRig: Math.max(0, first - today), segments, marker:null };
  if(today > last){ st.status = 'after'; return st; }
  if(today < first) return st;
  st.status = 'during';
  st.phaseIndex = spans.findIndex(s => today >= s.from && today < s.from + s.days);
  st.dayInPhase = today - spans[st.phaseIndex].from + 1;
  st.phaseDays = spans[st.phaseIndex].days;
  st.marker = (today - first + 0.5) / total;
  return st;
}
