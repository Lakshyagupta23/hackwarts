/* Turned brass fire bowls, drawn on transparent canvases. */
(() => {
  "use strict";
  const bowls = [...document.querySelectorAll("canvas.brazier-flank")];
  if (!bowls.length) return;
  const tau = 2 * Math.PI;
  const clamp = v => Math.max(0, Math.min(1, v));

  // Radius at each height from the lip to the foot. Cache the shaded metal
  // once. The curved surface normals control the reflections and ribbing.
  const profile = [
    [99,35],[101,39],[104,39],[106,36],[108,36],[109,38],[111,37],
    [112,34],[116,33],[129,24],[135,16],[137,11],[139,14],[142,14],
    [144,10],[145,10],[149,13],[153,12],[155,7],[159,8],[161,6],
    [174,7],[178,9],[180,12],[182,12],[184,10],[186,12],[190,22],
    [192,25],[194,25],[195,22],[197,28],[201,30],[204,30],[205,27]
  ];
  function castMetal() {
    const metal = document.createElement("canvas");
    metal.width = 240;
    metal.height = 444;
    const ctx = metal.getContext("2d");
    const pixels = ctx.createImageData(240,444);
    for (let i=1; i<profile.length; i++) {
      const [y0,r0] = profile[i-1], [y1,r1] = profile[i];
      const slope = (r1-r0)/(y1-y0);
      for (let y=y0; y<y1; y+=0.25) {
        const r = r0+(y-y0)*slope;
        for (let x=-r; x<=r; x+=0.25) {
          const angle = Math.asin(x/r);
          const face = Math.cos(angle);
          const rib = (y>112 && y<136) || (y>185 && y<192);
          const normal = angle + (rib ? 0.23*Math.sin(angle*24+y*.07) : 0);
          const edge = (y<112 || (i>12 && i%3===0)) ? 1 : 0.62;
          const high = Math.pow(clamp(Math.cos(normal+.47)),36)
                     + .82*Math.pow(clamp(Math.cos(normal-1.1)),52);
          const light = edge*(.16+.37*face+high*.9+.18*Math.sin(7*normal))
                      * (.82+.45*Math.sin(Math.atan(slope)));
          const blue = clamp((13-(y-99))/13) * (.3+.7*face);
          const glint = 135*clamp((light-.65)*1.35);
          const p = (Math.floor(2*(y+0.14*r*face))*240 + Math.round(120+2*x))*4;
          pixels.data[p]   = 21 + 221*light + glint;
          pixels.data[p+1] = 12 + 143*light + glint + blue*67;
          pixels.data[p+2] =  9 +  54*light + glint + blue*122;
          pixels.data[p+3] = 255;
        }
      }
    }
    ctx.putImageData(pixels,0,0);
    ctx.scale(2,2);
    for(let j=-6;j<=6;j++) {
      const a = j*.22;
      ctx.fillStyle="#ffe39d";
      ctx.beginPath();
      ctx.ellipse(60+35*Math.sin(a),107.5+4.9*Math.cos(a),1.25*Math.cos(a),1.1,0,0,tau);
      ctx.fill();
    }
    return metal;
  }
  const brass = castMetal();
  function paint(canvas,t) {
    const c=canvas.getContext("2d");
    c.setTransform(2,0,0,2,120,0);
    c.clearRect(-60,0,120,222);
    const glow=c.createRadialGradient(0,81,0,0,81,59);
    glow.addColorStop(0,"#278cffdd");
    glow.addColorStop(.55,"#0e72ff55");
    glow.addColorStop(1,"#0761f000");
    c.fillStyle=glow;
    c.fillRect(-60,15,120,134);
    c.drawImage(brass,-60,0,120,222);
    c.beginPath();
    c.ellipse(0,100,36.8,5.3,0,0,tau);
    c.fillStyle="#99eaff";
    c.fill();
    c.strokeStyle="#ffdf93";
    c.lineWidth=1.6;
    c.stroke();
    c.globalCompositeOperation="lighter";
    // Each rising tongue follows a separate curl. Its cross-section tapers
    // continuously from the fuel bed, so the tips never meet a crop edge.
    for(let k=0;k<11;k++) {
      const phase=k*2.4;
      const x=21*Math.sin(phase);
      const height=(76-1.7*Math.abs(x))*(.91+.16*Math.sin(t*2.7+phase));
      const flame=c.createLinearGradient(0,101,0,101-height);
      flame.addColorStop(0,"#73ebffc9");
      flame.addColorStop(.26,"#0086ff9a");
      flame.addColorStop(.66,"#003ee874");
      flame.addColorStop(1,"#1acaff33");
      c.beginPath();
      for(let side of [-1,1]) {
        for(let j=0;j<=36;j++) {
          const h=side===1 ? 1-j/36 : j/36;
          const sway=h*12*Math.sin(t*2-7*h+phase*.19)+4*Math.sin(t*3-10*h+phase);
          const width=(6.8+3*Math.sin(phase+8*h-t*4))*(1-h);
          c.lineTo(x*(1-h*.62)+sway+side*width,101-height*h);
        }
      }
      c.fillStyle=flame;
      c.fill();
      c.strokeStyle="#41c9ff64";
      c.lineWidth=.65;
      c.stroke();
    }
    for(let j=0;j<23;j++) {
      const h=(t*(.31+.12*Math.cos(j))+j*.619)%1;
      c.fillStyle="rgba(142,219,255,"+(1-h)+")";
      c.beginPath();
      c.arc(32*Math.sin(j*47)+6*Math.sin(j+t*2),98-91*h,.35+.72*(1-h),0,tau);
      c.fill();
    }
    c.globalCompositeOperation="source-over";
  }

  let visible=false, frame=0, last=0;
  function draw(now) {
    if (now-last>=33) {
      bowls.forEach((canvas,i)=>paint(canvas,now/1000+i*3.81));
      last=now;
    }
    frame=requestAnimationFrame(draw);
  }
  function sync() {
    cancelAnimationFrame(frame);
    if (visible && !document.hidden && document.body.classList.contains("magic")) {
      frame=requestAnimationFrame(draw);
    }
  }
  bowls.forEach((canvas,i)=>paint(canvas,1+i*3.81));
  new IntersectionObserver(([entry])=>{visible=entry.isIntersecting;sync();}).observe(bowls[0]);
  new MutationObserver(sync).observe(document.body,{attributes:true,attributeFilter:["class"]});
  document.addEventListener("visibilitychange",sync);
})();
