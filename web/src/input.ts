export interface InputFrame {
  moveX: number;
  moveZ: number;
  running: boolean;
  jumpPressed: boolean;
  jumpHeld: boolean;
  interactPressed: boolean;
  yaw: number;
  pitch: number;
  distance: number;
}

interface PointerTrack {
  x: number;
  y: number;
  kind: "joystick" | "camera" | "mouse-camera";
}

export class InputController {
  yaw = Math.PI;
  minPitch=.04;
  pitch = 0.34;
  distance = 8;
  private readonly pressed = new Set<string>();
  private readonly pointers = new Map<number, PointerTrack>();
  private joystickId: number | null = null;

  private joystickX = 0;
  private joystickY = 0;
  private jumpPressed = false;
  private interactPressed = false;
  private previousPinch = 0;
  private readonly joystick: HTMLElement;
  private readonly knob: HTMLElement;
  private readonly canvas: HTMLCanvasElement;

  constructor(canvas: HTMLCanvasElement, joystick: HTMLElement, knob: HTMLElement) {
    this.canvas = canvas;
    this.joystick = joystick;
    this.knob = knob;
    this.bind();
  }

  public reset(){
    for(const [id,track] of this.pointers){
      const element=track.kind==="joystick"?this.joystick:this.canvas;
      if(element.hasPointerCapture?.(id))element.releasePointerCapture(id);
    }
    this.jumpPressed=this.interactPressed=false;
    this.pressed.clear();this.pointers.clear();this.previousPinch=0;
    this.joystickId=null;this.resetJoystick();
    window.dispatchEvent(new Event("ajit:release-buttons"));
  }

  private bind(): void {
    window.addEventListener("keydown", (event) => {
      if(event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement || document.querySelector("#arrival,dialog[open]"))return;
      const key = event.key.toLowerCase();
      if (["w", "a", "s", "d", "arrowup", "arrowdown", "arrowleft", "arrowright", " ", "e"].includes(key)) event.preventDefault();
      this.pressed.add(key);
      if (key === " "&&!event.repeat) this.jumpPressed = true;
      if (key === "e") this.interactPressed = true;
    }, { passive: false });
    window.addEventListener("keyup", (event) => this.pressed.delete(event.key.toLowerCase()));
    const reset=()=>this.reset();
    window.addEventListener("ajit:modal",reset);
    for(const type of ["pointerup","pointercancel"] as const)
      window.addEventListener(type,e=>this.releasePointer(e.pointerId),true);
    if(typeof MutationObserver!=="undefined"){
      const observer=new MutationObserver(changes=>{
        if(changes.some(c=>c.attributeName==="open"&&c.target instanceof HTMLDialogElement||
          (c.attributeName==="class"&&(c.target as Element).matches("#panel,#map-modal")&&
           (c.target as Element).classList.contains("hidden")!==c.oldValue?.split(" ").includes("hidden"))||
          c.type==="childList"&&[...c.addedNodes,...c.removedNodes].some(n=>n instanceof HTMLDialogElement&&n.open)))reset();
      });
      observer.observe(document.body,{subtree:true,childList:true,attributes:true,attributeOldValue:true,attributeFilter:["open","class"]});
    }
    window.addEventListener("blur",reset);
    document.addEventListener("visibilitychange",()=>{if(document.hidden)reset()});

    this.joystick.addEventListener("pointerdown", (event) => {
      event.preventDefault();
      if(this.joystickId!==null){
        if(this.joystickId!==event.pointerId&&this.joystick.hasPointerCapture?.(this.joystickId))return;
        this.releasePointer(this.joystickId);
      }
      this.joystick.setPointerCapture(event.pointerId);
      this.joystickId = event.pointerId;
      this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, kind: "joystick" });
      this.updateJoystick(event.clientX, event.clientY);
    });
    this.joystick.addEventListener("pointermove", (event) => {
      if (event.pointerId === this.joystickId) this.updateJoystick(event.clientX, event.clientY);
    });
    this.joystick.addEventListener("pointerup", (event) => this.releasePointer(event.pointerId));
    this.joystick.addEventListener("lostpointercapture",event=>{if(event.target===event.currentTarget)this.releasePointer(event.pointerId)});
    this.joystick.addEventListener("pointercancel", (event) => this.releasePointer(event.pointerId));

    for(const type of ["gesturestart","gesturechange","gestureend","touchmove"]){
      this.canvas.addEventListener(type,event=>event.preventDefault(),{passive:false});
    }
    this.canvas.addEventListener("lostpointercapture",event=>{if(event.target===event.currentTarget)this.releasePointer(event.pointerId)});
    this.canvas.addEventListener("contextmenu", (event) => event.preventDefault());
    this.canvas.addEventListener("pointerdown", (event) => {
      if ((event.target as HTMLElement).closest("button, .stick-base")) return;
      if (event.pointerType === "mouse") {
        if (event.button !== 2) return;
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, kind: "mouse-camera" });
      } else {
        this.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY, kind: "camera" });
        this.updatePinchDistance();
      }
      this.canvas.setPointerCapture(event.pointerId);
    });
    this.canvas.addEventListener("pointermove", (event) => {
      const track = this.pointers.get(event.pointerId);
      if (!track || track.kind === "joystick") return;
      const dx = event.clientX - track.x;
      const dy = event.clientY - track.y;
      track.x = event.clientX; track.y = event.clientY;
      const touches = [...this.pointers.values()].filter((p) => p.kind === "camera");
      if (touches.length >= 2) {
        this.updatePinchDistance();
        return;
      }
      this.yaw += dx * 0.0075;
      this.pitch = Math.max(this.minPitch, Math.min(1.32, this.pitch + dy * 0.0055));
    });
    this.canvas.addEventListener("pointerup", (event) => this.releasePointer(event.pointerId));
    this.canvas.addEventListener("pointercancel", (event) => this.releasePointer(event.pointerId));
    this.canvas.addEventListener("wheel", (event) => {
      event.preventDefault();
      this.distance = Math.max(2.82, Math.min(38, this.distance + event.deltaY * 0.012));
    }, { passive: false });
  }

  private updateJoystick(clientX: number, clientY: number): void {
    const rect = this.joystick.getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const max = rect.width * 0.32;
    const dx = clientX - cx;
    const dy = clientY - cy;
    const length = Math.hypot(dx, dy);
    const amount = length > max ? max / length : 1;
    const x = dx * amount;
    const y = dy * amount;
    this.joystickX = x / max;
    this.joystickY = y / max;
    this.knob.style.transform = `translate(${x}px, ${y}px)`;
  }

  private updatePinchDistance(): void {
    const active = [...this.pointers.values()].filter((pointer) => pointer.kind === "camera");
    if (active.length < 2) { this.previousPinch = 0; return; }
    const current = Math.hypot(active[0].x - active[1].x, active[0].y - active[1].y);
    if (this.previousPinch > 5 && current > 5) this.distance = Math.max(2.82, Math.min(38, this.distance * Math.pow(this.previousPinch/current,.92)));
    this.previousPinch = current;
  }

  private releasePointer(id: number): void {
    const track=this.pointers.get(id);
    if(!track)return;
    this.pointers.delete(id);
    if (id === this.joystickId) { this.joystickId = null; this.resetJoystick(); }

    if(track.kind==="camera")this.updatePinchDistance();
  }

  private resetJoystick(): void {
    this.joystickX = 0;
    this.joystickY = 0;
    this.knob.style.transform = "translate(0, 0)";
  }

  frame(): InputFrame {
    const keyX = (this.pressed.has("d") || this.pressed.has("arrowright") ? 1 : 0) - (this.pressed.has("a") || this.pressed.has("arrowleft") ? 1 : 0);
    const keyZ = (this.pressed.has("s") || this.pressed.has("arrowdown") ? 1 : 0) - (this.pressed.has("w") || this.pressed.has("arrowup") ? 1 : 0);
    let moveX = this.joystickX || keyX;
    let moveZ = this.joystickY || keyZ;
    const length = Math.hypot(moveX, moveZ);
    if (length > 1) { moveX /= length; moveZ /= length; }
    const output: InputFrame = {
      moveX,
      moveZ,
      running: this.pressed.has("shift"),
      jumpPressed: this.jumpPressed,
      jumpHeld: this.pressed.has(" "),
      interactPressed: this.interactPressed,
      yaw: this.yaw,
      pitch: this.pitch,
      distance: this.distance,
    };
    this.jumpPressed = false;
    this.interactPressed = false;
    return output;
  }
}

