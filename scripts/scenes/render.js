// A small path tracer for chess still lifes: Staunton pieces turned from
// profiles, set on a wooden board from a FEN, lit by a window. It runs on the
// GPU of the machine that builds the art; the app only ships the images.
//   ?scene=start&all=1&spp=480&w=1600&h=900&save=1
// Add &day=1 for the same still lifes in a bright room, saved as <name>-day.

/* ---------- Scenes: real positions, a camera and a light ---------- */
// Coordinates are squares: a1 is the corner at x 0, z 0; ranks run to z -8.
// The subject stands to the right, so a screen can set its words on the left.
export const SCENES = {
  // Before the first move, along White's back rank.
  start: {
    fen: "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR",
    cam: [10.6, 1.2, 1.9], at: [4.4, 0.8, -0.35], fov: 27, focus: [5.8, -0.5], lens: 0.055,
  },
  // Ruy Lopez, White has just castled.
  opening: {
    fen: "r1bqkb1r/1ppp1ppp/p1n2n2/4p3/B3P3/5N2/PPPP1PPP/RNBQ1RK1",
    cam: [9.9, 1.45, 0.7], at: [3.2, 0.6, -3.0], fov: 27, focus: [5.6, -2.0], lens: 0.05,
  },
  // Philidor's smothered mate, the queen about to be given up on g8.
  tactic: {
    fen: "5r1k/6pp/7N/8/2Q5/8/5PPP/6K1",
    cam: [10.2, 1.2, -2.6], at: [5.9, 0.72, -6.4], fov: 27, focus: [7.5, -5.5], lens: 0.05, key: -70, rim: 100,
  },
  // Lucena: White will build the bridge.
  endgame: {
    fen: "1K1k4/1P6/8/8/8/8/r7/2R5",
    cam: [6.6, 1.2, -3.0], at: [0.9, 0.75, -6.6], fov: 28, focus: [1.6, -7.0], lens: 0.045,
  },
  // Kings and queens still on: the game to look back at.
  review: {
    fen: "8/8/8/3kq3/8/3QK3/8/8",
    cam: [8.3, 1.2, -0.1], at: [2.6, 0.85, -3.3], fov: 27, focus: [4.4, -2.5], lens: 0.045,
  },
  // A knight on its outpost.
  outpost: {
    fen: "r2q1rk1/pp3ppp/3p4/3N4/8/8/PPP2PPP/R2Q1RK1",
    cam: [6.4, 1.2, -1.6], at: [2.5, 0.72, -4.4], fov: 25, focus: [3.5, -4.5], lens: 0.06,
  },
};
const LIGHT = { exp: 0.62, fill: 0.03, key: -100, up: 31, rim: 60 };
// The bright room: its backdrop is the paper of the light mode, so the picture
// has no edge there. Aims for #f7f7f4 (--color-paper) once saved as WebP, which
// lands about one step brighter than what is drawn.
const PAPER = [246, 247, 243];
const DAY = { exp: 0.62, up: 42, sun: 0.82, sky: 0.7 };

/* ---------- Profiles (radius, height) ---------- */
const lerp = (a, b, t) => a + (b - a) * t;
class Path {
  constructor(x, y) { this.pts = [[x, y]]; }
  get last() { return this.pts[this.pts.length - 1]; }
  L(x, y) { this.pts.push([x, y]); return this; }
  C(a, b, c, d, x, y) {
    const [x0, y0] = this.last;
    for (let i = 1; i <= 14; i++) {
      const t = i / 14, u = 1 - t;
      this.pts.push([
        u * u * u * x0 + 3 * u * u * t * a + 3 * u * t * t * c + t * t * t * x,
        u * u * u * y0 + 3 * u * u * t * b + 3 * u * t * t * d + t * t * t * y,
      ]);
    }
    return this;
  }
  // A round bead between two heights, bulging to radius r.
  bead(r, y1) {
    const [x0, y0] = this.last;
    return this.C(r + (r - x0) * 0.33, y0, r + (r - x0) * 0.33, y1, x0, y1);
  }
  ball(cy, r, topX = 0) {
    const from = Math.atan2(this.last[1] - cy, this.last[0]);
    const to = Math.acos(topX / r);
    for (let i = 1; i <= 24; i++) {
      const a = lerp(from, to, i / 24);
      this.L(r * Math.cos(a), cy + r * Math.sin(a));
    }
    return this;
  }
}
const base = (R, stem, top) =>
  new Path(0, 0)
    .L(R - 0.012, 0).C(R, 0, R, 0.004, R, 0.014).L(R, 0.05)
    .C(R, 0.066, R - 0.006, 0.072, R - 0.02, 0.074).L(R - 0.03, 0.078)
    .C(R + 0.004, 0.09, R - 0.004, 0.15, R - 0.055, 0.172)
    .L(R - 0.07, 0.178).L(R - 0.07, 0.19)
    .C(R - 0.13, 0.215, stem + 0.012, 0.32, stem, top);

