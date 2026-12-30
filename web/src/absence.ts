export const BACKGROUND_TIMEOUT_MS=3*60*1000;

// The WebView and native lifecycle can report the same transition in either order.
export class Absence {
  private inactive=new Set<string>();
  private start=0;
  expired=false;
  get paused(){return this.inactive.size>0||this.expired}
  change(source:string,hidden:boolean,now=Date.now()){
    if(this.expired)return;
    if(hidden){
      const first=!this.paused;
      this.inactive.add(source);
      if(first){this.start=now;return "pause"}
    }else if(this.inactive.delete(source)&&!this.paused){
      this.expired=now-this.start>=BACKGROUND_TIMEOUT_MS;
      return this.expired?"expire":"resume";
    }
  }
}
