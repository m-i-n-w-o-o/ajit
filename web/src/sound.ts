import type {Kind} from "./economy";
type Track="both"|"a"|"b"|"off";
const tracks={a:"bgm-a-acoustic.mp3",b:"bgm-b-piano.mp3"};
const key="ajit.audio.v1";
const defaults={bgm:32,sfx:48,muted:false,track:"both" as Track};

class Sound {
  private settings={...defaults};
  private player=new Audio();
  private context?:AudioContext;
  private music?:GainNode;
  private current:"a"|"b"="a";
  private unlocked=false;
  constructor(){
    try{
      const s=JSON.parse(localStorage.getItem(key)??"null");
      if(s&&["both","a","b","off"].includes(s.track)&&[s.bgm,s.sfx].every(v=>Number.isFinite(v)&&v>=0&&v<=100))this.settings=s;
    }catch{/* use defaults */}
    this.current=this.settings.track==="b"?"b":"a";
    this.player.preload="none";
    this.player.onended=()=>{
      if(this.settings.track==="both")this.current=this.current==="a"?"b":"a";
      this.play();
    };
    const unlock=()=>{
      this.unlocked=true;
      if(window.AudioContext){
        if(!this.context){
          const ctx=this.context=new AudioContext();
          // WebKit may ignore HTMLMediaElement.volume on iPhones.
          if(ctx.createMediaElementSource){
            const source=ctx.createMediaElementSource(this.player);
            this.music=ctx.createGain();
            source.connect(this.music).connect(ctx.destination);
          }
        }
        if(this.context.state!=="running")void this.context.resume().catch(()=>{});
      }
      this.play();
    };
    for(const event of ["pointerdown","touchend","keydown"])window.addEventListener(event,unlock,{passive:true});
    window.addEventListener("pagehide",()=>this.pause());
    window.addEventListener("pageshow",()=>this.play());
    document.addEventListener("visibilitychange",()=>document.hidden?this.pause():this.play());
  }
  private pause(){
    this.player.pause();
    if(this.context?.state==="running")void this.context.suspend();
  }
  private play(){
    const {track,muted,bgm}=this.settings;
    if(this.unlocked&&!document.hidden&&this.context?.state==="suspended")void this.context.resume().catch(()=>{});
    if(!this.unlocked||document.hidden||muted||track==="off"||!bgm){this.player.pause();return}
    const url=new URL("assets/audio/"+tracks[this.current],document.baseURI).href;
    if(this.music)this.music.gain.value=bgm/100;
    else this.player.volume=bgm/100;
    this.player.loop=track!=="both";
    if(this.player.src!==url)this.player.src=url;
    if(this.player.paused)void this.player.play().catch(()=>{/* retry on next user gesture */});
  }
  controls(){
    const form=document.createElement("fieldset");
    form.className="sound";
    form.innerHTML='<legend>소리 설정</legend><label>배경음악 <input type="range" name="bgm"><output></output></label>'+
      '<label>효과음 <input type="range" name="sfx"><output></output></label>'+
      '<label>음소거 <input type="checkbox" name="muted"></label>'+
      '<label>곡 선택 <select name="track"><option value="both">번갈아 재생</option><option value="a">낮 산책(A)</option><option value="b">아늑한 오후(B)</option><option value="off">끄기</option></select></label>';
    for(const name of ["bgm","sfx"] as const){
      const input=form.querySelector<HTMLInputElement>("[name="+name+"]")!;
      const show=()=>input.nextElementSibling!.textContent=input.value+"%";
      input.value=String(this.settings[name]);show();
      input.oninput=()=>{this.settings[name]=input.valueAsNumber;show();this.save()};
      if(name==="sfx")input.onchange=()=>this.effect("emote");
    }
    const muted=form.querySelector<HTMLInputElement>("[name=muted]")!;
    muted.checked=this.settings.muted;
    muted.onchange=()=>{this.settings.muted=muted.checked;this.save()};
    const track=form.querySelector("select")!;
    track.value=this.settings.track;
    track.onchange=()=>{
      this.settings.track=track.value as Track;
      this.current=track.value==="b"?"b":"a";this.save();
    };
    return form;
  }
  private save(){
    this.play();
    try{localStorage.setItem(key,JSON.stringify(this.settings))}catch{/* keep this session's settings */}
  }
  effect(kind:Kind|"emote"|"mine"){
    const ctx=this.context;
    if(!ctx||this.settings.muted||!this.settings.sfx||document.hidden)return;
    const mine=kind==="mine",soft=kind==="emote",glass=kind==="glass"||kind==="crystal";
    const pitch=.96+Math.random()*.08,t=ctx.currentTime;
    const tones=mine?[168,1820,2837,405]:soft?[660,990]:glass?[1240,2070,3100]:[100,212,377];
    tones.forEach((hz,i)=>{
      const osc=ctx.createOscillator(),amp=ctx.createGain();
      const start=t+(soft?i*.065:0),end=start+(mine?(i===0?.085:.145):soft?.115:glass?.33:.105);
      osc.type=mine&&i===0?"triangle":mine||soft||glass?"sine":"triangle";
      osc.frequency.setValueAtTime(hz*pitch,start);
      osc.frequency.exponentialRampToValueAtTime(hz*pitch*(mine?(i===0?.42:.97):soft?1.21:glass?.998:.57),end);
      amp.gain.setValueAtTime(this.settings.sfx/100*(mine?.09:soft?.08:glass?.12:.36)/(i+1),start);
      amp.gain.exponentialRampToValueAtTime(.0001,end);
      osc.connect(amp).connect(ctx.destination);osc.start(start);osc.stop(end);
    });
  }
}
export const sound=new Sound();