const PROFILES = [
  // pawn
  base(0.265, 0.082, 0.45).L(0.088, 0.455).bead(0.172, 0.505).L(0.084, 0.525).ball(0.655, 0.152),
  // knight pedestal
  base(0.3, 0.2, 0.25).C(0.19, 0.27, 0.12, 0.29, 0, 0.29),
  // bishop
  base(0.3, 0.085, 0.67).L(0.092, 0.675).bead(0.185, 0.722).L(0.1, 0.728).bead(0.148, 0.765).L(0.088, 0.785)
    .C(0.2, 0.86, 0.175, 0.99, 0.034, 1.128).ball(1.158, 0.04),
  // rook
  base(0.315, 0.142, 0.6).L(0.15, 0.605).bead(0.212, 0.65).L(0.152, 0.665)
    .C(0.158, 0.73, 0.215, 0.735, 0.224, 0.775).L(0.224, 0.93).C(0.224, 0.94, 0.222, 0.942, 0.214, 0.942)
    .L(0.168, 0.942).L(0.158, 0.93).L(0.152, 0.872).C(0.1, 0.885, 0.05, 0.888, 0, 0.888),
  // queen
  base(0.335, 0.096, 0.88).L(0.104, 0.885).bead(0.205, 0.932).L(0.112, 0.94).bead(0.16, 0.975).L(0.1, 0.99)
    .C(0.112, 1.12, 0.15, 1.2, 0.214, 1.302).C(0.218, 1.31, 0.212, 1.316, 0.204, 1.314)
    .C(0.18, 1.3, 0.172, 1.292, 0.158, 1.296).C(0.13, 1.34, 0.08, 1.356, 0.038, 1.362).ball(1.398, 0.05),
  // king
  base(0.35, 0.108, 0.94).L(0.116, 0.945).bead(0.218, 0.995).L(0.124, 1.004).bead(0.172, 1.04).L(0.112, 1.056)
    .C(0.12, 1.17, 0.15, 1.27, 0.204, 1.36).C(0.214, 1.378, 0.206, 1.39, 0.19, 1.392)
    .C(0.14, 1.41, 0.09, 1.44, 0.05, 1.458).L(0.04, 1.47).L(0, 1.472),
];

// The knight's head from the side, facing +x.
const KNIGHT = [
  [-0.2, 0.2], [-0.235, 0.32], [-0.262, 0.5], [-0.24, 0.7], [-0.18, 0.88], [-0.09, 1.0], [-0.02, 1.045],
  [0.0, 1.09], [0.022, 1.15], [0.05, 1.09], [0.07, 1.03], [0.12, 0.98], [0.165, 0.9], [0.215, 0.81],
  [0.27, 0.735], [0.3, 0.685], [0.292, 0.635], [0.255, 0.605], [0.215, 0.61], [0.175, 0.64], [0.13, 0.645],
  [0.085, 0.615], [0.055, 0.56], [0.055, 0.5], [0.09, 0.42], [0.15, 0.33], [0.19, 0.26], [0.2, 0.2],
];
const smooth = (pts) => {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const [p0, p1, p2, p3] = [-1, 0, 1, 2].map((k) => pts[(i + k + n) % n]);
    for (let j = 0; j < 8; j++) {
      const t = j / 8;
      out.push([0, 1].map((a) =>
        0.5 * (2 * p1[a] + (p2[a] - p0[a]) * t + (2 * p0[a] - 5 * p1[a] + 4 * p2[a] - p3[a]) * t * t +
          (3 * p1[a] - p0[a] - 3 * p2[a] + p3[a]) * t * t * t)));
    }
  }
  return out;
};

