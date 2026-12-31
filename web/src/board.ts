// The town is at lower world Z. Both posts end below the active display.
export const display={yaw:Math.PI,z:-.15,rearZ:.15,postZ:0,postTop:1.57,caseDepth:.26,frameDepth:.34,frame:.13,y:3.3,centerX:[5,-5],postOffsets:[-2,2],width:6.4,height:3.33};

export const boardTop=display.y+display.height/2+display.frame;

export function matrix(c:HTMLCanvasElement,lines:string[]){
  const mask=document.createElement("canvas");
  mask.width=768;mask.height=400;
  const ink=mask.getContext("2d")!;
  ink.fillStyle="white";
  lines.forEach((text,i)=>{
    ink.font="bold "+(i?43:52)+"px sans-serif";
    ink.fillText(text,28,62+64*i,712);
  });
  const pixels=ink.getImageData(0,0,768,400).data;
  const ctx=c.getContext("2d")!;
  ctx.fillStyle="#09151e";ctx.fillRect(0,0,c.width,c.height);
  // Sample the glyphs on a fixed LED lattice. Dim idle diodes stay visible.
  const colors=["#21323b","#70ffda","#fff5d0","#ffc65a"];
  const paths=colors.map(()=>new Path2D());
  for(let y=2;y<400;y+=3)for(let x=2;x<768;x+=3){
    const active=pixels[4*(y*768+x)+3]>75;
    const path=paths[!active?0:y<73?1:y>330?3:2];
    const r=active?2.95:1.65;
    path.moveTo(2*x+r,2*y);path.arc(2*x,2*y,r,0,Math.PI*2);
  }
  paths.forEach((p,i)=>{ctx.fillStyle=colors[i];ctx.fill(p)});
}
