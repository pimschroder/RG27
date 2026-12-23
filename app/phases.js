// Fasen van Roland Garros 2027: prep, rig, qualifiers, toernooi.
// Los van de rest, zodat het zonder browser te testen is (tests/phases.test.js).
const RG_PHASES = [
  { key:'prep', name:'Prep',       short:'Prep',     start:'2027-04-12', end:'2027-04-25' },
  { key:'rig',  name:'Rig',        short:'Rig',      start:'2027-04-26', end:'2027-05-16' },
  { key:'qual', name:'Qualifiers', short:'Quali',    start:'2027-05-17', end:'2027-05-22' },
  { key:'tour', name:'Tournament', short:'Toernooi', start:'2027-05-23', end:'2027-06-06' },
];

// Kalenderdagnummer van een 'YYYY-MM-DD' of van een Date in lokale tijd (zomertijd speelt geen rol).
function _rgDayNo(v){
  if(typeof v === 'string'){ const [y, m, d] = v.split('-').map(Number); return Date.UTC(y, m - 1, d) / 86400000; }
  return Date.UTC(v.getFullYear(), v.getMonth(), v.getDate()) / 86400000;
}

// Waar staan we vandaag?
// status: before (voor de eerste fase), during (in een fase), between (dagen tussen twee fasen), after.
// segments: per fase het verstreken deel (een begonnen dag telt mee).
// marker: positie van vandaag over de balk, gemeten in fasedagen (tussendagen tellen niet mee),
//         alleen vanaf de eerste fasedag tot en met de laatste.
// nextIndex/daysUntilNext: de eerstvolgende fase, voor en tussen fasen.
function rgPhaseState(now){
  const today = _rgDayNo(now);
  const spans = RG_PHASES.map(p => ({ from: _rgDayNo(p.start), days: _rgDayNo(p.end) - _rgDayNo(p.start) + 1 }));
  const first = spans[0].from, last = spans[spans.length - 1].from + spans[spans.length - 1].days - 1;
  const totalDays = spans.reduce((a, s) => a + s.days, 0);
  const segments = spans.map(s => Math.min(1, Math.max(0, (today - s.from + 1) / s.days)));
  const st = { status:'before', phaseIndex:null, dayInPhase:null, phaseDays:null,
               nextIndex:null, daysUntilNext:null, segments, marker:null };
  if(today > last){ st.status = 'after'; return st; }
  if(today < first){ st.nextIndex = 0; st.daysUntilNext = first - today; return st; }

  const i = spans.findIndex(s => today >= s.from && today < s.from + s.days);
  const daysBefore = k => spans.slice(0, k).reduce((a, s) => a + s.days, 0);
  if(i >= 0){
    st.status = 'during';
    st.phaseIndex = i;
    st.dayInPhase = today - spans[i].from + 1;
    st.phaseDays = spans[i].days;
    st.marker = (daysBefore(i) + st.dayInPhase - 0.5) / totalDays;
  } else {
    st.status = 'between';
    st.nextIndex = spans.findIndex(s => s.from > today);
    st.daysUntilNext = spans[st.nextIndex].from - today;
    st.marker = daysBefore(st.nextIndex) / totalDays;
  }
  return st;
}