const TW = 160, TH = 480, YMAX = 1.8;
const signedDistance = (poly, px, py) => {
  let best = Infinity, inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, ay] = poly[j], [bx, by] = poly[i];
    const ex = bx - ax, ey = by - ay, wx = px - ax, wy = py - ay;
    const t = Math.max(0, Math.min(1, (wx * ex + wy * ey) / (ex * ex + ey * ey || 1)));
    const dx = wx - ex * t, dy = wy - ey * t;
    best = Math.min(best, dx * dx + dy * dy);
    if (ay > py !== by > py && px < ((bx - ax) * (py - ay)) / (by - ay) + ax) inside = !inside;
  }
  return (inside ? -1 : 1) * Math.sqrt(best);
};
const bake = () => {
  const data = new Float32Array(TW * TH * 7);
  const layers = PROFILES.map((p) => {
    // Mirrored, so the axis is inside the shape and not an edge of it.
    const right = p.pts;
    return right.concat(right.slice().reverse().map(([x, y]) => [-x, y]));
  });
  layers.push(smooth(KNIGHT));
  layers.forEach((poly, l) => {
    for (let y = 0; y < TH; y++)
      for (let x = 0; x < TW; x++) {
        const u = (x + 0.5) / TW, v = (y + 0.5) / TH;
        data[l * TW * TH + y * TW + x] = signedDistance(poly, l === 6 ? u - 0.5 : u * 0.5, v * YMAX);
      }
  });
  return data;
};

/* ---------- The shader ---------- */
const VERT = `#version 300 es
void main(){ vec2 p = vec2((gl_VertexID<<1)&2, gl_VertexID&2); gl_Position = vec4(p*2.-1.,0,1); }`;

