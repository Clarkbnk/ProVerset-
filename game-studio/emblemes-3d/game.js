(() => {
  'use strict';
  const canvas = document.getElementById('game');
  const { THREE, GAME } = window;
  const query = new URLSearchParams(location.search);
  const visual = query.get('scene') || GAME.rules.scene || '';
  const art = query.get('icone');
  const embedded = query.has('tribu');
  const reduced = query.get('mouvement') === 'reduit' || matchMedia('(prefers-reduced-motion: reduce)').matches;
  const symbol = GAME.assets[query.get('tribu')] || GAME.assets.lion;
  let phase = embedded ? 'playing' : 'title';
  let started = performance.now();
  window.__gameState = () => ({
    phase, score: phase === 'won' ? 1 : 0, hearts: 1,
    timeLeft: Math.max(0, (GAME.rules.duration || 4) - (performance.now() - started) / 1000)
  });
  const start = () => {
    if (phase !== 'title') return;
    started = performance.now();
    phase = 'playing';
  };
  window.__gameStart = start;
  window.__autoplay = () => { start(); return {}; };
  addEventListener('keydown', (event) => { if (event.key === 'Enter' || event.key === ' ') start(); });
  canvas.addEventListener('pointerdown', start);

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, preserveDrawingBuffer: embedded && reduced });
  } catch {
    const fallback = document.createElement('img');
    fallback.src = symbol;
    fallback.alt = '';
    fallback.style.cssText = 'width:70%;height:70%;object-fit:contain;position:absolute;inset:15%';
    document.body.append(fallback);
    return;
  }
  document.documentElement.style.background = 'transparent';
  document.body.style.background = 'transparent';
  renderer.setPixelRatio(Math.min(1.5, devicePixelRatio || 1));
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.1, 30);
  camera.position.set(0, 0, 5.6);
  scene.add(new THREE.HemisphereLight(0xceeaff, 0x80501e, 2));
  const key = new THREE.DirectionalLight(0xffdf91, 3);
  key.position.set(-2, 3, 5);
  scene.add(key);
  const rimLight = new THREE.DirectionalLight(0x66a9ff, 2.4);
  rimLight.position.set(4, 0, 1);
  scene.add(rimLight);
  const medal = new THREE.Group();
  scene.add(medal);
  const gold = new THREE.MeshStandardMaterial({color: 0xc08839, metalness: 0.57, roughness: 0.31});
  const blue = new THREE.MeshStandardMaterial({color: 0x0b3970, metalness: 0.26, roughness: 0.32});
  const shape = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const angle = Math.PI / 2 + Math.PI * i / 3;
    shape[i ? 'lineTo' : 'moveTo'](Math.cos(angle), Math.sin(angle));
  }
  shape.closePath();
  medal.add(new THREE.Mesh(new THREE.ExtrudeGeometry(shape, {
    depth: 0.12, bevelEnabled: true, bevelSize: 0.075, bevelThickness: 0.045, bevelSegments: 3
  }), gold));
  const face = new THREE.Mesh(new THREE.ShapeGeometry(shape), blue);
  face.scale.setScalar(0.86);
  face.position.z = 0.17;
  medal.add(face);
  const texture = new THREE.TextureLoader().load(symbol, () => { if (reduced) renderer.render(scene, camera); });
  texture.colorSpace = THREE.SRGBColorSpace;
  for (const side of [1, -1]) {
    const emblem = new THREE.Mesh(new THREE.PlaneGeometry(1.48, 1.48), new THREE.MeshBasicMaterial({
      map: texture, transparent: true, depthWrite: false
    }));
    emblem.rotation.y = side === 1 ? 0 : Math.PI;
    emblem.position.z = side === 1 ? 0.18 : -0.05;
    medal.add(emblem);
  }
  function makeCup() {
    medal.clear();
    const profile = [[0,-.91],[.45,-.91],[.45,-.78],[.23,-.73],[.1,-.53],[.12,-.36],[.3,-.26],[.51,-.08],[.62,.24],[.69,.62],[.65,.67],[.59,.62],[.52,.24],[.4,-.04],[.25,-.18],[0,-.22]];
    const cup = new THREE.Mesh(new THREE.LatheGeometry(profile.map(([x,y])=>new THREE.Vector2(x,y)),48),gold);
    medal.add(cup);
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(.49,.55,.13,48),blue);
    foot.position.y=-.96;
    medal.add(foot);
    for (const side of [-1,1]) {
      const handle = new THREE.Mesh(new THREE.TorusGeometry(.27,.052,12,40),gold);
      handle.position.set(.59*side,.28,0);
      handle.scale.y=1.15;
      medal.add(handle);
    }
  }
  function relief(points, material, depth = .09) {
    const outline = new THREE.Shape(points.map(([x,y]) => new THREE.Vector2(x,y)));
    return new THREE.Mesh(new THREE.ExtrudeGeometry(outline, {
      depth, bevelEnabled:true, bevelSize:.028, bevelThickness:.022, bevelSegments:3
    }), material);
  }

  function makeBook(frame, inlay = blue) {
    medal.clear();
    const outline = [[0,.47],[.18,.65],[.55,.67],[1.08,.54],[1.28,.53],[1.47,-.63],[.55,-.55],[.22,-.57],[0,-.73]];
    for (const side of [-1,1]) {
      const points = outline.map(([x,y])=>[x*side,y]);
      medal.add(relief(points,gold));
      const inset = relief(points,inlay,.055);
      inset.position.set(side*.033,.012,.092);
      inset.scale.set(.934,.881,1);
      medal.add(inset);
      const curve = new THREE.CatmullRomCurve3([
        [0,-.66],[.12*side,-.52],[.48*side,-.47],[1.39*side,-.55]
      ].map(([x,y])=>new THREE.Vector3(x,y,.163)));
      medal.add(new THREE.Mesh(new THREE.TubeGeometry(curve,30,.016,8,false),gold));
    }
    if (!frame) medal.scale.setScalar(.65);
  }

  function makeJourneyMark() {
    const pages = new THREE.MeshStandardMaterial({color:0xffdd8b,metalness:.27,roughness:.32});
    makeBook(true, pages);
    for (const child of medal.children) {
      child.scale.multiplyScalar(.8);
      child.position.x *= .8;
      child.position.y -= .25;
    }
    const cross = relief([[-.08,.31],[.08,.31],[.08,.69],[.36,.69],[.36,.85],[.08,.85],
      [.08,1.18],[-.08,1.18],[-.08,.85],[-.36,.85],[-.36,.69],[-.08,.69]],gold);
    cross.position.z = .16;
    medal.add(cross);
  }

  function makeStudioFloor(withPodium = true) {
    medal.clear();
    const velvet = new THREE.MeshStandardMaterial({ color:0x103867, metalness:.25, roughness:.35 });
    const dark = new THREE.MeshStandardMaterial({ color:0x061529, metalness:.42, roughness:.25 });
    const edge = new THREE.MeshStandardMaterial({ color:0xcc8d37, metalness:.38, roughness:.23 });
    const paper = document.createElement('canvas');
    paper.width = paper.height = 256;
    const ctx = paper.getContext('2d');
    ctx.fillStyle = '#f4ebd7'; ctx.fillRect(0,0,256,256);
    ctx.fillStyle = '#756858';
    for(let column=0; column<2; column++) for(let row=0; row<28; row++) {
      for(let glyph=0; glyph<19; glyph++) {
        const x = 15 + column*120 + glyph*5;
        const y = 24 + row*7;
        if((row+glyph*3)%13!==0) ctx.fillRect(x,y,2+((glyph+row)%2),1+((glyph+row)%3===0));
      }
    }
    const ink = new THREE.CanvasTexture(paper);
    ink.colorSpace = THREE.SRGBColorSpace;
    const surface = new THREE.MeshStandardMaterial({map:ink, color:0xffedd8, roughness:.82, side:THREE.DoubleSide});
    function disc(radius, height, y, material) {
      const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius,height,96),material);
      mesh.position.y=y; mesh.scale.z=.76; medal.add(mesh);
    }
    if (withPodium) {
      disc(2.73,.13,-.54,dark); disc(2.67,.05,-.46,edge); disc(2.61,.14,-.37,velvet); disc(2.63,.028,-.286,edge);
      disc(2.56,.033,-.264,velvet);
    }
    for(const side of [-1,1]) {
      const cover = new THREE.Mesh(new THREE.BoxGeometry(1.49,.085,1.37),dark);
      cover.position.set(side*.74,-.197,.08); cover.rotation.z=side*.047; medal.add(cover);
      const volume = new THREE.Mesh(new THREE.BoxGeometry(1.43,.105,1.30),edge);
      volume.position.set(side*.73,-.12,.08); volume.rotation.z=side*.053; medal.add(volume);
      const curved = new THREE.PlaneGeometry(1.42,1.30,30,1);
      const position=curved.attributes.position;
      for(let i=0;i<position.count;i++) {
        const u=position.getX(i)/1.42+.5;
        const amount=side===1?u:1-u;
        position.setZ(i,.115*Math.sin(Math.PI*amount)+.06*amount);
      }
      curved.computeVertexNormals();
      const page = new THREE.Mesh(curved,surface);
      page.rotation.x=-Math.PI/2; page.position.set(side*.73,-.064,.08); medal.add(page);
      for(let i=0; i<7; i++) {
        const line = new THREE.Mesh(new THREE.BoxGeometry(1.43,.002,1.303), i%2 ? edge : dark);
        line.position.set(side*.73,-.163+i*.012,.08); line.rotation.z=side*.053; medal.add(line);
      }
    }
    const spot = new THREE.PointLight(0x9dcfff, 18, 8, 1.5);
    spot.position.set(0,2.3,1); scene.add(spot);
  }

  function makePennant() {
    medal.clear();
    const outline = [[-.76,.94],[.76,.94],[.76,-.53],[0,-1.02],[-.76,-.53]];
    medal.add(relief(outline, gold, .085));
    const cloth = relief(outline, blue, .05);
    cloth.scale.set(.91,.92,1);
    cloth.position.z = .105;
    medal.add(cloth);
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(.077,.077,1.75,24), gold);
    pole.rotation.z = Math.PI / 2;
    pole.position.set(0,.94,.16);
    medal.add(pole);
    for (const side of [-1,1]) {
      const finial = new THREE.Mesh(new THREE.SphereGeometry(.105,24,16),gold);
      finial.position.set(side*.86,.94,.16);
      medal.add(finial);
    }
    const ivory = new THREE.MeshStandardMaterial({color:0xffe9ae,roughness:.37});
    const shapes = [
      [[-.53,-.32],[.57,-.32],[.32,-.52],[-.28,-.52]],
      [[-.04,.67],[-.04,-.27],[-.47,-.27]],
      [[.055,.56],[.055,-.27],[.49,-.27]]
    ];
    for (const [index, points] of shapes.entries()) {
      const piece = relief(points, index ? ivory : gold, .032);
      piece.position.z = .18;
      medal.add(piece);
    }
    for (const offset of [0,-.105]) {
      const curve = new THREE.CatmullRomCurve3(
        [[-.45,-.59],[-.22,-.62],[0,-.57],[.24,-.62],[.45,-.58]].map(([x,y]) => new THREE.Vector3(x,y+offset,.22)));
      medal.add(new THREE.Mesh(new THREE.TubeGeometry(curve,32,.019,8,false),ivory));
    }
  }

  function makePortrait(index) {
    medal.clear();
    const palettes = [
      [0x924629, 0x211914, 0x286496],
      [0xa85a34, 0x39251c, 0x7a2d49],
      [0x7a4026, 0x241813, 0x254459],
      [0xc47946, 0x4b2a21, 0x61528e]
    ];
    const [skin, hair, clothing] = palettes[index] || palettes[0];
    const material = color => new THREE.MeshStandardMaterial({color,roughness:.67});
    const skinMaterial = material(skin), hairMaterial = material(hair);
    const white = material(0xffe9d3), iris = material(0x1b110e);
    function oval(x,y,z,rx,ry,rz,finish) {
      const mesh = new THREE.Mesh(new THREE.SphereGeometry(1,36,24),finish);
      mesh.position.set(x,y,z);
      mesh.scale.set(rx,ry,rz);
      medal.add(mesh);
      return mesh;
    }
    oval(0,-.9,-.04,.91,.52,.36,material(clothing));
    oval(0,-.52,.09,.22,.29,.21,skinMaterial);
    if (index % 2) oval(0,.19,-.17,.67,.76,.48,hairMaterial);
    oval(0,.16,.13,.46,.63,.42,skinMaterial);
    oval(0,.61,.03,.47,index % 2 ? .34 : .22,.38,hairMaterial);
    for (const side of [-1,1]) {
      oval(side*.44,.06,.08,.079,.13,.09,skinMaterial);
      oval(side*.17,.21,.51,.088,.042,.03,white);
      oval(side*.16,.21,.537,.037,.039,.021,iris);
      oval(side*.18,.31,.49,.104,.021,.026,hairMaterial).rotation.z = side * .1;
      if (index % 2) {
        for (let i=0;i<5;i++) oval(side*(.48+.025*(i%2)),.62-.153*i,.19,.17,.17,.15,hairMaterial);
      }
    }
    if (index % 2 === 0) oval(0,-.23,.30,.39,.24,.27,hairMaterial);
    oval(0,.043,.52,.083,.1,.082,skinMaterial);
    oval(0,-.155,.552,.145,.055,.033,material(0x532921));
    oval(0,-.141,.575,.11,.024,.017,white);
  }

  function makePodium() {
    medal.clear();
    for (const [radius, height, y, surface] of [
      [1.45,.18,-.24,gold],[1.41,.14,-.08,blue],[1.46,.055,.025,gold],[1.39,.08,.09,blue]
    ]) {
      const plinth = new THREE.Mesh(new THREE.CylinderGeometry(radius,radius*1.025,height,96),surface);
      plinth.position.y = y;
      medal.add(plinth);
    }
    for (const [radius,y] of [[1.43,-.08],[1.29,.142]]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(radius,.014,10,96),
        new THREE.MeshStandardMaterial({color:0xffd77b,emissive:0xa16114,emissiveIntensity:.75}));
      ring.rotation.x = Math.PI/2;
      ring.position.y = y;
      medal.add(ring);
    }
  }

  function makeJourneyStar() {
    medal.clear();
    const points = Array.from({length:10}, (_,i) => {
      const angle = Math.PI / 2 + i * Math.PI / 5;
      const radius = i % 2 ? .47 : 1.06;
      return [radius * Math.cos(angle), radius * Math.sin(angle)];
    });
    medal.add(relief(points,gold,.2));
    for (let i=0;i<10;i++) {
      const [x,y]=points[i], [nx,ny]=points[(i+1)%10];
      const geom=new THREE.BufferGeometry();
      geom.setAttribute('position',new THREE.Float32BufferAttribute([0,0,.34,x,y,.2,nx,ny,.2],3));
      geom.computeVertexNormals();
      medal.add(new THREE.Mesh(geom,new THREE.MeshStandardMaterial({
        color:i%2?0xffd264:0xffea96,metalness:.39,roughness:.28,side:THREE.DoubleSide
      })));
    }
  }

  function makeChest() {
    medal.clear();
    const wood=new THREE.MeshStandardMaterial({color:0x864020,roughness:.53});
    const box=(w,h,d,x,y,z,material)=> {
      const obj=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
      obj.position.set(x,y,z);
      medal.add(obj);
      return obj;
    };
    box(1.65,.63,.82,0,-.34,0,wood);
    box(1.71,.11,.86,0,-.66,0,gold);
    box(1.71,.12,.86,0,-.05,0,gold);
    box(1.66,.39,.81,0,.44,-.15,wood).rotation.x=-.38;
    box(1.71,.085,.86,0,.67,-.21,gold).rotation.x=-.38;
    for(const side of [-1,1]) box(.13,.69,.9,side*.61,-.34,0,gold);
    box(.24,.24,.085,0,-.094,.46,gold);
    const glow=new THREE.MeshStandardMaterial({color:0xffce65,emissive:0xffa118,emissiveIntensity:1.1});
    box(1.4,.16,.72,0,.099,0,glow);
    for(const side of [-1,1]) box(.14,.41,.87,side*.61,.44,-.15,gold).rotation.x=-.38;
  }

  function makeNav(symbol) {
    medal.clear();
    if (symbol === 'avancer') { makeBook(false); return; }
    if (symbol === 'defi') return makeCup();
    if (symbol === 'focus') {
      medal.add(relief([[-.88,.04],[0,.87],[.88,.04],[.61,.04],[.61,-.67],[.19,-.67],
        [.19,-.23],[-.19,-.23],[-.19,-.67],[-.61,-.67],[-.61,.04]],gold));
    } else if (symbol === 'parcours') {
      medal.add(relief([[-.87,.57],[-.59,-.45],[.59,-.45],[.87,.57],[.35,.19],
        [0,.82],[-.35,.19]],gold));
      medal.add(relief([[-.59,-.57],[.59,-.57],[.59,-.72],[-.59,-.72]],blue));
    } else if (symbol === 'progression') {
      for (let index=0;index<3;index++) {
        const x = -.57 + index*.57;
        const height = .52 + index*.48;
        const bar = new THREE.Mesh(new THREE.BoxGeometry(.38,height,.2),index === 1 ? blue : gold);
        bar.position.set(x,-.74+height/2,0);
        medal.add(bar);
      }
    }
  }

  if (visual === 'banniere') makePennant();
  else if (visual === 'marque-parcours') makeJourneyMark();
  else if (visual === 'portrait') makePortrait(Number(query.get('profil')));
  else if (visual === 'podium') makePodium();
  else if (visual === 'studio-floor') makeStudioFloor();
  else if (visual === 'studio-book') makeStudioFloor(false);
  else if (visual === 'etoile') makeJourneyStar();
  else if (visual === 'coffre') makeChest();
  else if (art) makeNav(art);
  else if (visual === 'livre') makeBook(true);
  else if (visual === 'coupe') makeCup();
  const resize = () => {
    const width = canvas.clientWidth || innerWidth;
    const height = canvas.clientHeight || innerHeight;
    camera.aspect = width / height;
    camera.position.z = visual === 'livre' ? Math.max(2.65, 5.34 / camera.aspect) : Math.max(4, 4.15 / Math.min(1, camera.aspect));
    if (visual === 'podium') {
      camera.position.y = 2.3;
      camera.position.z = 4.9;
      camera.lookAt(0,0,0);
    }
    if (visual === 'studio-floor') {
      camera.position.set(.13,3.4,Math.max(4.8,9.2/camera.aspect));
      camera.lookAt(0,-.22,0);
    }
    if (visual === 'studio-book') {
      camera.position.set(.42,2.4,Math.max(2.8,5.7/camera.aspect));
      camera.lookAt(0,-.07,0);
    }
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    renderer.render(scene, camera);
  };
  addEventListener('resize', resize);
  resize();
  window.__captureArt = () => { medal.rotation.set(0,0,0); resize(); return canvas.toDataURL('image/png'); };
  function frame(now) {
    const elapsed = (now - started) / 1000;
    if (phase === 'playing' && elapsed >= (GAME.rules.duration || 4)) phase = 'won';
    if (!reduced) {
      medal.rotation.y = phase === 'playing' ? Math.sin(elapsed * 1.9) * 0.55 * Math.max(0, 1 - elapsed / 5) : 0;
      medal.rotation.x = phase === 'playing' ? -0.08 * Math.sin(elapsed * 2) : 0;
      renderer.render(scene, camera);
    }
    if (!embedded || phase !== 'won') requestAnimationFrame(frame);
    else renderer.render(scene, camera);
  }
  requestAnimationFrame(frame);
})();
