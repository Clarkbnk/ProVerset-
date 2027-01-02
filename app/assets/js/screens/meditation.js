/* Méditations — les trois présentations partagent les données du profil actif. */
(function (PV) {
  'use strict';
  const S = PV.study;
  const { h, uid } = PV.util;
  function open(mode='journal', passage=null) {
    const target = passage && S.add(passage, 'meditate');
    if (passage && !target) return PV.ui.toast('Référence indisponible.');
    const profile = S.data();
    const rows = Object.values(profile.passages).filter(r=>r.uses.meditate || r.meditations.length);
    const frame = h('iframe', {title:'Carnet de méditation', class:'pv-med-frame'});
    const viewport = window.visualViewport;
    function fit() {
      if (!viewport) return;
      entry.element.style.setProperty('--med-h',viewport.height+'px');
      entry.element.style.setProperty('--med-top',viewport.offsetTop+'px');
    }
    const entry = PV.modal.open({
      title:'Mes méditations',className:'pv-med-host',body:frame,focus:false,
      onClose() {
        viewport?.removeEventListener('resize',fit);
        viewport?.removeEventListener('scroll',fit);
        frame.contentWindow?.shutdown?.();
        PV.bibleHub.refresh();
      }
    });
    viewport?.addEventListener('resize',fit);
    viewport?.addEventListener('scroll',fit);
    fit();
    function active() {
      if (profile===S.data() && entry.element.isConnected) return true;
      PV.modal.close(entry,true);
      return false;
    }
    const drafts=profile.meditationDrafts ||= {};
    const fields=['understanding','application','prayer'];
    function store() {
      PV.store.save();
      return PV.store.storageOK;
    }
    function choose(callback) {
      PV.bibleSearch.open({onSelect(value) {
        if(!active()) return;
        const row=S.add(value,'meditate');
        if(!row) return;
        if(!rows.includes(row)) rows.push(row);
        callback(rows.indexOf(row));
      }});
    }
    frame.meditation = {
      mode, index:rows.indexOf(target), rows, drafts, fields, choose,
      reading:profile.meditationReading ||= {},
      remember(settings) {
        if(profile!==S.data())return;
        Object.assign(profile.meditationReading,settings);
        store();
      },
      theme:profile.meditationTheme || 1,
      preference(n) { if(active()){profile.meditationTheme=n;store();} },
      saveDraft() {return active() && store();},
      close:()=>PV.modal.close(entry),
      expand(on) {entry.element.classList.toggle('pv-med-wide',on);},
      schedule(v){if(active()) PV.biblePrograms.schedule({passage:rows[v],kind:'meditation'});},
      related(v) {
        const r=rows[v], corpus=PV.store.allPassages();
        const words=text=>S.compact(text).split(/\s+/).filter(w=>w.length>4 && !/^(comme|cette|ainsi|celui|notre|votre|leurs|quand|parce|toute|toutes|aussi|apres|avant|entre|point|alors|contre|encore)$/.test(w));
        const terms=new Set(words(r.text));
        const tags=corpus.find(p=>S.gameKey(p)===r.key)?.themes || [];
        return corpus.filter(p=>S.gameKey(p)!==r.key && p.ref!==r.ref).map(p=>{
          const common=[...new Set(words(p.text).filter(w=>terms.has(w)))];
          const theme=p.themes?.find(t=>tags.includes(t));
          return {ref:p.ref,text:p.text,why:theme?'Thème · '+theme:'Mots communs · '+common.slice(0,3).join(', '),score:common.length+(theme?5:0)};
        }).filter(p=>p.score).sort((a,b)=>b.score-a.score).slice(0,5);
      },
      persist(m) {
        if(!active())return false;
        const row=rows[m.v];
        const fresh=!m.eventId;
        const ev=fresh?{id:uid('med'),at:Date.now()}:row.meditations.find(x=>x.id===m.eventId);
        if(!ev)return false;
        Object.assign(ev,{updatedAt:Date.now(),rich:m.f.slice(),rhemas:m.rh.slice(),actions:structuredClone(m.tasks),pinned:!!m.pin});
        fields.forEach((k,i)=>ev[k]=m.plain[i]);
        if(fresh){
          row.meditations.push(ev);
          m.eventId=ev.id;
          m.at=ev.at;
          PV.agenda.credit({id:ev.id,at:ev.at,kinds:['meditation'],keys:[row.key]});
        }
        S.save();
        return PV.store.storageOK;
      }
    };
    frame.srcdoc='<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="assets/css/meditation.css?v=2.53.1"><title>Méditations</title><body><main></main><script src="assets/js/screens/meditation-view.js?v=2.53.1"></script></body></html>';
  }
  PV.meditations={open};
})(window.PV);