const TRACE = `#version 300 es
precision highp float; precision highp int; precision highp sampler2DArray;
uniform sampler2DArray uProf; uniform sampler2D uAcc;
uniform int uSquares[64]; uniform vec2 uRes; uniform int uFrame;
uniform vec3 uCam, uAt; uniform float uFov, uFocus, uLens;
out vec4 o;
uint seed;
float rnd(){ seed = seed*747796405u+2891336453u; uint w=((seed>>((seed>>28u)+4u))^seed)*277803737u; return float((w>>22u)^w)/4294967296.; }
float hash(vec3 p){ p=fract(p*.3183099+.1); p*=17.; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float noise(vec3 x){ vec3 i=floor(x),f=fract(x); f=f*f*(3.-2.*f);
  return mix(mix(mix(hash(i),hash(i+vec3(1,0,0)),f.x),mix(hash(i+vec3(0,1,0)),hash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(hash(i+vec3(0,0,1)),hash(i+vec3(1,0,1)),f.x),mix(hash(i+vec3(0,1,1)),hash(i+vec3(1,1,1)),f.x),f.y),f.z); }
float prof(int l, vec2 p){ vec2 lo = l==6?vec2(-.497,.002):vec2(.002,.002), hi=vec2(.497,1.797);
  vec2 q=clamp(p,lo,hi); vec2 uv=l==6?vec2(q.x+.5,q.y/1.8):vec2(q.x/.5,q.y/1.8);
  return texture(uProf,vec3(uv,float(l))).r + length(p-q); }
float smin(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return min(a,b)-h*h*k*.25; }
float smax(float a,float b,float k){ return -smin(-a,-b,k); }
float box(vec3 p, vec3 b, float r){ vec3 q=abs(p)-b+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float sector(inout vec3 q, float n){ float a=atan(q.z,q.x), s=6.2831853/n; a=mod(a+s*.5,s)-s*.5; float r=length(q.xz); q.x=r*cos(a); q.z=r*sin(a); return r; }

float knight(vec3 q){
  float s = prof(6,q.xy);
  float head = smoothstep(.55,.95,q.y), muzzle = smoothstep(.12,.3,q.x)*head;
  float w = mix(.185,.125,smoothstep(.25,.8,q.y)) - .035*muzzle;
  float back = smoothstep(.02,-.12,q.x);
  // The mane: carved locks running down the neck.
  float lock = sin((atan(q.y-.55,q.x-.12))*34. + abs(q.z)*16.);
  s += .006*lock*back*smoothstep(-.12,-.02,s)*smoothstep(.3,.45,q.y);
  float z = abs(q.z);
  float k = .1;
  vec2 e = vec2(s+k, z-w+k);
  float d = min(max(e.x,e.y),0.)+length(max(e,0.))-k;
  // Cheek, brow, eye, nostril and the line of the mouth.
  d = smin(d, length((vec3(q.x,q.y,z)-vec3(.085,.755,.058))*vec3(1,1,1.25))-.082, .05);
  d = smin(d, length((vec3(q.x,q.y,z)-vec3(.115,.915,.07))*vec3(.8,1.3,1.))-.034, .04);
  d = smax(d, -(length(vec3(q.x,q.y,z)-vec3(.128,.882,.112))-.021), .012);
  d = smin(d, length(vec3(q.x,q.y,z)-vec3(.127,.881,.094))-.017, .004);
  d = smax(d, -(length((vec3(q.x,q.y,z)-vec3(.268,.69,.08))*vec3(1,1.4,1))-.014), .012);
  vec2 m = vec2(q.x,q.y)-vec2(.2,.655); float t=clamp(dot(m,vec2(.095,.005))/.00905,0.,1.);
  d = smax(d, -(length(m-t*vec2(.095,.005))-.0055), .01);
  d = smax(d, -(length(vec2(z-.0,(q.x-.022)))-.012+max(0.,1.07-q.y)), .01);
  return d;
}
float piece(int t, vec3 q){
  float r = length(q.xz);
  float bound = max(r-.38, q.y-1.72);
  if (bound > .12) return bound;
  if (t==1) return prof(0,vec2(r,q.y));
  if (t==2) return smin(prof(1,vec2(r,q.y)), knight(q), .03);
  if (t==3) { float d=prof(2,vec2(r,q.y)); vec3 s=q-vec3(.06,.985,0); float c=.82,n=.57; vec2 u=vec2(s.x*c+s.y*n, -s.x*n+s.y*c);
    return smax(d,-max(abs(u.y)-.011, -u.x-.03), .008); }
  if (t==4) { float d=prof(3,vec2(r,q.y)); vec3 s=q; sector(s,6.); return smax(d,-box(s-vec3(.2,.95,0),vec3(.12,.062,.034),.006),.008); }
  if (t==5) { float d=prof(4,vec2(r,q.y)); vec3 s=q; sector(s,9.); return smax(d,-(length((s-vec3(.215,1.335,0))*vec3(.6,1.,1.))-.046),.012); }
  float d=prof(5,vec2(r,q.y)); vec3 s=q-vec3(0,1.56,0);
  float flare=.022+.55*max(0.,max(abs(s.y)-.02,abs(s.x)-.02))*.35;
  float cross=min(box(s,vec3(flare,.1,.024),.007), box(s-vec3(0,.012,0),vec3(.078,flare,.024),.007));
  return smin(d,cross,.018);
}
const float FRAME=.62;
float board(vec3 p){ return box(p-vec3(4,-.13,-4),vec3(4.+FRAME,.13,4.+FRAME),.03); }
// x distance, y material: 1 white piece, 2 black piece, 3 board, 4 table
vec2 map(vec3 p){
  vec2 res = vec2(board(p),3.);
  float ground = p.y+.3; if (ground<res.x) res=vec2(ground,4.);
  if (p.y>1.85) { res.x=min(res.x,p.y-1.72); return res; }
  vec2 cell=floor(vec2(p.x,-p.z));
  float edge=1.;
  for(int j=-1;j<=1;j++) for(int i=-1;i<=1;i++){
    vec2 c=cell+vec2(i,j); if(c.x<0.||c.y<0.||c.x>7.||c.y>7.) continue;
    int v=uSquares[int(c.y)*8+int(c.x)]; if(v==0) continue;
    vec3 q=p-vec3(c.x+.5,0,-c.y-.5); bool black=v>8; int t=black?v-8:v;
    float a = (hash(vec3(c,3.))-.5)*.5 + (t==2 ? (black?-1.:1.)*1.5707963+(c.x<4.?-.35:.35) : 0.);
    if (t==6||t==5||t==4) a=(hash(vec3(c,3.))-.5)*.35;
    float cs=cos(a),sn=sin(a); q.xz=mat2(cs,-sn,sn,cs)*q.xz;
    q.xz += (vec2(hash(vec3(c,1.)),hash(vec3(c,2.)))-.5)*.05;
    float d=piece(t,q); if(d<res.x) res=vec2(d,black?2.:1.);
  }
  res.x=min(res.x,edge); return res;
}
// The loop keeps the compiler from pasting map() in four times.
vec3 normal(vec3 p){ vec3 n=vec3(0); for(int i=min(uFrame,0);i<4;i++){ vec3 e=.5773*(2.*vec3((((i+3)>>1)&1),((i>>1)&1),(i&1))-1.); n+=e*map(p+e*.0012).x; } return normalize(n); }
float march(vec3 ro, vec3 rd, float far, out float m){
  float t=.002; m=0.;
  for(int i=0;i<180;i++){ vec2 h=map(ro+rd*t); if(h.x<.0006+.00012*t){ m=h.y; return t; } t+=h.x*.82; if(t>far) break; }
  return -1.;
}
/* The room: a tall window on one side, a thin warm strip behind the other, near dark elsewhere. */
uniform vec3 uKey, uRim, uBack; uniform float uFill, uDay, uSun, uSky;
vec3 kx,ky,kz;
float window_(vec3 d){ float z=dot(d,kz); if(z<=0.) return 0.; vec2 u=vec2(dot(d,kx),dot(d,ky))/z;
  if(abs(u.x)>.42||abs(u.y)>.62) return 0.;
  vec2 g=abs(vec2(fract((u.x+.42)/.42)-.5,fract((u.y+.62)/.4133)-.5)); return (g.x>.47||g.y>.47)?.12:1.; }
vec3 room(vec3 d){
  if(uDay>.5) return mix(vec3(.80,.79,.76),vec3(1.,1.,.99),smoothstep(-.1,.8,d.y))*uSky;
  vec3 c=mix(vec3(.010,.016,.013),vec3(.030,.040,.034),smoothstep(-.2,.9,d.y));
  float strip=smoothstep(.93,.99,dot(normalize(vec3(d.x,0,d.z)+1e-5),uRim))*smoothstep(.05,.2,d.y)*smoothstep(.8,.5,d.y);
  c+=vec3(1.,.72,.45)*strip*1.1;
  c+=vec3(.95,.97,1.)*uFill*smoothstep(.1,1.,d.y);
  return c; }
const vec3 KEYCOL_=vec3(1.,.93,.82)*13.;
#define KEYCOL (KEYCOL_*uSun)
vec3 cosine(vec3 n){ float a=6.2831853*rnd(),u=rnd(); vec3 t=normalize(abs(n.y)<.9?cross(n,vec3(0,1,0)):cross(n,vec3(1,0,0))),b=cross(n,t); float r=sqrt(u); return normalize(t*r*cos(a)+b*r*sin(a)+n*sqrt(1.-u)); }

// Colour and roughness. No early return: ANGLE drops the values on Windows.
vec4 surface(vec3 p, float m){
  vec3 col=vec3(0); float rough=.9;
  if(m<1.5){ float g=noise(vec3(p.x*9.,p.y*2.2,p.z*9.)), f=noise(vec3(p.x*60.,p.y*5.,p.z*60.));
    col=mix(vec3(.66,.40,.17),vec3(.80,.55,.27),g)*mix(.86,1.05,f); rough=.2; }
  else if(m<2.5){ float f=noise(vec3(p.x*50.,p.y*5.,p.z*50.)); col=vec3(.022,.013,.009)*mix(.6,1.7,f); rough=.17; }
  else if(m<3.5){
    bool in8=p.x>0.&&p.x<8.&&p.z<0.&&p.z>-8.;
    vec2 c=floor(vec2(p.x,-p.z)); float id=hash(vec3(c,7.));
    float grain=noise(vec3(p.x*3.+id*40.,id*9.,p.z*46.)), fine=noise(vec3(p.x*12.,id*5.,p.z*210.));
    float ring=.5+.5*sin(p.z*26.+noise(vec3(p.x*1.1+id*30.,0,p.z*4.))*9.);
    float tone=mix(.78,1.1,grain)*mix(.88,1.06,fine)*mix(.93,1.04,ring);
    if(!in8){ col=vec3(.115,.052,.026)*mix(.7,1.25,noise(vec3(p.x*7.,1.,p.z*7.)))*mix(.85,1.1,fine);
      vec2 b=max(vec2(-p.x,p.z),vec2(p.x-8.,-8.-p.z)); float k=max(b.x,b.y); if(k<.03) col=vec3(.50,.33,.15); }
    else { bool dark=mod(c.x+c.y,2.)<.5; col=(dark?vec3(.045,.115,.062):vec3(.70,.50,.27))*tone*mix(.92,1.06,id); }
    rough=.24; }
  else { float f=noise(p*vec3(90.)); col=uDay>.5?vec3(.86,.865,.85):vec3(.012,.020,.016)*mix(.7,1.3,f); }
  return vec4(col,rough); }

// One march per loop turn: camera, bounce and shadow rays share it, which
// also keeps the shader small. A shadow ray carries the light it would add.
vec3 trace(vec3 ro, vec3 rd){
  vec3 L=vec3(0), T=vec3(1), gain=vec3(0), next=rd; bool spec=true, shadow=false; int b=0;
  for(int step_=0;step_<10;step_++){
    float m; float t=march(ro,rd,shadow?12.:26.,m);
    // By day the table runs up into the backdrop, like a photographer's cove.
    if(uDay>.5&&step_==0&&(t<0.||(m>3.5&&rnd()<smoothstep(5.,13.,t)))) return uBack;
    if(shadow){
      if(t<0.) L+=gain;
      shadow=false; rd=next; spec=false; b++;
      float k=clamp(max(T.r,max(T.g,T.b)),.05,1.);
      if(b>1){ if(rnd()>k) T=vec3(0); else T/=k; }
    } else if(t<0.){
      L+=T*(room(rd)+(spec?KEYCOL*window_(rd):vec3(0))); T=vec3(0);
    } else {
      vec3 p=ro+rd*t, n=normal(p); vec4 mat=surface(p,m);
      float c=clamp(dot(n,-rd),0.,1.), g=1.-c;
      float F=m>3.5?0.:(.04+.96*g*g*g*g*g)*mix(1.,.55,mat.a);
      ro=p+n*.003;
      /*DEBUG*/
      float pick=rnd();
      vec3 d=cosine(n);
      if(pick<F){
        vec3 h=normalize(n+mat.a*mat.a*1.6*(d-n*.6)); vec3 s=reflect(rd,h);
        if(dot(s,n)<=0.) T=vec3(0);
        rd=s; spec=true; b++;
      } else {
        T*=mat.rgb;
        vec2 u=vec2(rnd()*.84-.42,rnd()*1.24-.62); vec3 l=normalize(kz+kx*u.x+ky*u.y);
        float cz=dot(l,kz);
        gain=T*KEYCOL*window_(l)*max(dot(n,l),0.)*(.84*1.24)*cz*cz*cz/3.14159;
        next=d; rd=l; shadow=true;
      }
    }
    if(b>4||max(T.r,max(T.g,T.b))<=0.) break;
  }
  return min(L,vec3(12.));
}
void main(){
  seed=uint(gl_FragCoord.x)*1973u+uint(gl_FragCoord.y)*9277u+uint(uFrame)*26699u+1u; rnd();
  kz=normalize(uKey); kx=normalize(cross(vec3(0,1,0),kz)); ky=cross(kz,kx);
  vec2 px=(gl_FragCoord.xy+vec2(rnd(),rnd())-.5-.5*uRes)/uRes.y;
  vec3 f=normalize(uAt-uCam), r=normalize(cross(f,vec3(0,1,0))), u=cross(r,f);
  vec3 rd=normalize(f+(px.x*r+px.y*u)*2.*tan(radians(uFov)*.5));
  vec3 fp=uCam+rd*(uFocus/dot(rd,f)); float a=6.2831853*rnd(), q=sqrt(rnd())*uLens;
  vec3 ro=uCam+(r*cos(a)+u*sin(a))*q;
  vec3 c=trace(ro,normalize(fp-ro));
  if(any(isnan(c))||any(isinf(c))) c=vec3(0);
  o=texelFetch(uAcc,ivec2(gl_FragCoord.xy),0)+vec4(c,1);
}`;