// One capture owner per button. A second finger must not replace the first
// or toggle flight again. Only canvas contacts participate in pinch zoom.
export function flightPad(x=0,y=0){
  const n=Math.hypot(x,y);
  return n?{vertical:-y/n,yawRate:x/n}:{vertical:0,yawRate:0};
}
export function bindHold(button:HTMLButtonElement,enabled:()=>boolean,activate:()=>void,axis?:(value:number,yawRate:number)=>void){
  let owner:number|null=null;
  const clear=()=>{owner=null;axis?.(0,0)};
  const track=(event:PointerEvent)=>{
    if(!axis||event.pointerId!==owner||!button.classList.contains("vertical"))return false;
    const r=button.getBoundingClientRect();
    const x=event.clientX-r.left-r.width/2||0,y=event.clientY-r.top-r.height/2;
    const {vertical,yawRate}=flightPad(Math.abs(x)<3?0:x,Math.abs(y)<3?0:y);
    axis(vertical,yawRate);
    return true;
  };
  button.addEventListener("pointermove",track);
  const release=(event:PointerEvent)=>{
    if(event.target===button&&event.pointerId===owner)clear();
  };
  button.addEventListener("pointerdown",event=>{
    if(event.button!==0||!enabled())return;
    event.preventDefault();
    if(owner!==null)return;
    button.setPointerCapture(event.pointerId);
    owner=event.pointerId;
    if(!track(event))activate();
  });
  button.addEventListener("pointerup",release);
  button.addEventListener("pointercancel",release);
  button.addEventListener("lostpointercapture",release);
  window.addEventListener("ajit:release-buttons",()=>{
    if(owner!==null&&button.hasPointerCapture?.(owner))button.releasePointerCapture(owner);
    clear();
  });
  window.addEventListener("blur",clear);
  document.addEventListener("visibilitychange",()=>{if(document.hidden)clear()});
  return ()=>owner!==null;
}


// Browser confirmation dialogs do not emit DOM open/close events.
function nativeModal<T>(show:()=>T){
  window.dispatchEvent(new Event("ajit:modal"));
  try{return show()}
  finally{window.dispatchEvent(new Event("ajit:modal"))}
}
export const confirmChoice=(message:string)=>nativeModal(()=>window.confirm(message));
export const promptText=(message:string,initial="")=>nativeModal(()=>window.prompt(message,initial));
export const showAlert=(message:string)=>nativeModal(()=>window.alert(message));
