(function (PV) {
  'use strict';
  const {h}=PV.util;
  const themes=[
    ['actual','Studio actuel','Le bleu et or de Pro Versets+'],
    ['hall','Grande Salle','Scène profonde et projecteurs doux'],
    ['library','Bibliothèque','Lumière de lecture et reflets discrets']
  ];
  const scopes=['parcours','defi','training'];
  function scope(session) {
    return session?.parcours?'parcours':session?.studyTest||session?.learning?'training':'defi';
  }
  function theme(mode) {
    if(PV.passes&&!PV.passes.native()&&!PV.passes.state().tier)return 'actual';
    const value=PV.store.state.prefs['studioTheme.'+mode];
    return themes.some(([id])=>id===value)?value:'actual';
  }
  function decorate(root, mode) {
    root.dataset.studioScope=mode;
    root.dataset.gameStudio=theme(mode);
    return root;
  }
  function apply(mode) {
    document.querySelectorAll('[data-studio-scope="'+mode+'"]').forEach(root=>decorate(root,mode));
    refreshRelay();
  }
  function picker(mode) {
    if(!scopes.includes(mode))mode='defi';
    const group=h('fieldset',{class:'game-option-group game-studio-picker'},h('legend',null,'Studio du jeu'));
    const options=h('div',{class:'game-studio-options'},themes.map(([id,label,description])=>h('button',{
      type:'button', class:'game-choice game-studio-option','aria-pressed':String(theme(mode)===id),
      onclick:event=>{
        if(id!=='actual'&&PV.passes?.allow(1)===false)return;
        PV.store.setPref('studioTheme.'+mode,id);
        [...options.children].forEach(button=>button.setAttribute('aria-pressed',String(button===event.currentTarget)));
        apply(mode);
      }
    },h('span',{class:'game-studio-sample','data-game-studio':id,'aria-hidden':'true'},
      h('span',{class:'game-studio-sample-book'},'JEAN 3:16')),
    h('strong',null,label),h('small',null,description))));
    group.append(options);
    return group;
  }

  let watch;
  function refreshRelay() {
    if(!watch?.head.isConnected){watch=null;return;}
    const {root,head,dial,chip}=watch;
    const dialBounds=dial.getBoundingClientRect();
    const visible=root.dataset.gameStudio==='actual' && dial.isConnected && !dial.hidden &&
      dialBounds.top+dialBounds.height/2<=head.getBoundingClientRect().bottom+1;
    chip.hidden=!visible;
  }
  function clockRelay(root,head,dial,initial) {
    if(!dial||!head)return;
    const chip=h('span',{class:'studio-clock-relay',role:'timer','aria-label':'Temps restant',hidden:true},initial);
    head.append(chip);
    watch={root,head,dial,chip};
    const view=document.getElementById('view');
    if(!view.dataset.studioRelay){
      view.dataset.studioRelay='bound';
      view.addEventListener('scroll',refreshRelay,{passive:true});
      window.addEventListener('resize',refreshRelay,{passive:true});
    }
    refreshRelay();
  }
  function updateClock(value) {
    if(watch?.chip.isConnected)watch.chip.textContent=value;
  }
  PV.gameStudio={scope,decorate,picker,clockRelay,updateClock};
})(window.PV=window.PV||{});