const SHOW = `#version 300 es
precision highp float; uniform sampler2D uAcc; uniform vec2 uRes; uniform float uExp, uDay; out vec4 o;
vec3 aces(vec3 x){ return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.); }
void main(){ vec4 s=texelFetch(uAcc,ivec2(gl_FragCoord.xy),0); vec3 c=s.rgb/max(s.a,1.)*uExp;
  vec2 v=gl_FragCoord.xy/uRes-.5; c*=1.-.35*(1.-uDay)*dot(v,v)*2.;
  c=aces(c); o=vec4(pow(c,vec3(1./2.2)),1); }`;

/* ---------- Running it ---------- */
const q = new URLSearchParams(location.search);
const name = q.get("scene") ?? "opening";
const spp = Number(q.get("spp") ?? 64);
const W = Number(q.get("w") ?? 960), H = Number(q.get("h") ?? 540);
const day = q.has("day");
const scene = { ...LIGHT, ...SCENES[name], ...(day && DAY) };
for (const k of ["cam", "at", "focus"]) if (q.get(k)) scene[k] = q.get(k).split(",").map(Number);
for (const k of ["fov", "lens"]) if (q.get(k)) scene[k] = Number(q.get(k));
if (q.get("fen")) scene.fen = q.get("fen");
const status = document.getElementById("status");
const canvas = document.getElementById("view");
canvas.width = W; canvas.height = H;
const gl = canvas.getContext("webgl2", { preserveDrawingBuffer: true, powerPreference: "high-performance" });
gl.getExtension("EXT_color_buffer_float");

