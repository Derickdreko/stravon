/* 3D hero + "try your logo" studio. Needs three.min.js and textures.js. */
(function(){
"use strict";
var GOLD = 0xd4af6a;
var still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function loadTex(src){
  var t = new THREE.TextureLoader().load(src);
  t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
  return t;
}

/* Renderer bound to a box; draws only while the box is on screen. */
function stage(box, fov, frame){
  var renderer;
  try { renderer = new THREE.WebGLRenderer({antialias:true, alpha:true}); }
  catch(e){ return null; }
  renderer.outputEncoding = THREE.sRGBEncoding;
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  box.appendChild(renderer.domElement);
  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(fov, 1, .1, 100);
  var s = {scene:scene, camera:camera, canvas:renderer.domElement, fit:null};
  function resize(){
    var w = box.clientWidth, h = box.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    if (s.fit) s.fit(camera.aspect);
    camera.updateProjectionMatrix();
  }
  if ("ResizeObserver" in window) new ResizeObserver(resize).observe(box);
  window.addEventListener("resize", resize);
  var visible = true, last = 0;
  if ("IntersectionObserver" in window)
    new IntersectionObserver(function(e){ visible = e[0].isIntersecting; }).observe(box);
  function loop(t){
    requestAnimationFrame(loop);
    var dt = Math.min((t - last) / 1000, .05); last = t;
    if (!visible) return;
    frame(dt, t / 1000);
    renderer.render(scene, camera);
  }
  s.start = function(){ resize(); requestAnimationFrame(loop); };
  return s;
}

/* Drag to spin, with a little momentum. Vertical swipes still scroll the page. */
function spinner(el, idleSpeed){
  var st = {angle:0, tilt:0, vel:0}, down = false, x = 0, y = 0;
  el.style.touchAction = "pan-y";
  el.addEventListener("pointerdown", function(e){ down = true; x = e.clientX; y = e.clientY; el.setPointerCapture(e.pointerId); });
  el.addEventListener("pointermove", function(e){
    if (!down) return;
    var dx = e.clientX - x, dy = e.clientY - y; x = e.clientX; y = e.clientY;
    st.angle += dx * .008; st.vel = dx * .25;
    st.tilt = Math.max(-.5, Math.min(.5, st.tilt + dy * .005));
  });
  ["pointerup","pointercancel"].forEach(function(n){ el.addEventListener(n, function(){ down = false; }); });
  st.nudge = function(a){ st.angle += a; };
  st.step = function(dt){
    if (down) return;
    st.angle += (st.vel + (still ? 0 : idleSpeed)) * dt;
    st.vel *= Math.pow(.08, dt);
  };
  return st;
}

/* ================= HERO ================= */
function hero(){
  var box = document.getElementById("heroStage");
  if (!box) return;
  var ring = new THREE.Group(), emblem = new THREE.Group(), cards = [], spin, px = 0;
  var s = stage(box, 34, function(dt, t){
    spin.step(dt);
    ring.rotation.y = spin.angle;
    emblem.rotation.y = (still ? -.3 : Math.sin(t * .6) * .55) + px * .35;
    emblem.position.y = .85 + (still ? 0 : Math.sin(t * 1.1) * .07);
    cards.forEach(function(c){
      /* cards at the back fade into the dark */
      var front = (Math.cos(c.userData.a + spin.angle) + 1) / 2;
      c.userData.mat.color.setScalar(.22 + .78 * front);
    });
  });
  if (!s) return;
  spin = spinner(s.canvas, .22);

  var mark = loadTex(TEX.mark);
  var img = new Image();
  img.onload = function(){
    var w = 2.5, h = w * img.height / img.width;
    var geo = new THREE.PlaneGeometry(w, h);
    for (var i = 0; i < 28; i++){                      /* stacked slices = solid gold S */
      var edge = i < 27;
      var m = new THREE.MeshBasicMaterial({map:mark, alphaTest:.5, side:THREE.DoubleSide,
        color: edge ? new THREE.Color().setHSL(.1, .7, .2 + i * .008).convertSRGBToLinear() : 0xffffff});
      var p = new THREE.Mesh(geo, m); p.position.z = (i - 14) * .011; emblem.add(p);
    }
  };
  img.src = TEX.mark;

  var R = 3.35, n = TEX.ring.length;
  var cardGeo = new THREE.PlaneGeometry(1.42, 1.42);
  var rimGeo = new THREE.PlaneGeometry(1.50, 1.50);
  TEX.ring.forEach(function(src, i){
    var a = i / n * Math.PI * 2, g = new THREE.Group();
    var mat = new THREE.MeshBasicMaterial({map:loadTex(src)});
    var face = new THREE.Mesh(cardGeo, mat); face.position.z = .006; g.add(face);
    g.add(new THREE.Mesh(rimGeo, new THREE.MeshBasicMaterial({color:lin(GOLD), side:THREE.DoubleSide})));
    var back = new THREE.Mesh(cardGeo, mat);
    back.rotation.y = Math.PI; back.position.z = -.006; g.add(back);
    g.position.set(Math.sin(a) * R, 0, Math.cos(a) * R);
    g.rotation.y = a;
    g.userData = {a:a, mat:mat};
    ring.add(g); cards.push(g);
  });
  ring.position.y = -.75;

  var floor = new THREE.Mesh(new THREE.TorusGeometry(R, .012, 8, 160), new THREE.MeshBasicMaterial({color:lin(GOLD), transparent:true, opacity:.55}));
  floor.rotation.x = Math.PI / 2; floor.position.y = -1.62;

  var tilt = new THREE.Group();
  tilt.add(ring, floor, emblem);
  tilt.rotation.z = -.07;
  s.scene.add(tilt);

  s.fit = function(aspect){
    var d = Math.max(12.2, 13.6 / aspect);
    s.camera.position.set(0, d * .22, d);
    s.camera.lookAt(0, -.15, 0);
  };
  window.addEventListener("pointermove", function(e){ px = still ? 0 : e.clientX / innerWidth - .5; });
  box.classList.add("ready");
  document.querySelector(".hero").classList.add("has-3d");
  s.start();
}

/* ================= STUDIO ================= */
/* hex colours are sRGB; the renderer works in linear light */
function lin(c){ return new THREE.Color(c).convertSRGBToLinear(); }
function cloth(c){ return new THREE.MeshStandardMaterial({color:lin(c), roughness:.92, metalness:0}); }
function gloss(c){ return new THREE.MeshStandardMaterial({color:lin(c), roughness:.32, metalness:.08}); }
function mesh(geo, mat, x, y, z){ var m = new THREE.Mesh(geo, mat); m.position.set(x||0, y||0, z||0); return m; }

function extrude(shape, depth, bevel){
  var g = new THREE.ExtrudeGeometry(shape, {depth:depth, bevelEnabled:true, bevelThickness:bevel, bevelSize:bevel, bevelSegments:5, curveSegments:32});
  g.translate(0, 0, -depth / 2);
  return g;
}
function path(start, cmds){
  var s = new THREE.Shape(); s.moveTo(start[0], start[1]);
  cmds.forEach(function(c){
    if (c.length === 2) s.lineTo(c[0], c[1]);
    else s.quadraticCurveTo(c[0], c[1], c[2], c[3]);
  });
  return s;
}
function tube(points, r, mat){
  var curve = new THREE.CatmullRomCurve3(points.map(function(p){ return new THREE.Vector3(p[0], p[1], p[2]); }));
  return new THREE.Mesh(new THREE.TubeGeometry(curve, 48, r, 10, false), mat);
}

/* Each builder returns {group, decal(map) meshes, aspect} */
var PRODUCTS = {
  tshirt: function(color){
    var g = new THREE.Group(), m = cloth(color);
    g.add(mesh(extrude(path([-.45,1.45], [[0,1.08,.45,1.45], [1.05,1.25], [1.85,.55], [1.4,.02], [.98,.38], [.92,-.4,1.0,-1.5], [0,-1.62,-1.0,-1.5], [-.92,-.4,-.98,.38], [-1.4,.02], [-1.85,.55], [-1.05,1.25]]), .22, .09), m));
    [.21,-.21].forEach(function(z){ g.add(tube([[-.45,1.47,z],[-.23,1.29,z],[0,1.23,z],[.23,1.29,z],[.45,1.47,z]], .045, m)); });
    return {group:g, w:1.35, h:1.2, place:function(mat){
      var geo = new THREE.PlaneGeometry(1.35, 1.2);
      var f = mesh(geo, mat, 0, .15, .205), b = mesh(geo, mat, 0, .15, -.205); b.rotation.y = Math.PI;
      g.add(f, b);
    }};
  },
  hoodie: function(color){
    var g = new THREE.Group(), m = cloth(color);
    g.add(mesh(extrude(path([-.5,1.15], [[0,.72,.5,1.15], [1.05,.98], [1.55,.6,1.95,-1.05], [1.45,-1.18], [1.02,.15], [.98,-1.5], [0,-1.58,-.98,-1.5], [-1.02,.15], [-1.45,-1.18], [-1.95,-1.05], [-1.55,.6,-1.05,.98]]), .3, .11), m));
    var hood = mesh(new THREE.SphereGeometry(.6, 40, 24), m, 0, 1.38, -.18); hood.scale.set(1, 1.05, .62); g.add(hood);
    g.add(tube([[-.5,1.17,.25],[-.45,1.65,.18],[0,1.92,.12],[.45,1.65,.18],[.5,1.17,.25],[0,.93,.3],[-.5,1.17,.25]], .09, m));
    g.add(mesh(extrude(path([-.62,-.72], [[.62,-.72], [.78,-1.28], [-.78,-1.28]]), .06, .03), m, 0, 0, .28));
    var cord = cloth(color === 0xf3f1ea ? 0x8a867c : 0xece7da);
    [-.17,.17].forEach(function(x){ g.add(tube([[x,.98,.3],[x*1.2,.65,.32],[x*1.25,.36,.3]], .022, cord)); });
    g.position.y = -.12;
    return {group:g, w:1.15, h:.82, place:function(mat){
      var f = mesh(new THREE.PlaneGeometry(1.15, .82), mat, 0, -.1, .272); g.add(f);
    }};
  },
  cap: function(color){
    var g = new THREE.Group(), m = cloth(color);
    g.add(mesh(new THREE.SphereGeometry(1.2, 64, 32, 0, Math.PI*2, 0, Math.PI/2), m));
    var inner = cloth(0x14130f); inner.side = THREE.DoubleSide;
    var base = mesh(new THREE.CircleGeometry(1.19, 64), inner, 0, .01, 0); base.rotation.x = Math.PI/2; g.add(base);
    var brim = new THREE.Shape();
    brim.moveTo(-1.08, .45); brim.bezierCurveTo(-1.15, 2.35, 1.15, 2.35, 1.08, .45); brim.quadraticCurveTo(0, 1.45, -1.08, .45);
    var bg = new THREE.ExtrudeGeometry(brim, {depth:.06, bevelEnabled:true, bevelThickness:.02, bevelSize:.02, curveSegments:48});
    bg.rotateX(Math.PI/2);
    var p = bg.attributes.position;
    for (var i = 0; i < p.count; i++) p.setY(i, p.getY(i) - p.getX(i)*p.getX(i)*.2);
    bg.computeVertexNormals();
    g.add(mesh(bg, m, 0, .08, 0));
    var button = mesh(new THREE.SphereGeometry(.11, 20, 12), m, 0, 1.2, 0); button.scale.y = .55; g.add(button);
    g.position.y = -.4; g.rotation.x = .24; g.scale.setScalar(1.12);
    return {group:g, w:1.5, h:.78, place:function(mat){
      var span = 1.3;
      g.add(mesh(new THREE.SphereGeometry(1.212, 48, 24, Math.PI/2 - span/2, span, .62, .66), mat));
    }};
  },
  mug: function(color){
    var g = new THREE.Group(), m = gloss(color); m.side = THREE.DoubleSide;
    var pts = [[0,-1.1],[.88,-1.1],[.95,-1.03],[.95,1.08],[.91,1.12],[.86,1.08],[.86,-.96],[0,-.96]].map(function(p){ return new THREE.Vector2(p[0], p[1]); });
    g.add(mesh(new THREE.LatheGeometry(pts, 80), m));
    var h = mesh(new THREE.TorusGeometry(.6, .13, 20, 48, Math.PI), m, .93, 0, 0); h.rotation.z = -Math.PI/2; g.add(h);
    return {group:g, w:1.9, h:1.45, place:function(mat){
      var a = 1.9/.955;
      g.add(mesh(new THREE.CylinderGeometry(.955, .955, 1.45, 64, 1, true, -a/2, a), mat));
    }};
  },
  bottle: function(color){
    var g = new THREE.Group();
    var pts = [[0,-1.6],[.6,-1.6],[.68,-1.5],[.68,.75],[.62,.98],[.36,1.2],[.34,1.34],[0,1.34]].map(function(p){ return new THREE.Vector2(p[0], p[1]); });
    g.add(mesh(new THREE.LatheGeometry(pts, 80), gloss(color)));
    var steel = new THREE.MeshStandardMaterial({color:0xb9b6ae, roughness:.3, metalness:.55});
    g.add(mesh(new THREE.CylinderGeometry(.38, .38, .34, 48), steel, 0, 1.5, 0));
    return {group:g, w:1.15, h:1.35, place:function(mat){
      var a = 1.15/.685;
      g.add(mesh(new THREE.CylinderGeometry(.685, .685, 1.35, 64, 1, true, -a/2, a), mat, 0, -.4, 0));
    }};
  },
  card: function(color){
    var g = new THREE.Group(), w = 1.65, h = 1.0, r = .09;
    var sh = path([-w+r,-h], [[w-r,-h], [w,-h,w,-h+r], [w,h-r], [w,h,w-r,h], [-w+r,h], [-w,h,-w,h-r], [-w,-h+r], [-w,-h,-w+r,-h]]);
    g.add(mesh(extrude(sh, .045, .008), gloss(color)));
    g.rotation.x = -.08;
    return {group:g, w:2.7, h:1.6, place:function(mat){
      var geo = new THREE.PlaneGeometry(2.7, 1.6);
      var f = mesh(geo, mat, 0, 0, .033), b = mesh(geo, mat, 0, 0, -.033); b.rotation.y = Math.PI; g.add(f, b);
    }};
  }
};

function studio(){
  var box = document.getElementById("studioStage");
  if (!box) return;
  var holder = new THREE.Group(), current = null, spin;
  var state = {product:"tshirt", color:0x151412, art:null, text:"", size:1};
  var s = stage(box, 34, function(dt){
    spin.step(dt);
    holder.rotation.y = spin.angle;
    holder.rotation.x = spin.tilt;
  });
  if (!s){ document.getElementById("studio").hidden = true; return; }
  spin = spinner(s.canvas, .35);
  spin.angle = -.35;

  s.scene.add(new THREE.HemisphereLight(0xffffff, 0x8d826c, .78));
  var key = new THREE.DirectionalLight(0xffffff, .4); key.position.set(3, 4, 5); s.scene.add(key);
  var rim = new THREE.DirectionalLight(0xffe2ab, .35); rim.position.set(-4, 2, -4); s.scene.add(rim);
  s.scene.add(holder);
  s.fit = function(aspect){ s.camera.position.set(0, .2, Math.max(7.6, 7.2 / aspect)); s.camera.lookAt(0, 0, 0); };

  var defaultArt = new Image();
  defaultArt.onload = function(){ build(); };
  defaultArt.src = TEX.logo;

  function artwork(w, h){
    var c = document.createElement("canvas"); c.width = 1024; c.height = Math.round(1024 * h / w);
    var x = c.getContext("2d");
    var img = state.art || (defaultArt.complete && defaultArt.naturalWidth ? defaultArt : null);
    var textH = state.text ? c.height * .2 : 0;
    if (img){
      var bw = c.width * .92 * state.size, bh = (c.height - textH) * .92 * state.size;
      var k = Math.min(bw / img.width, bh / img.height);
      x.drawImage(img, (c.width - img.width*k)/2, (c.height - textH - img.height*k)/2, img.width*k, img.height*k);
    }
    if (state.text){
      var fs = textH * .72;
      do { x.font = "700 " + fs + "px 'DM Sans', Arial, sans-serif"; fs -= 2; } while (x.measureText(state.text).width > c.width * .94 && fs > 12);
      var light = ((state.color>>16 & 255)*.3 + (state.color>>8 & 255)*.59 + (state.color & 255)*.11) > 140;
      x.fillStyle = light ? "#1c1a15" : "#f4f2ec";
      x.textAlign = "center"; x.textBaseline = "middle";
      x.fillText(state.text, c.width/2, c.height - textH/2);
    }
    var t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return t;
  }

  function dispose(obj){
    obj.traverse(function(o){
      if (o.geometry) o.geometry.dispose();
      if (o.material){ if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
    });
  }
  function build(){
    if (current){ holder.remove(current); dispose(current); }
    var p = PRODUCTS[state.product](state.color);
    p.place(new THREE.MeshStandardMaterial({map:artwork(p.w, p.h), transparent:true, roughness:.75,
      polygonOffset:true, polygonOffsetFactor:-2}));
    current = p.group; holder.add(current);
  }

  function press(group, btn){
    group.querySelectorAll("button").forEach(function(b){ b.setAttribute("aria-pressed", String(b === btn)); });
  }
  var products = document.getElementById("studioProducts");
  products.addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    state.product = b.dataset.item; press(products, b); spin.angle = -.35; spin.tilt = 0; build();
  });
  var colors = document.getElementById("studioColors");
  colors.addEventListener("click", function(e){
    var b = e.target.closest("button"); if (!b) return;
    state.color = parseInt(b.dataset.color, 16); press(colors, b); build();
  });
  var note = document.getElementById("studioNote");
  document.getElementById("studioFile").addEventListener("change", function(){
    var file = this.files[0]; if (!file) return;
    var url = URL.createObjectURL(file), img = new Image();
    img.onload = function(){ state.art = img; build(); URL.revokeObjectURL(url); note.textContent = file.name + " is on the product. It stays on your device."; };
    img.onerror = function(){ URL.revokeObjectURL(url); note.textContent = "That file can't be previewed. Choose a PNG or JPG."; };
    img.src = url;
  });
  var timer;
  document.getElementById("studioText").addEventListener("input", function(){
    state.text = this.value.trim(); clearTimeout(timer); timer = setTimeout(build, 120);
  });
  document.getElementById("studioSize").addEventListener("input", function(){ state.size = this.value / 100; build(); });
  document.getElementById("studioLeft").addEventListener("click", function(){ spin.nudge(-.8); });
  document.getElementById("studioRight").addEventListener("click", function(){ spin.nudge(.8); });
  document.getElementById("studioQuote").addEventListener("click", function(){
    var p = products.querySelector('[aria-pressed="true"]').textContent.trim();
    var c = colors.querySelector('[aria-pressed="true"]').getAttribute("aria-label");
    var info = document.getElementById("q-info");
    info.value = "From the 3D studio: " + p + " in " + c + (state.text ? ', text "' + state.text + '"' : "") + ".";
  });
  s.start();
}

/* ============ Card tilt (mouse only) ============ */
function tiltCards(){
  if (still || !window.matchMedia("(hover:hover) and (pointer:fine)").matches) return;
  document.querySelectorAll(".service-card,.product-card,.masonry-item,.stat-card,.step-card").forEach(function(el){
    el.classList.add("tilt");
    el.addEventListener("pointermove", function(e){
      var r = el.getBoundingClientRect();
      var x = (e.clientX - r.left)/r.width - .5, y = (e.clientY - r.top)/r.height - .5;
      el.style.transform = "perspective(800px) rotateX(" + (-y*9) + "deg) rotateY(" + (x*11) + "deg) translateY(-4px)";
    });
    el.addEventListener("pointerleave", function(){ el.style.transform = ""; });
  });
}

document.addEventListener("DOMContentLoaded", function(){
  tiltCards();
  if (!window.THREE || !window.TEX) return;
  hero();
  studio();
});
})();