const program = (frag) => {
  const p = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, frag]]) {
    const s = gl.createShader(type);
    gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  }
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
};
const squares = new Int32Array(64);
scene.fen.split(" ")[0].split("/").forEach((row, i) => {
  let f = 0;
  for (const ch of row) {
    if (/\d/.test(ch)) { f += Number(ch); continue; }
    squares[(7 - i) * 8 + f++] = "pnbrqk".indexOf(ch.toLowerCase()) + 1 + (ch === ch.toLowerCase() ? 8 : 0);
  }
});

try {
  const trace = program(TRACE.replace("/*DEBUG*/", q.get("debug") ? `return vec3(${q.get("debug")});` : "")), show = program(SHOW);
  const prof = gl.createTexture();
  gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D_ARRAY, prof);
  gl.texImage3D(gl.TEXTURE_2D_ARRAY, 0, gl.R16F, TW, TH, 7, 0, gl.RED, gl.FLOAT, bake());
  for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR],
    [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]])
    gl.texParameteri(gl.TEXTURE_2D_ARRAY, k, v);
  gl.activeTexture(gl.TEXTURE0);
  const buffers = [0, 1].map(() => {
    const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA32F, W, H, 0, gl.RGBA, gl.FLOAT, null);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
    const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    return { tex, fb };
  });
  const U = (p, n) => gl.getUniformLocation(p, n);
  const { cam, at, focus } = scene;
  const fwd = [0, 1, 2].map((i) => at[i] - cam[i]);
  const len = Math.hypot(...fwd);
  const target = [focus[0], 0.6, focus[1]];
  const depth = fwd.reduce((s, v, i) => s + (v / len) * (target[i] - cam[i]), 0);
  gl.useProgram(trace);
  gl.uniform1i(U(trace, "uAcc"), 0); gl.uniform1i(U(trace, "uProf"), 1);
  gl.uniform1iv(U(trace, "uSquares"), squares); gl.uniform2f(U(trace, "uRes"), W, H);
  gl.uniform3fv(U(trace, "uCam"), cam); gl.uniform3fv(U(trace, "uAt"), at);
  gl.uniform1f(U(trace, "uFov"), scene.fov); gl.uniform1f(U(trace, "uFocus"), depth);
  gl.uniform1f(U(trace, "uLens"), scene.lens);
  // Light directions follow the camera: degrees to the right of its view.
  const heading = Math.atan2(fwd[2], fwd[0]);
  const dir = (deg, up) => {
    const a = heading + (deg * Math.PI) / 180, e = (up * Math.PI) / 180;
    return [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)];
  };
  gl.uniform3fv(U(trace, "uKey"), dir(Number(q.get("key") ?? scene.key), Number(q.get("up") ?? scene.up)));
  gl.uniform3fv(U(trace, "uRim"), dir(Number(q.get("rim") ?? scene.rim), 0));
  gl.uniform1f(U(trace, "uFill"), Number(q.get("fill") ?? scene.fill));
  const exp = Number(q.get("exp") ?? scene.exp);
  gl.uniform1f(U(trace, "uDay"), day ? 1 : 0);
  gl.uniform1f(U(trace, "uSun"), day ? Number(q.get("sun") ?? scene.sun) : 1);
  gl.uniform1f(U(trace, "uSky"), day ? Number(q.get("sky") ?? scene.sky) : 1);
  // The light that comes out as PAPER after exposure and the film curve.
  const film = (x) => (x * (2.51 * x + 0.03)) / (x * (2.43 * x + 0.59) + 0.14);
  gl.uniform3fv(U(trace, "uBack"), PAPER.map((v) => {
    let lo = 0, hi = 40;
    for (let i = 0; i < 40; i++) {
      const mid = (lo + hi) / 2;
      if (film(mid) < (v / 255) ** 2.2) lo = mid; else hi = mid;
    }
    return lo / exp;
  }));
  gl.viewport(0, 0, W, H);

  const began = performance.now();
  const fence = async () => {
    const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush();
    while (gl.clientWaitSync(s, 0, 0) === gl.TIMEOUT_EXPIRED) await new Promise((r) => setTimeout(r, 0));
  };
  const TILE = 240;
  let src = 0;
  for (let i = 0; i < spp; i++) {
    gl.useProgram(trace); gl.uniform1i(U(trace, "uFrame"), i);
    gl.bindTexture(gl.TEXTURE_2D, buffers[src].tex);
    gl.bindFramebuffer(gl.FRAMEBUFFER, buffers[1 - src].fb);
    gl.enable(gl.SCISSOR_TEST);
    // Small tiles, so the screen's own driver never waits long for the GPU.
    for (let y = 0; y < H; y += TILE) {
      for (let x = 0; x < W; x += TILE) { gl.scissor(x, y, TILE, TILE); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      await fence();
    }
    gl.disable(gl.SCISSOR_TEST);
    src = 1 - src;
    if (i % 8 === 7 || i === spp - 1) {
      gl.useProgram(show); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      gl.bindTexture(gl.TEXTURE_2D, buffers[src].tex);
      gl.uniform2f(U(show, "uRes"), W, H); gl.uniform1f(U(show, "uExp"), exp);
      gl.uniform1f(U(show, "uDay"), day ? 1 : 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      status.textContent = `${name} ${i + 1}/${spp} ${((performance.now() - began) / 1000).toFixed(1)} s`;
    }
  }
  if (q.get("save")) {
    const blob = await new Promise((r) => canvas.toBlob(r, "image/webp", Number(q.get("q") ?? 0.86)));
    await fetch(`/save/${q.get("as") ?? name + (day ? "-day" : "")}.webp`, { method: "POST", body: blob });
    status.textContent += ` saved ${(blob.size / 1024).toFixed(0)} KB`;
  }
  status.textContent += " done";
  // ?all=1 goes on to the next scene.
  const names = Object.keys(SCENES);
  const next = names[names.indexOf(name) + 1];
  if (q.get("all") && next) {
    q.set("scene", next);
    location.search = q.toString();
  }
} catch (e) {
  status.textContent = `Failed: ${e.message}`;
}
