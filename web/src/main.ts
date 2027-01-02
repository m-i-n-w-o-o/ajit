import {outfits,mannequin} from "./setRack";
import {cost,chest} from "./catalog";
import {boxPool,catalogSession,gearPrice,verifiedGearPrice} from "./itemDistribution";
import {thumbFor} from "./collectionBook";
import {pieces,isBed,paired} from "./furniture";
import {previewFurniture} from "./furniturePreview";
import {rubyRoom,rubyPacks,spendRuby} from "./bag";
import {levelForXp,xpForLevel,sleepXP} from "./level";
import {floorPlan,landing as roofLanding,treadHeight} from "./stairwell";
import {RaceClock} from "./circuit";
import {transferCash,upgradeBag,type Ledger} from "./localFinance";
import {swingDuration,toolFor} from "./tools";
import {Chamber,councilAccess,chamberFloor,civicPoint,civicLocal,yaw as civicYaw,landing} from "./council";
import {doorReached} from "./roomMotion";
import {setupHUD} from "./hudEditor";
import {pitch as stairPitch} from "./decor";
import {flightVelocity,flightStep,ropePoint,type Passage} from "./traversal";
import {shopNotice} from "./compatibility";
import {unavailable} from "./compatibility";
import {town} from "./town";
import {Capsule} from "./robot";
import {refreshContract,reportedVersion,available,serverGear,serverBoxes,db,remote,rpc} from "./online";
import {looks,faceNames} from "./itemNames";
import {takeTicket,tones,skinChangeTicket} from "./beta";
import {panel} from "./neighbours";
import {Circuit} from "./arena";
import {assistant,type Plan} from "./gm";
import {snapshot,saveRules} from "./itemDistribution";
import {seats} from "./frontage";
import {BIKES,licensed,driveBike} from "./bikes";
import {editName,showProfile,personalize} from "./profile";
import {fees} from "./classification";
import {stats} from "./gear";
import {Absence} from "./absence";
import {App} from "@capacitor/app";
import {Capacitor} from "@capacitor/core";
import {byKey,enabled,mineReward,pool,toolAvailability,type Item} from "./itemDistribution";
import {serverFor} from "./servers";
import {Market,fresh,positive,type Person} from "./market";
import {Neighbours} from "./peers";
import {starterTool,configureRole,direct,isAdmin} from "./wardrobe";
import {FIELD_PER_HOUR,insects,kinds} from "./economy";
import type {DemoUsers} from "./demoUsers";
import {Portrait} from "./portrait";
import {sound} from "./sound";
import {watchUpdates} from "./updates";
import {FittingRoom} from "./fitting";
import type {Service} from "./plaza";
import "./village.css";
import {tag,tutorial} from "./neighbours";
import {MAX_BUILDING_HEIGHT,floorY} from "./grid";
import {Family,finishes,TEMP_DEV_CONTROLS} from "./family";
import {Construction} from "./construction";
import {TownMap} from "./map";
import {wardrobe,samples,hasWings,operatorIds,canUse} from "./wardrobe";
import {miningRoute} from "./navigation";
import {HITS_PER_HOUR,bricks,goods,won,expansionPrices} from "./economy";
import * as THREE from "three";
import { EMOTES, ChibiCharacter, type EmoteName, type Gender } from "./character";
import { InputController } from "./input";
import type { Plot, ResourceKind, ResourceStack, GameSnapshot } from "./types";
import { GameUI, type UIHandlers } from "./ui";
import { AjitWorld, type Bench } from "./world";
import "./styles.css";
import "./hud.css";
import {Onboarding} from "./onboarding";
import type {Profile} from "./session";

import "./clay.css";
import "./folders.css";
import "./workshop.css";
import "./rpg.css";
import "./oak.css";
import "./auction.css";
import "./storage.css";
import {capacity,readBag,usedSlots} from "./bag";
import {Rope,choose} from "./rope";
import {Workshop} from "./workshop";
import {STOREY,legacyCells} from "./grid";
import {stair,STEPS,key,cellAt,blank} from "./decor";

const root = document.querySelector<HTMLElement>("#game-shell")!;
const worldRoot = document.querySelector<HTMLElement>("#world")!;
const overlay = document.querySelector<HTMLElement>("#overlay")!;
catalogSession(()=>remote.active);
toolAvailability(()=>available("toolTiers"));
let game: AjitGame | null = null;

const handlers: UIHandlers = {
  onFlight:()=>game?.toggleFlight(),
  onRide:()=>game?.toggleRide(),
  finance:{rubyUpgrade:n=>game!.rubyUpgrade(n),bagSlots:()=>game!.packSize,cash:delta=>game!.localCash(delta),upgrade:stage=>game!.localUpgrade(stage)},
  onAttack:()=>game?.attack(),
  onJump: () => game?.jump(),
  onEmote: (name) => game?.emote(name),
  onSell: (kind) => game?.sellResource(kind),
  canVisit:(name,notify)=>game?.canVisit(name,notify)??false,
  onEstate:()=>game?.family.estate(),
  onExchange:page=>game?.market.open(page),
  onShop:host=>{
    if(game&&host.querySelector(".rack")&&ui.category===3){
      const license=document.createElement("small");
      license.className="license-status";
      license.textContent="2종 소형 면허 · "+(game.hasMotorcycleLicense?"취득 완료":"미취득");
      host.querySelector(".rack")!.before(license);
    }
    const beauty=host.querySelector<HTMLElement>("#beauty");
    if(beauty&&game)return game.beauty(beauty);
    const skin=host.querySelector<HTMLButtonElement>("[data-use-skin]");
    if(skin)skin.onclick=()=>game?.skinDialog();
    const pass=host.querySelector<HTMLButtonElement>("[data-use-pass]");
    if(pass&&game)pass.onclick=()=>{ui.closePanel();game?.family.manage(true)};
    if(game)void game.dressModels(host);
    const full=host.querySelector<HTMLCanvasElement>("#mannequin");
    if(full&&game)game.market?.preview(full);
    const stock=host.querySelector<HTMLElement>("#supplies");if(stock&&game){
    if(ui.category===4)return game.market.shop(stock);
    if(ui.category===6)return game.boxShelf(stock);
    if(ui.category!==5)return;
    game.ropeShop(stock);game.extraShop(stock);
    const f=game.family;
    if(f.leader&&f.state.created&&game.renamePass){
      const b=document.createElement("button");b.disabled=!!f.state.familyNameChangeCount;
      b.textContent=b.disabled?"팸명 변경권 · 110루비 (준비 중)":"팸명 변경권 · "+won(fees.family);
      if(game.renamePass&&!b.disabled)b.textContent="팸명 변경권 사용";
      b.onclick=()=>{if(game?.canVisit("shop")){game.useRename();ui.openPanel("shop")}};stock.prepend(b);
    }
  }void game?.fitting.thumbnails(host)},
  onSample:id=>game?.tryOn(id),
  onTransfer: (bank,index)=>game?.transfer(bank,index),
  onExpand: ()=>game?.expand(),
  onGear: index=>game?.gear(index),
  onDeposit: () => game?.deposit(),
  onManage:()=>game?.family.manage(),

  onChat: (message) => game?.sendChat(message),
  onSitToggle: () => game?.toggleSit(),
};

const ui = new GameUI(overlay, handlers);

const arrival=new Onboarding(profile=>game?.start(profile));
const ready=new Promise<void>(resolve=>{
  THREE.DefaultLoadingManager.onProgress=(_,done,total)=>arrival.loading(.92*done/total);
  THREE.DefaultLoadingManager.onLoad=()=>resolve();
});

class AjitGame {
  private readonly scene = new THREE.Scene();
  private readonly camera = new THREE.PerspectiveCamera(52, 1, 0.2, 430);
  private readonly renderer: THREE.WebGLRenderer;
  private readonly world: AjitWorld;
  private editor?:Construction;
  private readonly player = new ChibiCharacter("male");
  private readonly input: InputController;
  private readonly raycaster = new THREE.Raycaster();
  private readonly clock = new THREE.Clock();
  private readonly sun = new THREE.DirectionalLight("#fff0d1", 2.65);
  private readonly fades = new Map<THREE.Material, { opacity: number; transparent: boolean; depthWrite: boolean }>();
  private readonly pack: ResourceStack[] = [];
  private readonly bank: ResourceStack[] = [];
  private readonly playerPosition = new THREE.Vector3(-21, .04, 23);
  private velocityY = 0;
  private grounded = true;
  private seated: Bench | null = null;
  private nearBench: Bench | null = null;
  private sleepCredit=0;
  private sitUiMode: "none" | "near" | "seated" | "bed" = "none";
  private started = false;
  private nickname = "새싹01";
  private gender: Gender = "male";
  private level = 1;
  private xp = 0;
  // 테스트 모드 전용. 실서버에서는 운영자 전용으로 분리하고 서버에서 잔액을 검증한다.
  private money:number=0;
  private activeTool = "호미";
  private readonly map:TownMap;
  private flying=false;
  licenseAt?:number;
  hasMotorcycleLicense=false;
  private motorSpeed=0;
  private mounted=false;
  private get vehicle(){
    const id=this.outfit.selected[6];
    return this.equipped[6]&&this.outfit.owned.includes(id)?samples[id]:undefined;
  }
  private nextJoke=0;
  private seatLabel=(id:string)=>{
    const n=this.neighbours;
    if(!n)return "";
    if(this.mounted&&this.vehicle?.style&&id.startsWith("bot:")&&!n.passenger)return "뒷자리에 태우기";
    return !this.mounted&&!this.indoors&&!this.flying&&this.grounded&&!n.driver&&n.canBoard(id)?"뒷자리 타기":"";
  };
  private board(id:string){
    if(!this.seatLabel(id)||!this.neighbours)return;
    if(id.startsWith("bot:")&&this.demo){
      this.demo.passenger=this.neighbours.passenger=id;this.nextJoke=0;
    }else this.neighbours.board(id);
  }
  private seat(now:number){
    const n=this.neighbours;
    if(!n)return;
    if(this.demo&&!this.demo.enabled&&this.demo.passenger)this.ride(false);
    this.demo?.rider?.sitBehind(this.player);
    n.seat();
    if(this.player.motor&&n.passenger&&this.distanceMoved>.001&&now>=this.nextJoke){
      const lines=["오빠 달료~!","님, 방지턱이요!","님, 제 모자 날아가요~"];
      ui.showSpeech(this.nickname+lines[Math.floor(Math.random()*lines.length)]);
      this.nextJoke=now+12000+Math.random()*8000;
    }
  }
  private ride(on:boolean){
    const item=this.vehicle;
    if(on&&item&&!licensed(item.style,this.hasMotorcycleLicense)){
      if(this.mounted)this.ride(false);
      return ui.toast("오토바이 면허를 먼저 취득하세요.");
    }
    if(on&&(!item||this.indoors||this.flying||!this.grounded))return;
    if(on){if(this.miningNode)this.stopMining();this.standUp();this.player.setSeated(false)}
    if(!on||!item?.style){
      this.neighbours?.exit();
      if(this.demo){this.demo.rider?.endRide();this.demo.passenger=""}
    }
    this.motorSpeed=on?Math.min(4.8,this.distanceMoved*60):0;
    this.mounted=on;
    this.player.mount(on?item?.style:undefined);
    this.flightControls();
  }
  private altitude=0;
  private outfit=wardrobe();
  private get equipped(){return this.outfit.equipped}

  private photo?:Portrait;
  private dressing?:FittingRoom;
  get fitting(){return this.dressing??=new FittingRoom(this.gender)}

  canVisit(name:Service,notify=true){
    const ok=!this.climb&&!this.isBuilding&&!this.indoors&&this.world.clerkDistance(name,this.playerPosition)<=7;
    if(!ok&&notify)ui.toast("가까이 가야 이용할 수 있어요");
    return ok;
  }

  private shopping=false;
  private shopStatus(){
    const {d,p,button}=panel("운영자 무료 구매",shopNotice(reportedVersion));
    button("닫기");
    const retry=button("서버 상태 다시 확인",async()=>{
      retry.disabled=true;
      try{
        await refreshContract();
        if(!d.open)return;
        if(isAdmin()&&available("adminShop")){
          d.close();ui.toast("무료 구매가 연결됐어요. 다시 선택해 주세요.");
        }else p.textContent=shopNotice(reportedVersion);
      }catch{p.textContent=shopNotice(null)}
      finally{retry.disabled=false}
    });
  }

  private checkItem(id:number){
    const item=samples[id];
    if(!item)return "상품 정보를 찾지 못했어요.";
    if(!canUse(id))return "운영자 전용 장비예요.";
    if(this.outfit.owned.includes(id))return "";
    if(!this.canVisit("shop",false))return "상점에 가까이 가야 이용할 수 있어요.";
    if(this.used>=this.packSize)return "가방을 비우고 다시 시도하세요.";
    if(gearPrice(id)===undefined)return "온라인 미지원 상품이에요.";
    if(!direct(id))return "상점 직판 상품이 아니에요. 도감에서 획득처를 확인하세요.";
    if(isAdmin())return available("adminShop")?"":null;
    return "";
  }

  async tryOn(id:number){
    const why=this.checkItem(id);
    if(why===null)return this.shopStatus();
    if(why)return ui.toast(why);
    if(this.shopping)return ui.toast("구매를 처리 중이에요.");
    const account=remote.id,online=remote.active;
    let ready=true;
    if(remote.active&&!this.outfit.owned.includes(id)){
      try{
        const profile=await rpc("my_profile");
        if(!remote.active||remote.id!==account)return;
        this.money=profile.money;this.updateUI();
        ready=isAdmin()?profile.role==="admin"&&available("adminShop"):
          profile.role==="user"&&!!toolFor(id)&&available("toolTiers");
      }
      catch(e){return ui.toast((e as Error).message)}
    }
    try{await this.fitting.show(id,this.outfit,this.money,price=>{if(remote.active===online&&remote.id===account)void this.sample(id,price)},isAdmin(),ready)}
    catch{ui.toast("미리보기를 열지 못했어요. 다시 시도해 주세요.")}
  }

  private async sample(id:number,displayed?:number){
    if(this.shopping)return ui.toast("구매를 처리 중이에요.");
    const why=this.checkItem(id);
    if(why===null)return this.shopStatus();
    if(why)return ui.toast(why);
    this.shopping=true;
    const item=samples[id];
    let bought=false;
    try{
      if(!this.outfit.owned.includes(id)){
        if(remote.active){
          const account=remote.id;
          const pending="가격 확인 준비 중이에요. 구매할 수 없어요.";
          if(displayed===undefined)return ui.toast(pending);
          const check=await Promise.all([db.rpc("ajit_capabilities"),rpc("my_profile")]).catch(()=>null);
          if(!check)return ui.toast(pending);
          const [report,profile]=check;
          const price=verifiedGearPrice(id,profile?.role,report.data);
          if(report.error||price!==displayed||!Number.isSafeInteger(profile?.money)||!remote.active||remote.id!==account||!direct(id))
            return ui.toast(pending);
          if(profile.money<price)return ui.toast("잔액이 부족해요.");
          const row=await rpc("player_action",{op:"buy",sku:"i:"+id});
          if(!row?.items?.some((v:{item_id:string;qty:number})=>v.item_id==="i:"+id&&v.qty>0))throw Error("구매 결과를 확인할 수 없어요.");
          window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
        }else{
          if(!isAdmin()&&this.money<item.price)return ui.toast("잔액이 부족해요.");
          if(!isAdmin())this.money-=item.price;
          this.outfit.owned.push(id);
        }
        bought=true;this.updateUI();
      }
      if(!available("equip"))return ui.toast("가방에 보관 중 · 장착은 서버 업데이트 후 가능해요.");
      if(!isAdmin()&&item.gender!=="unisex"&&item.gender!==this.gender)return ui.toast("가방에 보관했어요. 다른 성별 장비예요.");
      const selected=[...this.outfit.selected],equipped=[...this.outfit.equipped];
      equipped[item.slot]=selected[item.slot]!==id||!equipped[item.slot];
      selected[item.slot]=id;
      if(remote.active)await rpc("equip_player",{ids:selected,active:equipped});
      Object.assign(this.outfit,{selected,equipped});
      if(item.slot===2)this.activeTool=item.name;
      this.applyGear(false);
      ui.toast((bought?"구매 완료 · ":"")+item.name+(equipped[item.slot]?" 장착":" 해제"));
    }catch(e){
      ui.toast((bought?"구매 완료 · 장착 실패 · ":"")+(e as Error).message);
      if(remote.active)window.dispatchEvent(new Event("ajit:sync"));
    }finally{this.shopping=false}
  }

  toggleRide(){if(!this.climb&&!this.circuit?.running)this.ride(!this.mounted)}
  private suppressJump=false;
  private launching=false;
  private flightControls(){
    const allowed=(isAdmin()||(!this.indoors&&hasWings(this.outfit)))&&!this.climb&&!this.isBuilding&&!this.circuit?.running;
    if(!allowed)this.flying=false;
    this.world.flightOpenings(this.playerPosition,this.flying);
    this.input.minPitch=this.flying?-1.15:.04;
    this.input.pitch=Math.max(this.input.pitch,this.input.minPitch);
    const ride=document.querySelector<HTMLButtonElement>("#ride")!;
    ride.classList.toggle("hidden",!this.vehicle||this.indoors||this.flying||!!this.climb);
    ride.textContent=this.mounted?"하차":"탑승";
    const button=document.querySelector<HTMLButtonElement>("#fly")!;
    button.classList.toggle("hidden",!isAdmin()&&!allowed);
    const jump=document.querySelector<HTMLButtonElement>("#jump-button")!;
    jump.classList.toggle("vertical",this.flying);
    const label=this.flying?"▲ 상승 / ▼ 하강 · ◀ ▶ 시점":"점프";
    jump.setAttribute("aria-label",label);jump.querySelector("small")!.textContent=label;
    button.disabled=!allowed;button.textContent=this.flying?"착지":"비행";
  }

  private flightHeading=0;
  toggleFlight(){
    if(!this.started||this.climb||this.circuit?.running||this.transitioning||this.isBuilding||(!isAdmin()&&(this.indoors||!hasWings(this.outfit))))return;
    if(!this.flying){
      this.ride(false);this.stopMining();this.standUp();this.player.setSeated(false);
      this.grounded=false;
      this.flightHeading=this.input.yaw;this.onRoof=false;
      const p=this.playerPosition;
      this.altitude=Math.min(36,p.y+3);
      // Separate the initial clearance from vertical speed integration.
      p.y=Math.max(p.y,this.support(p.x,p.z,p.y+.06)+.38);
      this.launching=true;
    }else this.suppressJump=ui.jumping;
    this.flying=!this.flying;this.velocityY=0;
    this.flightControls();
  }

  private applyGear(save=true){
    if(save&&remote.active&&available("equip"))void rpc("equip_player",{ids:this.outfit.selected,active:this.outfit.equipped}).catch(()=>ui.toast("장비 저장을 확인하세요."));
    if(this.mounted)this.ride(!!this.vehicle);
    this.flightControls();
    this.player.wear(this.outfit,this.activeTool==="초급 곡괭이");

    this.updateUI();
  }
  private savings:Ledger={deposit:0,history:[]};
  localCash(delta:number){
    if(remote.active)throw Error(unavailable);
    const next=transferCash(this.money,this.savings,delta);
    if(delta){
      const {money,deposit,history}=next;
      this.commitFinance(money,this.bag.stage,{deposit,history});
    }
    return next;
  }
  private ruby=0;
  rubyUpgrade(n:number){
    if(remote.active||n!==(this.bag.rubySteps??0)||n>=6)throw Error(unavailable);
    if(rubyRoom(this.bag)<10)throw Error("이미 최대 칸(120칸)이에요");
    const old={ruby:this.ruby,bag:this.bag};
    this.ruby=spendRuby(this.ruby,rubyPacks[Math.min(n,1)].price);
    this.bag={...this.bag,rubySteps:n+1};
    if(!this.savePosition()){Object.assign(this,old);throw Error("저장 실패")}
    this.updateUI();
  }
  localUpgrade(stage:number){
    if(remote.active)throw Error(unavailable);
    const next=upgradeBag(this.money,this.bag.stage,stage);
    this.commitFinance(next.money,next.stage,this.savings);
  }
  private commitFinance(money:number,stage:number,savings:Ledger){
    const old={money:this.money,bag:this.bag,savings:this.savings};
    Object.assign(this,{money,bag:{...this.bag,stage},savings});
    if(!this.savePosition()){Object.assign(this,old);throw Error("저장하지 못했어요. 다시 시도해 주세요.")}
    this.updateUI();
  }
  private expansions=0;
  private get capacity(){return 100+10*this.expansions}

  gear(index:number){
    if(!available("equip"))return ui.toast(unavailable);
    if(index>=3&&(!this.outfit.owned.includes(this.outfit.selected[index])||!canUse(this.outfit.selected[index])))return;
    this.equipped[index]=!this.equipped[index];
    this.applyGear();
  }

  expand(){
    if(!this.canVisit("bank"))return;
    if(remote.active)return ui.toast("서버 보관함 확장은 준비 중이에요. 차감되지 않아요.");
    if(this.expansions>=3)return;
    const price=expansionPrices[this.expansions];
    if(this.money<price){ui.toast("창고 확장에 "+won(price)+"이 필요해요.");return}
    this.money-=price;this.expansions++;this.updateUI();
  }

  private storing=false;
  private async bankMove(withdraw:boolean,sku?:ResourceKind){
    if(this.storing)return;this.storing=true;
    try{
      await rpc("bank_move",{withdraw,sku:sku??null});
      window.dispatchEvent(new Event("ajit:sync"));this.player.trigger("deposit");
    }catch(e){ui.toast((e as Error).message)}
    finally{this.storing=false}
  }
  transfer(fromBank:boolean,index:number){
    if(!this.canVisit("bank"))return;
    const source=fromBank?this.bank:this.pack;
    const dest=fromBank?this.pack:this.bank;
    const item=source[index];
    if(!item)return;
    if(fromBank&&!this.room(item.kind))return ui.toast("가방을 비우고 다시 시도하세요.");
    if(remote.active)return void this.bankMove(fromBank,item.kind);
    const moved=this.store(dest,fromBank?this.packSize:this.capacity,item.kind,item.amount);
    item.amount-=moved;
    if(!item.amount)source.splice(index,1);
    if(!moved)ui.toast("옮길 공간이 부족해요.");
    else this.player.trigger("deposit");
    this.updateUI();
  }
  family!:Family;
  private indoors=false;
  private roomPlot?:Plot;
  private demo?:DemoUsers;
  private doors:Plot[]=[];
  private starterBricks=false;
  private stackLimit(kind:ResourceKind){return bricks.includes(kind)?100:10}
  private transitioning=false;
  private eye=new THREE.Vector3();
  private buildScene=new THREE.Scene();
  private borrowed:THREE.Object3D[]=[];
  private lift=0;
  private entry?:{
    pose:{x:number;y:number;z:number;yaw:number;action:"plan";isBuilding:true};
    camera:[number,number,number];plot:string
  };
  private previousCamera=[Math.PI,.34,8];
  private bag=readBag();
  get packSize(){return capacity(this.bag)}
  private get used(){
    return usedSlots({backpack:this.pack,wardrobe:this.outfit,boxes:this.collection.boxes,ropes:this.ropes,
      ticket:this.family?.personal.ticket,skinTickets:this.skinTickets,renamePass:this.renamePass});
  }
  private lastMineAt = -Infinity;
  private lastInteractAt = 0;
  private fpsFrames = 0;
  private fpsTime = 0;

  constructor() {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: "high-performance" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.65));
    this.renderer.setSize(window.innerWidth, window.innerHeight, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.16;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    worldRoot.append(this.renderer.domElement);

    this.scene.background = new THREE.Color("#d7e9e4");
    const hemi = new THREE.HemisphereLight("#ffffff", "#9aa77d", 2.05);
    this.scene.add(hemi);
    const sun = this.sun;
    sun.position.set(-45, 85, 35);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -52; sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 52; sun.shadow.camera.bottom = -52;
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 220;
    sun.shadow.bias = -0.00008;
    sun.shadow.normalBias = 0.035;
    sun.shadow.camera.updateProjectionMatrix();
    this.scene.add(sun, sun.target);
    this.buildScene.background=new THREE.Color("#c8e0db");
    const workLight=new THREE.DirectionalLight(0xfff2da,2.2);
    workLight.position.set(-4,8,5);
    this.buildScene.add(new THREE.HemisphereLight(0xffffff,0xe2cfb4,1.9),workLight);

    this.world = new AjitWorld(this.scene,this.renderer);
    this.map=new TownMap(this.world,(x,z)=>this.travel(x,z));
    document.querySelector("#rope-climb")!.addEventListener("click",()=>this.useRope());
    document.querySelector("#rope-cancel")!.addEventListener("click",()=>this.reverseClimb(true));
    document.querySelector("#more")!.addEventListener("click",()=>{ui.closePanel();this.family.menu()});
    document.querySelector("#exit-room")!.addEventListener("click",()=>{if(this.inCouncil)this.leaveRoom()});
    document.addEventListener("pointerdown",e=>{
      if(this.player.lying&&(e.target as Element).closest("button:not(#sit-button)"))this.standUp();
    },true);
    const arrange=document.createElement("button");arrange.id="arrange";arrange.textContent="가구 배치 모드";
    arrange.onclick=()=>{
      if(remote.active)return ui.toast("서버 가구 배치는 준비 중이에요.");
      if(this.work.arranging)return this.work.stop();
      const level=this.roomLevel,plot=this.roomPlot;
      this.work.edit(level,()=>this.canArrange()&&this.roomLevel===level&&this.roomPlot===plot&&!remote.active);
    };overlay.append(arrange);
    this.player.root.position.copy(this.playerPosition);
    this.guide.visible=false;this.guide.frustumCulled=false;this.centers.frustumCulled=false;
    this.guide.renderOrder=30;this.centers.renderOrder=31;
    this.centers.instanceMatrix=this.guide.instanceMatrix;
    this.scene.add(this.guide,this.centers);
    this.scene.add(this.player.root);
    this.bindTaps(this.renderer.domElement);
    document.getElementById("enter-build")!.onclick=()=>this.enterBuild();
    document.getElementById("exit-build")!.onclick=()=>this.leaveBuild();
    for(const button of overlay.querySelectorAll<HTMLButtonElement>("[data-lift]")){
      button.onpointerdown=e=>{
        if(!this.isBuilding)return;
        button.setPointerCapture(e.pointerId);this.lift=Number(button.dataset.lift);
      };
      button.onlostpointercapture=()=>this.lift=0;
    }
    ui.joystick.addEventListener("pointerdown",()=>this.stopMining());
    this.input = new InputController(this.renderer.domElement, ui.joystick, ui.knob);
    setupHUD();
    this.resize();
    new ResizeObserver(()=>this.resize()).observe(worldRoot);
    window.addEventListener("resize", () => this.resize());
    window.addEventListener("orientationchange", () => window.setTimeout(() => this.resize(), 120));
    window.addEventListener("keydown", (event) => {
      if(event.target instanceof HTMLInputElement)return;
      if (event.key.toLowerCase() === "v") this.resetCamera();
    });
    window.addEventListener("blur",()=>{this.lift=0});
    this.updateUI();
  }

  private lastSave=0;
  private absence=new Absence();
  private pausedAt?:number;
  private lifecycle(source:string,hidden:boolean){
    const action=this.absence.change(source,hidden);
    const now=performance.now();
    if(action==="pause"){
      this.pausedAt=now;
      // Settle a due impact once, before freezing the remaining swing time.
      if(now>=this.impactAt)this.updateMining(now,0);
      this.savePosition();
    }else if(action==="resume"){
      const elapsed=now-this.pausedAt!;
      this.lastMineAt+=elapsed;
      this.impactAt+=elapsed;
      this.pausedAt=undefined;
    }else if(action==="expire")void this.reconnect();
  }

  private async reconnect(){
    const popup=document.createElement("dialog");
    popup.id="reconnect";
    popup.innerHTML='<p>장시간 자리를 비워 접속이 종료되었습니다. 다시 접속합니다.</p><button disabled>다시 접속</button>';
    popup.oncancel=e=>e.preventDefault();
    document.body.append(popup);popup.showModal();
    const button=popup.querySelector("button")!;
    const partner=this.market.trading;
    const finish=async()=>{
      button.disabled=true;
      try{
        if(await this.market.cancelTrade(partner)===false||!this.savePosition())throw Error();
        // Keep the identity so loading resumes the same regional profile.
        button.onclick=()=>location.reload();
        setTimeout(()=>location.reload(),5000);
      }catch{
        button.textContent="저장 다시 시도";
        button.onclick=finish;
      }
      button.disabled=false;
    };
    await finish();
  }

  private pendingRoof?:{x:number;y:number;z:number;spawn:THREE.Vector3};
  private savePosition=()=>{
    if(!this.started)return;
    const {x,y,z}=this.playerPosition;
    const safe=!this.pendingRoof&&!this.circuit?.running&&!this.climb&&!this.isBuilding&&!this.indoors&&this.grounded&&!this.seated&&!this.world.blocked(x,z,y);
    try{
      this.family.recordLevel(this.level);
      const now=this.pausedAt??performance.now();
      const mining=this.miningNode?{
        node:this.miningNode.name,strikes:this.strikes,blows:this.blows,pushLimit:this.pushLimit,tied:this.tied,
        elapsed:Number.isFinite(this.lastMineAt)?Math.max(0,now-this.lastMineAt):3600,
        impact:Number.isFinite(this.impactAt)?Math.max(0,this.impactAt-now):null
      }:undefined;
      arrival.saveProgress({ruby:this.ruby,bag:this.bag,savings:this.savings,skinTickets:this.skinTickets,licenseAt:this.licenseAt,hasMotorcycleLicense:this.hasMotorcycleLicense,mining,pendingMine:this.pending?.key,ropes:this.ropes,ropeWear:this.wear,furnishings:this.work.stock,collection:this.collection,starterBricks:this.starterBricks,xp:this.xp,money:this.money,pack:this.pack,bank:this.bank,expansions:this.expansions,
        tool:this.activeTool,wardrobe:this.outfit,family:this.family.personal,
        ...(safe?{location:{x,y,z,yaw:this.input.yaw,facing:this.player.root.rotation.y}}:{})});
      return true;
    }catch{ui.toast("진행도를 저장할 수 없어요. 기기 저장 공간을 확인해 주세요.");return false}
  };

  start(profile:Profile):void{
    const {nickname,gender,city,xp,location}=profile;
    configureRole(remote.active&&remote.admin);this.player.setOperator(isAdmin());
    remote.hidden=isAdmin();this.player.transparentOperator(remote.hidden);
    window.addEventListener("ajit:visibility",()=>{
      if(!isAdmin())return;
      this.player.transparentOperator(remote.hidden);this.neighbours?.visibility();
    });
    this.skinTickets=profile.skinTickets??0;
    this.licenseAt=profile.licenseAt;
    this.hasMotorcycleLicense=isAdmin()||profile.hasMotorcycleLicense===true;
    this.ruby=remote.active?0:profile.ruby??0;this.ropes=profile.ropes??0;this.wear=profile.ropeWear??0;
    this.work.stock=profile.furnishings??[];
    this.scene.add(this.rope);
    this.collection=profile.collection??fresh();
    this.money=profile.money??this.money;
    this.pack.push(...profile.pack??[]);this.bank.push(...profile.bank??[]);
    this.bag=remote.active&&profile.bag?profile.bag:readBag({bag_stage:profile.bag?.stage});
    this.savings=profile.savings??{deposit:0,history:[]};
    if(!remote.active)this.bag.rubySteps=Math.max(0,Math.min(6,Math.floor(profile.bag?.rubySteps??0)));
    this.expansions=profile.expansions??0;
    this.starterBricks=!!profile.starterBricks;

    this.family=new Family(profile,this.world.plots,{
      openPanel:name=>ui.openPanel(name),level:()=>this.level,
      assistant:()=>this.planGM(""),
      transfer:(i,n)=>{
        if(i>=bricks.length){this.work.stock[i-6]=(this.work.stock[i-6]??0)+n;return true}
        if(n>0)return this.room(bricks[i])>=n&&this.addResource(bricks[i],n)===n;
        return this.removeResource(bricks[i],-n);
      },
      settings:host=>personalize(host),
      profile:host=>{
        showProfile(host,this.person(),profile,this.money,()=>editName(profile,this.money,n=>!!this.market.find(n),async n=>{
          if(profile.nameChanges||this.money<fees.nickname)return;
          if(remote.active){
            try{await rpc("rename_player",{nick:n})}catch(e){ui.toast((e as Error).message);return}
          }
          this.money-=fees.nickname;profile.nameChanges=1;
          this.nickname=profile.nickname=n;this.family.changeNickname(n);
          ui.setProfile(n,city,serverFor(profile));this.updateUI();this.family.menu();
        }));
        host.append(document.createTextNode("루비 "+this.ruby.toLocaleString("ko-KR")));
        this.market.preview(host.querySelector("canvas")!);
      },
      grant:key=>{
        if(!isAdmin()||!enabled(key,"admin"))return;
        if(remote.active){
          void rpc("commerce_action",{op:"gift",target:remote.id,sku:key,amount:1})
            .then(()=>ui.toast("우편함으로 지급했어요.")).catch(e=>ui.toast(e.message));
          return;
        }
        const item=byKey.get(key)!;this.receive(item);this.applyGear();
        ui.toast(item.name+" 지급 완료");
      },
      camera:()=>this.resetCamera(),exchange:tab=>this.market.open(tab),
      balance:()=>this.money,report:()=>ui.openPanel("report"),credit:amount=>this.money+=amount,nearEstate:()=>this.canVisit("estate"),
      pay:(n=50000)=>{if(this.money<n)return false;this.money-=n;return true},
      move:build=>this.visit(build),inside:()=>this.indoors,
      logout:()=>void arrival.signOut(),region:()=>arrival.changeRegion(),rank:()=>ui.openPanel("ranking"),sync:()=>this.syncFamily()
    });
    this.editor=new Construction(this.world,this.family,this.buildScene,{
      notify:text=>ui.toast(text),
      count:k=>(this.family.state.warehouse?.[bricks.indexOf(k)]??0)+this.pack.reduce((n,s)=>n+(s.kind===k?s.amount:0),0),
      consume:kind=>{
        if(!this.isBuilding||!this.family.ownsPlot())return false;
        const stock=this.family.state.warehouse,i=bricks.indexOf(kind);
        if(stock&&stock[i]>0){stock[i]--;return true}
        return this.removeResource(kind,1);
      }
    });
    this.syncFamily();
    this.outfit=wardrobe(profile.wardrobe);
    if((!remote.active||profile.tool==="초급 곡괭이"&&isAdmin())&&this.outfit.selected[2]<0&&!this.outfit.owned.includes(starterTool)){
      this.outfit.owned.push(starterTool);
      this.outfit.selected[2]=starterTool;
    }
    this.activeTool=samples[this.outfit.selected[2]]?.name??"호미";
    this.player.wear(this.outfit,this.activeTool==="초급 곡괭이");
    if(location&&[location.x,location.y,location.z,location.yaw].every(Number.isFinite)){
      this.playerPosition.copy(this.world.safePosition(location.x,location.z,location.y));
      // Live plot snapshots arrive after login. Never overwrite a saved roof
      // with the empty pad while the first family refresh is in flight.
      if(remote.active&&location.y>=floorY+STOREY-.01&&this.playerPosition.y<location.y-.1){
        this.pendingRoof={...location,spawn:this.playerPosition.clone()};
      }
      this.input.yaw=location.yaw;
      this.player.root.rotation.y=Number.isFinite(location.facing)?location.facing:0;
    }
    for(const event of ["pagehide","blur","ajit:flush"])window.addEventListener(event,this.savePosition);

    this.xp=xp;
    this.level=levelForXp(xp);
    this.setGender(gender);
    this.photo=new Portrait(this.renderer,gender);
    this.flightControls();
    ui.setProfile(nickname,city,serverFor(profile));
    this.updateUI();
    this.nickname = nickname;
    this.started = true;
    this.pending=byKey.get(profile.pendingMine??"")??null;
    const saved=profile.mining;
    const node=this.world.miningNodes.find(n=>n.name===saved?.node);
    if(saved&&node&&node.position.distanceTo(this.playerPosition)<=4.7){
      this.miningNode=node;this.anchor.copy(this.playerPosition);
      this.strikes=saved.strikes;this.blows=saved.blows;this.pushLimit=saved.pushLimit;
      this.tied=saved.tied&&this.ropes>0;
      if(this.tied)this.rope.tie(this.rockPoint(node,.65,1.28).addScaledVector(node.getWorldDirection(new THREE.Vector3()),.095),node.rotation.y);
      const now=performance.now();
      this.lastMineAt=now-saved.elapsed;
      this.impactAt=saved.impact===null?Infinity:now+saved.impact;
    }
    if(remote.active){
      let revision=0;
      const sync=async(event?:Event)=>{
        const request=++revision;
        try{
          const row=(event instanceof CustomEvent?event.detail:null)??await rpc("my_profile");
          if(request!==revision)return;
          this.bag=readBag(row);this.ruby=Number(row.ruby??0);
          this.collection.boxes=serverBoxes(row.items);
          this.ropes=row.items.find((i:{item_id:string})=>i.item_id==="s:rope")?.qty??0;
          this.bank.splice(0,this.bank.length,...row.bank);
          this.money=row.money;this.hasMotorcycleLicense=isAdmin()||row.has_motorcycle_license;this.skinTickets=row.tickets;
          if(row.license_at)this.licenseAt=Date.parse(row.license_at);
          this.pack.splice(0,this.pack.length,...row.pack);
          this.outfit.owned=serverGear(row.items);
          this.outfit=wardrobe(this.outfit);
          this.player.wear(this.outfit);this.updateUI();
        }catch{ui.toast("서버 동기화가 지연되고 있어요.")}
      };
      window.addEventListener("ajit:sync",sync);
      window.addEventListener("ajit:try-lot",event=>{
        const id=(event as CustomEvent<number>).detail;
        if(samples[id])void this.fitting.show(id,this.outfit,this.money).catch(()=>ui.toast("미리보기를 열 수 없어요."));
      });
      const live=db.channel("town-events");
      for(const table of ["deals","plots","license_passes","stunt_scores"])
        live.on("postgres_changes",{schema:"public",event:"*",table},()=>{if(table==="deals")ui.toast("거래 상태가 변경됐어요.");void sync()});
      live.subscribe();
    }
    this.startMarket(remote.active?"suwon-gwonseon":serverFor(profile));
    document.addEventListener("visibilitychange",()=>this.lifecycle("web",document.hidden));
    if(document.hidden)this.lifecycle("web",true);
    if(Capacitor.isNativePlatform()&&Capacitor.isPluginAvailable("App")){
      void App.addListener("appStateChange",s=>this.lifecycle("native",!s.isActive)).catch(console.warn);
    }
    watchUpdates();
    this.savePosition();
    this.animate();
    ui.setMessage(`${nickname} · ${city} 광장에 도착했어요`,1800);
  }

  setGender(gender: Gender): void {
    this.gender = gender;
    this.player.setGender(gender);
  }

  private swingAt=-Infinity;
  private swingIndex=0;
  attack(held=false){
    if(!this.started||this.isBuilding||this.mounted||this.climb||this.seated||this.circuit?.running||this.miningNode)return;
    if(!this.equipped[2]||!samples[this.outfit.selected[2]]){
      if(!held)ui.toast("도구를 장착해 주세요.");return;
    }
    const now=performance.now(),gap=now-this.swingAt;
    if(gap<swingDuration(this.outfit.selected[2]))return;
    this.swingIndex=(!held&&gap>1000)||!Number.isFinite(gap)?0:(this.swingIndex+1)%3;this.swingAt=now;
    this.player.swing(now,this.swingIndex);
  }
  private railJump=false;
  jump(): void {
    if(this.onRoof&&!this.flying)return;
    if (!this.started||this.climb) return;
    if(this.flying){this.altitude=Math.min(36,this.altitude+.75);return}
    if (this.seated) this.standUp();
    if (!this.grounded) return;
    if(this.miningNode)this.stopMining();
    this.railJump=this.indoors;
    this.velocityY = 6.8;
    this.grounded = false;
    this.player.trigger("jump");
  }

  private tutor=new Capsule()
  private contact=""
  private hold=0
  private cool=0
  private get others(){return [...this.demo?.roots??[],...this.neighbours?.roots??[]]}
  private nearby(id:string){
    const actor=this.others.find(r=>r.userData.peer===id);
    return !!actor&&!this.isBuilding&&!this.indoors&&actor.position.distanceTo(this.playerPosition)<=3;
  }
  private collide(dt:number,dx:number,dz:number){
    const p=this.playerPosition;
    let touching="";
    this.cool=Math.max(0,this.cool-dt);
    for(const root of [...this.others,this.tutor.root]){
      const id=root.userData.peer,a=root.position;
      if(!root.visible||Math.abs(p.y-a.y)>1.85||id&&(id===this.neighbours?.passenger||id===this.neighbours?.driver))continue;
      const dist=Math.hypot(p.x-a.x,p.z-a.z);if(dist>.84)continue;
      const x=dist?(a.x-p.x)/dist:1,z=dist?(a.z-p.z)/dist:0;
      if(!this.miningNode||dx||dz)this.world.slide(p,x*(dist-.85),z*(dist-.85));
      if(!id||dx*x+dz*z<=0||this.cool)continue;
      touching=id;this.hold=this.contact===id?this.hold+dt:dt;
      if(this.hold>=2){
        const length=this.market.busy(id)?.5:2;
        if(id.startsWith("bot:"))this.demo?.shove(id,x*length,z*length);
        else this.neighbours?.shove(id,x*length,z*length);
        this.hold=0;this.cool=2;
      }
    }
    this.contact=touching;
  }
  market!:Market;
  private neighbours?:Neighbours;
  private collection=fresh();
  private speedMultiplier=1;
  private photos=new Map<string,Portrait>();
  private person=():Person=>({licenseAt:this.licenseAt,id:remote.active?"ajit.phase1.fam."+remote.id:this.family.key,name:this.nickname,level:this.level,gender:this.gender,
    store:this.family.linked?.name,family:this.family.state.created?this.family.name:"",gear:this.outfit});
  private circuit?:Circuit;
  private startMarket(region:string){
    this.seatRegion=region;
    this.circuit=new Circuit(this.scene,region,{
      renderer:this.renderer,id:this.family.key,guest:()=>this.neighbours?.passenger.replace("ajit.phase1.fam.","")||null,
      token:t=>{if(this.neighbours)this.neighbours.run=t},
      name:()=>this.nickname,style:()=>this.vehicle?.style||this.outfit.owned.map(id=>samples[id]).find(v=>v?.slot===6&&v.style>0)?.style||0,
      veteran:()=>this.neighbours?.people.find(p=>p.id===this.neighbours?.passenger)?.licenseAt,
      allowed:()=>!this.climb&&!this.isBuilding&&!this.indoors&&!this.onRoof&&!this.transitioning&&!this.neighbours?.driver&&!this.market?.trading,
      pay:delta=>{if(this.money+delta<0)return false;this.money+=delta;this.updateUI();return true},
      license:()=>{this.licenseAt??=Date.now();this.hasMotorcycleLicense=true;this.updateUI()},
      duo:()=>this.player.motor&&!!this.neighbours?.passenger,
      enter:style=>{
        if(!this.neighbours?.passenger)this.ride(false);
        this.stopMining();this.standUp();this.route=undefined;this.flying=false;
        this.relocate(this.circuit!.index?87:-87,89,Math.PI);
        this.playerPosition.y=.06;
        if(!this.circuit!.stuntRide)this.playerPosition.copy(this.circuit!.yardOrigin);
        this.mounted=true;this.player.mount(style);
        overlay.classList.add("racing");
      },
      exit:(x,z)=>{overlay.classList.remove("racing");this.ride(false);this.relocate(x,z);this.updateUI()},
      tell:msg=>{ui.announce(msg);ui.toast(msg)}
    },this.player);
    this.neighbours=new Neighbours(region,this.scene,this.person().id,this.player);
    this.tutor.root.position.copy(this.world.safePosition(-3,9,1));this.scene.add(this.tutor.root);tag(this.tutor.root,undefined,[]);
    this.neighbours.push=(x,z)=>{
      if(this.climb||this.circuit?.running||this.indoors||this.isBuilding||this.cool||this.onRoof||this.interrupted())return;
      const p=this.playerPosition,start=p.clone(),other=this.others.find(o=>o.userData.peer===this.market.trading);
      const v=new THREE.Vector3(x,0,z).clampLength(0,2).multiplyScalar(1-(isAdmin()?100:stats(this.outfit)[3])/100);
      this.world.slide(p,v.x,v.z);
      if(other&&p.distanceTo(other.position)>1.4){
        const target=p.clone().sub(other.position).setLength(1.4).add(other.position);
        p.copy(start);this.world.slide(p,target.x-p.x,target.z-p.z);
        if(p.distanceTo(other.position)>1.41)p.copy(start);
      }
      this.cool=2;
    };
    this.market=new Market(region,{misc:()=>({
        rope:this.ropes,family:Number(this.family.state.ticket),hoe:1,
        ...Object.fromEntries(this.work.stock.flatMap((n,i)=>n?[["d:"+i,n]]:[]))
      }),receive:key=>this.receive(byKey.get(key)!),near:id=>this.nearby(id),
      thumbnails:host=>void this.fitting.thumbnails(host),seatLabel:this.seatLabel,board:id=>this.board(id),person:this.person,demos:()=>[...this.demo?.people??[],...this.neighbours?.people??[]],
      pack:this.pack,capacity:()=>this.packSize,collection:this.collection,balance:()=>this.money,pay:n=>this.money+=n,
      location:()=>({pos_x:this.playerPosition.x,pos_z:this.playerPosition.z}),shop:()=>this.canVisit("shop",false),save:()=>{
        this.activeTool=samples[this.outfit.selected[2]]?.name??"호미";
        this.applyGear();
      },
      equip:id=>{if(this.outfit.owned.includes(id))this.sample(id)},
      portrait:(person,canvas)=>{
        let photo=this.photos.get(person.gender);
        if(!photo){photo=new Portrait(this.renderer,person.gender);this.photos.set(person.gender,photo)}
        void photo.refresh(person.gear,canvas,isAdmin()&&person.id===this.person().id);
      },
      announce:s=>ui.announce(s),toast:s=>ui.toast(s),command:s=>this.sendChat(s)
    });
  }
  private planGM(raw:string){
    assistant(raw,this.family.key,this.nickname,async(p:Plan)=>{
      if(!isAdmin())throw Error("권한이 없어요.");
      if(p.fn==="buildHouse"||p.fn==="clearPlot"||p.fn==="closeAuction")return this.family.previewCommand(p);
      if(p.fn==="setItemDistribution"){
        const rules=snapshot(),old=rules[p.itemId][p.source];rules[p.itemId][p.source]=p.on;saveRules(rules);
        return Object.assign(()=>{const r=snapshot();r[p.itemId][p.source]=old;saveRules(r)},{before:old});
      }
      if(p.fn==="sendNotice"){
        const key="ajit.notice",old=localStorage.getItem(key);
        localStorage.setItem(key,p.body);ui.announce(p.body);
        return Object.assign(()=>{if(old)localStorage.setItem(key,old);else localStorage.removeItem(key);ui.announce("공지 철회 · "+p.body)},{before:old});
      }
      if(p.userId!==this.nickname&&p.userId!==this.family.key)throw Error("미리보기에서는 현재 계정만 지급할 수 있어요.");
      if(p.fn==="grantMoney"){
        const before=this.money;
        if(before+p.amount<0)throw Error("잔액이 부족해요");
        this.money+=p.amount;this.updateUI();
        return Object.assign(()=>{this.money=before;this.updateUI()},{before});
      }
      const item=byKey.get(p.itemId)!;
      if(Object.hasOwn(goods,item.key)&&this.room(item.key as ResourceKind)<p.qty)throw Error("가방 공간이 부족해요.");
      if(["family","rename"].includes(item.key))throw Error("구매권은 상점을 이용하세요.");
      const before=structuredClone({outfit:this.outfit,pack:this.pack,c:this.collection,stock:this.work.stock,ropes:this.ropes});
      for(let i=0;i<p.qty;i++)this.receive(item);
      this.applyGear();
      return Object.assign(()=>{this.outfit=before.outfit;this.pack.splice(0,this.pack.length,...before.pack);
        Object.assign(this.collection,before.c);this.work.stock=before.stock;this.ropes=before.ropes;this.applyGear()},{before});
    });
  }
  private granting=false;
  private async grantCash(amount:number){
    if(!isAdmin()||this.granting||!remote.active)return;
    if(amount>10000000)return ui.toast("한 번에 1,000만원까지 지급할 수 있어요.");
    this.granting=true;
    try{
      const plan=await rpc("gm_task",{op:"plan",task:null,params:{fn:"grantMoney",userId:remote.id,amount},prompt:"/돈 "+amount});
      await rpc("gm_task",{op:"apply",task:plan.planId,params:{},prompt:""});
      window.dispatchEvent(new Event("ajit:sync"));ui.toast(won(amount)+" 지급 완료");
    }catch(e){ui.toast((e as Error).message)}finally{this.granting=false}
  }
  private command(line:string){
    if(!isAdmin())return ui.toast("권한이 없어요");
    const [cmd,a="",b=""]=line.slice(1).trim().split(/\s+/);
    const n=Number(a),amount=Number(b),bad=()=>ui.toast("입력값을 확인하세요 · /도움말");
    const give=(id:number)=>{
      if(!enabled("i:"+id,"admin"))return;
      if(!this.outfit.owned.includes(id))this.outfit.owned.push(id);
      const slot=samples[id].slot;this.outfit.selected[slot]=id;this.equipped[slot]=true;
      if(slot===2)this.activeTool=samples[id].name;
    };
    if(cmd==="돈"&&positive(n)){if(remote.active)return void this.grantCash(n);this.money+=n}
    else if(cmd==="레벨"&&positive(n)){this.xp=Math.ceil(xpForLevel(n));this.level=levelForXp(this.xp)}
    else if(cmd==="속도"&&n>0&&n<=10)this.speedMultiplier=n;
    else if((cmd==="상자"||cmd==="행운상자")&&/^\+?[1-5]$/.test(a)&&positive(amount)&&enabled("b:"+n,"admin"))this.collection.boxes[n-1]+=amount;
    else if(["벽돌","광물","상점재고"].includes(cmd)){
      const aliases:Record<string,ResourceKind>={점토:"brick",빨간:"brick",황금:"gold",풀:"ginseng",곤충:"bug",희귀곤충:"beetle",희귀풀:"ginseng",돌:"stone"};
      const pool=cmd==="광물"?kinds.filter(k=>!bricks.includes(k)):bricks;
      const keys=pool.filter(k=>enabled(k,"admin")).filter(k=>a==="전체"||k===a||aliases[a]===k||goods[k][0].replaceAll(" ","").startsWith(a));
      if(!keys.length||!a||!b||!(positive(amount)||cmd==="상점재고"&&amount===0))return bad();
      if(cmd==="상점재고"){void this.market.adminStock(keys,amount);return}
      for(const kind of keys){
        const s=this.pack.find(s=>s.kind===kind);
        if(s)s.amount+=amount;else this.pack.push({kind,amount});
      }
    }else if(cmd==="아이템"&&a&&samples[n]&&enabled("i:"+n,"admin")&&positive(b?amount:1)&&amount<=1000){
      for(let i=0;i<(b?amount:1);i++)this.outfit.owned.push(n);
    }else if(cmd==="날개")give(operatorIds.find(i=>samples[i].slot===5)!);
    else if(cmd==="운영자세트")operatorIds.forEach(give);
    else if(cmd==="날기"){
      if(this.indoors||this.isBuilding)return bad();

      this.toggleFlight();
    }else if(cmd==="이동"){
      if(this.indoors||this.isBuilding||this.transitioning)return bad();
      const service=({상점:"shop",은행:"bank",부동산:"estate",외모상점:"beauty"} as Record<string,string>)[a];
      const clerk=this.world.staff.find(s=>s.service===service)?.npc.position;
      const mine=this.world.miningNodes[0].position;
      const lot=this.world.plots.find(p=>p.number===Number(a.replace(/^부지/,"")));
      const coords=a.split(",").map(Number);
      const point=clerk?[clerk.x,clerk.z+2]:a==="광산"?[mine.x+2,mine.z]:lot?[lot.x,lot.z+6.6]:coords;
      if(point.length!==2||!point.every(Number.isFinite))return bad();
      const p=this.world.safePosition(point[0],point[1],1);this.stopMining();this.relocate(p.x,p.z);
    }else if(cmd==="공지"&&a)ui.announce(line.slice(3).trim());
    else if(cmd==="건물완공"||cmd==="건물초기화"){
      if(!this.family.ownsPlot()||this.indoors)return bad();
      return this.family.testBuilding(cmd==="건물완공"?"fill":"clear");
    }else if(cmd==="가상유저"&&this.demo&&["켜기","끄기"].includes(a))this.demo.enabled=a==="켜기";
    else if(cmd==="경매마감"){void this.family.closeMonth(true);return}
    else if(cmd==="경매초기화"){void this.market.clearAuctions();return}
    else if(cmd==="도감해금")this.collection.seen=samples.map((_,i)=>i);
    else if(cmd==="친구추가"||cmd==="거래"){
      const person=this.market.find(a);if(!person)return bad();
      if(cmd==="거래")return this.market.open("거래",person.id);
      return this.market.friend(person.id);
    }else if(cmd==="도움말")return this.market.open("명령어");
    else return this.planGM(line);
    this.applyGear();ui.toast(cmd+" 적용 완료");
  }
  private gather(dt:number){
    if(this.indoors||this.isBuilding||!this.grounded||!this.distanceMoved||document.hidden)return;
    for(const item of ["bug","herb"]){
      if(Math.random()>=FIELD_PER_HOUR*dt/3600*(1+(isAdmin()?100:stats(this.outfit)[2])/100))continue;
      const kind=item==="bug"?insects[Math.floor(Math.random()*insects.length)]:"ginseng";
      if(enabled(kind,"mine")&&this.addResource(kind,1)){ui.setMessage(goods[kind][0]+" 채집");this.updateUI()}
    }
  }
  sendChat(message: string): void {
    if(/^@아지트(?:\s|$)/.test(message.trim()))return tutorial(message.trim().slice(4).trim());
    if(message.trim().startsWith("/"))return this.command(message.trim());
    ui.addChat(this.nickname, message, true);
    if(ui.isPublic)ui.showSpeech(message);
  }

  relocate(x: number, z: number, yaw?: number, pitch?: number, distance?: number): void {
    if (this.seated) this.standUp();
    if(this.climb?.pending)return;
    if(this.climb){this.climb=undefined;this.rope.visible=false}
    this.pendingRoof=undefined;this.onRoof=this.flying=false;this.flightControls();
    this.playerPosition.set(x, this.world.supportHeight(x, z, 1), z);
    this.velocityY = 0; this.grounded = true; this.started = true;
    if (yaw !== undefined) this.input.yaw = yaw;
    if (pitch !== undefined) this.input.pitch = pitch;
    if (distance !== undefined) this.input.distance = distance;
    this.player.root.position.copy(this.playerPosition);
  }

  debugState() {
    return { x: this.playerPosition.x, y: this.playerPosition.y, z: this.playerPosition.z, grounded: this.grounded, seated: !!this.seated, nearBench: this.nearBench ? [this.nearBench.x, this.nearBench.z] : null };
  }

  debugStaff() {
    return this.world.staff.map((s) => ({ service:s.service,shop:s.service==="shop", pos: s.npc.position.toArray().map((v) => Math.round(v * 100) / 100), children: s.npc.children.length, visible: s.npc.visible }));
  }

  private seatPosition(bench: Bench): THREE.Vector3 {
    if(bench.bed)return new THREE.Vector3(bench.x+Math.sin(bench.facing),bench.seatY,bench.z+Math.cos(bench.facing));
    // Root (feet origin) so the folded hips rest on the seat top with the shins hanging clear of the front edge.
    const rootY = bench.seatY + .115 - this.player.hipHeight;
    return new THREE.Vector3(bench.x+Math.sin(bench.facing)*.16, rootY, bench.z+Math.cos(bench.facing)*.16);
  }

  // Peers in private interiors have no world mesh. Keep their seats leased
  // independently of visibility and expire abandoned browser sessions.
  private lease="";
  private leaseId=crypto.randomUUID();
  private renewAt=0;
  private seatRegion="";
  private seatKey(b:Bench){
    const room=this.inCouncil?"council":this.indoors?this.roomPlot?.id+"."+this.roomLevel:"park";
    return ["ajit.seat",this.seatRegion,room,b.x.toFixed(3),b.z.toFixed(3)].join(".");
  }
  private available(key:string){
    const [id,end]=(localStorage.getItem(key)??"").split("/");
    return !id||id===this.leaseId||!(Number(end)>Date.now());
  }
  private renewSeat(){
    if(!this.lease||Date.now()<this.renewAt)return;
    if(!this.available(this.lease)){this.standUp();return}
    localStorage.setItem(this.lease,this.leaseId+"/"+(Date.now()+5000));
    this.renewAt=Date.now()+1200;
  }
  private closestBench():Bench|null{
    if(this.inCouncil)return this.chamber!.nearest(this.playerPosition,this.councilPass);
    if(!this.indoors)return this.world.nearestBench(this.playerPosition);
    let best:Bench|null=null,distance=2.35;
    for(const p of this.layout.items){
      const kind=pieces.get(p.id)?.k,bed=isBed(p.id)&&(!paired.has(p.id)||!!p.suite);
      if(!bed&&kind!==1&&kind!==9&&![15,17,24,30,33].includes(p.id))continue;
      const x=this.world.house.origin.x+p.x*this.pitchCell,z=this.world.house.origin.z+p.z*this.pitchCell,d=Math.hypot(x-this.playerPosition.x,z-this.playerPosition.z);
      if(d>=distance)continue;
      const facing=p.turn*Math.PI/2,seatY=this.world.house.origin.y+(p.id===17?.5:.76);
      best=bed?{x,z,facing,seatY:this.world.house.origin.y+1.24,bed:true}:{x,z,facing,seatY,seats:seats(x,z,facing,[15,24,33].includes(p.id)?2.35:.81,seatY)};
      distance=d;
    }
    return best;
  }
  private sitOn(bench: Bench): void {
    const distance=(p:{x:number;z:number})=>Math.hypot(p.x-this.playerPosition.x,p.z-this.playerPosition.z);
    const free=(bench.seats??[bench]).filter(b=>this.available(this.seatKey(b))&&(this.indoors||!this.others.some(o=>o.visible&&Math.hypot(b.x-o.position.x,b.z-o.position.z)<.71)));
    if(!free.length)return ui.toast("자리가 꽉 찼어요.");
    bench=free.sort((a,b)=>distance(a)-distance(b))[0];
    this.stopMining();
    this.ride(false);
    this.beforeSeat.copy(this.playerPosition);
    this.seated = bench;
    this.lease=this.seatKey(bench);this.renewAt=0;this.renewSeat();
    this.velocityY = 0;
    this.grounded = true;
    this.player.root.rotation.y = bench.facing;
    this.player.lying=!!bench.bed;this.player.setSeated(!bench.bed, false);
  }

  standUp(): void {
    if (!this.seated) return;
    const bench = this.seated;
    if(this.lease&&localStorage.getItem(this.lease)?.startsWith(this.leaseId+"/"))localStorage.removeItem(this.lease);
    this.lease="";
    this.seated = null;this.player.lying=false;
    this.player.setSeated(false, false);
    const x=bench.x+Math.sin(bench.facing)*1.15,z=bench.z+Math.cos(bench.facing)*1.15;
    if(this.inCouncil){
      this.playerPosition.copy(this.beforeSeat);
      this.chamber!.move(this.playerPosition,0,0,this.councilPass);
      this.playerPosition.y=chamberFloor(this.playerPosition.x,this.playerPosition.z);
    }else if(bench.bed)this.playerPosition.copy(this.beforeSeat);
    else if(this.indoors){this.playerPosition.set(x,this.world.house.origin.y,z);this.world.house.slide(this.playerPosition,0,0)}
    else this.playerPosition.copy(this.world.safePosition(x,z,Math.max(0,bench.seatY-.54)));
    this.velocityY = 0;
    this.grounded = true;
  }

  toggleSit(): void {
    if (!this.started||this.climb||this.flying) return;
    if (this.seated) { this.standUp(); return; }
    const bench = this.closestBench();
    if (bench) this.sitOn(bench);
  }

  private distanceMoved=0;
  private guide=new THREE.InstancedMesh(new THREE.RingGeometry(.235,.31,24).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xfffdf1,opacity:.52,transparent:true,depthTest:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,depthWrite:false}),1024);
  private centers=new THREE.InstancedMesh(new THREE.CircleGeometry(.235,24).rotateX(-Math.PI/2),
    new THREE.MeshBasicMaterial({color:0xb4edcf,opacity:.54,transparent:true,depthTest:true,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1,depthWrite:false}),1024);
  private drawGuide(){
    const dots=this.guide;
    dots.count=0;
    let start=this.playerPosition,along=.55;
    const m=new THREE.Matrix4();
    for(const end of this.route?.points??[]){
      const dx=end.x-start.x,dz=end.z-start.z,len=Math.hypot(dx,dz);
      for(;along<=len&&dots.count<1024;along+=1.04){
        const x=start.x+dx*along/len,z=start.z+dz*along/len;
        dots.setMatrixAt(dots.count++,m.makeTranslation(x,this.world.supportHeight(x,z,1)+.025,z));
      }
      along-=len;start=end;
      if(dots.count===1024)break;
    }
    this.centers.count=dots.count;
    dots.visible=this.centers.visible=dots.count>0;
    dots.instanceMatrix.needsUpdate=true;
  }
  private route?: {target?:THREE.Group;points:THREE.Vector3[]};
  private travel(x:number,z:number){
    if(this.circuit?.running)return;
    if(this.climb||this.onRoof||this.indoors||!this.grounded)return ui.toast("야외 지상에서 출발하세요");
    this.stopMining();this.standUp();
    const goal=this.world.safePosition(x,z,0);
    goal.y=0;
    const points=miningRoute(this.world,this.playerPosition,goal,true);
    if(!points.length)return ui.toast("도착할 수 없는 위치예요");
    this.route={points};
    ui.setMessage("목적지로 달리는 중",1800);
  }

  private bindTaps(canvas:HTMLCanvasElement){
    let down:PointerEvent|undefined;
    canvas.addEventListener("pointerdown",e=>{
      down=e.isPrimary&&e.button===0?e:undefined;
    });
    canvas.addEventListener("pointercancel",()=>down=undefined);
    canvas.addEventListener("pointermove",e=>{
      if(down&&Math.hypot(e.clientX-down.clientX,e.clientY-down.clientY)>9)down=undefined;
    });
    canvas.addEventListener("pointerup",e=>{
      const start=down;
      down=undefined;
      if(!this.started||start?.pointerId!==e.pointerId)return;
      if(this.transitioning)return;
      if(this.isBuilding){this.editor?.tap();return}
      const rect=canvas.getBoundingClientRect();
      const ray=new THREE.Raycaster();
      ray.setFromCamera(new THREE.Vector2(
        2*(e.clientX-rect.left)/rect.width-1,1-2*(e.clientY-rect.top)/rect.height
      ),this.camera);
      if(this.work.arranging&&this.indoors){
        const o=this.world.house.origin,p=ray.ray.intersectPlane(new THREE.Plane(new THREE.Vector3(0,1,0),-o.y),new THREE.Vector3());
        if(p)this.work.place(Math.round((p.x-o.x)/this.pitchCell),Math.round((p.z-o.z)/this.pitchCell));
        return;
      }
      if(this.climb||this.indoors||this.onRoof)return;
      const {staff,miningNodes,house}=this.world;
      if(this.circuit?.running||this.circuit?.hit(ray))return;
      const sign=ray.intersectObjects(this.world.plotSigns,true)[0];
      if(sign&&sign.distance<45){
        const p=this.world.plots.find(p=>p.id===sign.object.userData.plot);
        if(p){
          const s=p===this.family.plot?this.family.state:this.family.snapshot(p);
          if(s){this.work.info(s,this.family.ownerName(p));return}
        }
      }
      if(house.shell.visible){
        if(house.sign.visible&&ray.intersectObject(house.sign,true).length){void this.family.issue();return}
      }
      const roots=[this.tutor.root,...this.demo?.roots??[],...this.neighbours?.roots??[],...staff.map(s=>s.npc),...miningNodes];
      const hit=ray.intersectObjects(roots,true).find(h=>{
        for(let o:THREE.Object3D|null=h.object;o;o=o.parent)if(!o.visible)return false;
        return true;
      });
      if(!hit)return;
      let object=hit.object;
      while(object.parent&&object.parent!==this.scene)object=object.parent;
      const clerk=staff.find(s=>s.npc===object);
      this.stopMining();
      if(object===this.tutor.root)return tutorial();
      if(object.userData.peer){
        const id=object.userData.peer;
        if(!this.nearby(id))return ui.toast("가까이 가야 이용할 수 있어요");
        choose("어떤 행동을 할까요?",["프로필 보기","거래하기","취소"],i=>{
          if((i===0||i===1)&&this.nearby(id))this.market.open(i?"거래":"프로필",id);
        });return;
      }
      if(clerk){this.service(clerk.service);return}
      const target=miningNodes.find(n=>n===object);
      if(!target)return;
      if(this.seated)this.standUp();
      if(this.playerPosition.distanceTo(target.position)<4.5){this.mine();return}
      const points=miningRoute(this.world,this.playerPosition,target.position);
      if(!points.length){ui.toast("암벽으로 가는 길을 찾지 못했어요.");return}
      this.route={target,points};
      ui.setMessage("암벽으로 이동 중");
    });
  }

  private ropes=0;
  private wear=0;
  private blows=0;
  private submitting=false;
  private async claimOre(){
    if(this.submitting)return;
    this.submitting=true;
    try{
      const row=await rpc("player_action",{op:"mine"});
      this.xp=row.xp;this.level=levelForXp(this.xp);this.money=row.money;
      this.pack.splice(0,this.pack.length,...row.pack);
      ui.setMessage(goods[row.reward as ResourceKind][0]+" × 1 · XP +1");this.updateUI();
    }catch(e){ui.toast((e as Error).message)}
    finally{this.submitting=false}
  }
  private strikes=0;
  private pushLimit=3;
  private tied=false;
  private rope=new Rope();
  private anchor=new THREE.Vector3();
  get renamePass(){return !!this.collection.extras?.rename}
  useRename(){
    const f=this.family;
    const old=f.state.familyNameChangeCount;
    f.rename(this.renamePass);
    if(this.renamePass&&!old&&f.state.familyNameChangeCount){this.collection.extras!.rename--;this.updateUI()}
  }
  private receive(item:Item){
    const k=item.key,n=Number(k.slice(2));
    if(k.startsWith("i:")&&!canUse(n)||k==="vault:1"&&!isAdmin())return;
    if(k.startsWith("look:5:"))return;
    if(k.startsWith("face:"))this.outfit.face=n;
    if(k==="rope")this.ropes++;
    else if(k.startsWith("d:"))this.work.stock[n]=(this.work.stock[n]||0)+1;
    else if(k.startsWith("i:"))this.outfit.owned.push(n);
    else if(k.startsWith("b:"))this.collection.boxes[n-1]++;
    else if(k==="family"){this.family.personal.ticket=true;this.family.save()}
    else if(Object.hasOwn(goods,k)){
      this.addResource(k as ResourceKind,1);
    }else{
      const extras=this.collection.extras??={};extras[k]=(extras[k]||0)+1;
    }
  }
  private previewDoll?:Portrait;
  private get facePreview(){return this.previewDoll??=new Portrait(this.renderer,this.gender)}
  private showEmotes(initial:EmoteName){
    const {d,p,button,foot}=panel("이모티콘 미리보기","");
    d.classList.add("oak","appearance272");
    const area=document.createElement("section"),canvas=document.createElement("canvas"),list=document.createElement("div");
    canvas.className="full-body";canvas.width=canvas.height=224;area.append(canvas,list);foot.before(area);
    let name=initial,start=performance.now();
    const select=(id:EmoteName)=>{
      start=performance.now();name=id;
      for(const b of list.children)b.setAttribute("aria-pressed",String((b as HTMLElement).dataset.emotion===id));
      const e=EMOTES.find(v=>v.id===id)!;
      p.textContent=e.icon+" "+e.label+" · "+({wave:"안녕!",heart:"좋아해!",bow:"감사합니다",cry:"흑흑…",angry:"화났어요!",dance:"신난다!",sit:"잠깐 쉴게요"}[id]);
    };
    for(const e of EMOTES){
      const b=document.createElement("button");b.dataset.emotion=e.id;b.textContent=e.icon+" "+e.label;
      b.onclick=()=>select(e.id);list.append(b);
    }
    select(initial);
    const draw=async()=>{
      if(!d.open)return;
      await this.facePreview.refresh(this.outfit,canvas,false,{name,age:(performance.now()-start)%1950});
      if(d.open)setTimeout(draw,60);
    };
    void draw();button("닫기");
    const buy=button("선택 구매",()=>{
      const sku="emote:"+name,item=pool("shop",isAdmin()).find(i=>i.key===sku);
      if(!item||!enabled(sku,"shop"))return ui.toast("판매 중인 상품이 아니에요.");
      const ask=panel(item.name,won(item.cost)+"에 구매할까요?");
      ask.button("취소");ask.button("구매",async()=>{
        ask.d.close();
        if(buy.disabled||!d.open||!this.canVisit("shop"))return;
        buy.disabled=true;
        try{
          if(remote.active){
            const row=await rpc("player_action",{op:"buy",sku});
            window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
          }else{
            if(this.money<item.cost)throw Error("보유 현금이 부족해요.");
            this.money-=item.cost;this.receive(item);this.updateUI();
          }
          d.close();ui.toast(item.name+" 구매 완료");
        }catch(e){p.textContent=(e as Error).message;buy.disabled=false}
      });
    });
  }
  private skinTickets=0;
  skinDialog(buy=false){
    if(!buy&&!this.skinTickets)return;
    const {d,button,foot,p}=panel(skinChangeTicket.name,buy?"변경권 한 장을 "+won(skinChangeTicket.price)+"에 구매할까요?":"적용하면 변경권 1장이 사용됩니다.");
    const pick=document.createElement("select");
    d.classList.add("oak","appearance272");
    const area=document.createElement("section"),canvas=document.createElement("canvas"),list=document.createElement("div");
    canvas.width=canvas.height=256;area.append(canvas,list);foot.before(area);
    tones.forEach((name,i)=>{
      pick.add(new Option(name,String(i)));
      const swatch=document.createElement("button");list.append(swatch);
      swatch.innerHTML='<i style="--tone:'+["#ffd0aa","#d99b65","#a66845","#754733"][i]+'"></i>'+name;
      swatch.onclick=()=>{
        pick.value=String(i);
        for(const b of list.children)b.setAttribute("aria-pressed",String(b===swatch));
        void this.facePreview.refresh({...this.outfit,skin:i},canvas);
      };
    });
    list.querySelectorAll("button")[this.outfit.skin??0].click();
    button("취소");
    const ok=button(buy?"구매":"적용",async()=>{
      ok.disabled=true;
      try{
        if(buy){
          if(!this.canVisit("beauty"))return d.close();
          if(!isAdmin()&&this.money<skinChangeTicket.price)throw Error("원화가 부족해요.");
          if(remote.active)await rpc("skin_ticket",{tone:null});
          if(!isAdmin())this.money-=skinChangeTicket.price;this.skinTickets++;
        }else{
          const next=takeTicket(this.skinTickets,this.outfit.skin??0,+pick.value);
          if(remote.active)await rpc("skin_ticket",{tone:next.skin});
          this.outfit.skin=next.skin;this.skinTickets=next.tickets;
        }
        this.applyGear();this.updateUI();d.close();ui.toast(buy?"가방에 변경권을 넣었어요.":"피부색을 변경했어요.");
      }catch(e){p.textContent=(e as Error).message}finally{ok.disabled=false}
    });
  }
  beauty(host:HTMLElement){
    const draft={...this.outfit};
    let saving=false,faceChosen=false;
    const options=[
      ["눈 모양","eyes",looks[2].slice(1)],["눈 색","eyeColor",looks[3].slice(1)],
      ["헤어 모양","hairStyle",looks[0].slice(1)],["헤어 색","hairColor",looks[1].slice(1)],
      ["입 모양","mouth",looks[4].slice(1)],["표정/얼굴형","face",faceNames],["피부색","skin",tones]
    ] as const;
    host.innerHTML='<canvas width="288" height="288"></canvas><section><header></header><article></article><footer></footer></section>';
    const canvas=host.querySelector("canvas")!,tabs=host.querySelector("header")!,list=host.querySelector("article")!,foot=host.querySelector("footer")!;
    const add=(el:HTMLElement,title:string,action:()=>void,active=false)=>{
      const b=document.createElement("button");b.textContent=title;b.onclick=action;
      b.setAttribute("aria-pressed",String(active));el.append(b);
    };
    const draw=(index:number)=>{
      tabs.replaceChildren();list.replaceChildren();foot.replaceChildren();
      options.forEach(([label],i)=>add(tabs,label,()=>{
        if(remote.active&&i!==index){faceChosen=false;draft.face=this.outfit.face}
        draw(i);
      },i===index));
      const [,key,names]=options[index];
      names.forEach((name,i)=>add(list,name,()=>{draft[key]=i;faceChosen=key==="face";draw(index)},draft[key]===i));
      if(key==="face")["둥근형","달걀형"].forEach((label,i)=>add(list,label,()=>{draft.faceShape=i;draw(index)},draft.faceShape===i));
      void this.facePreview.refresh(draft,canvas);
      if(key==="skin"){
        add(foot,skinChangeTicket.name+" · "+won(skinChangeTicket.price),()=>this.skinDialog(true));
        add(foot,"변경권 사용 ("+this.skinTickets+")",()=>this.skinTickets?this.skinDialog():ui.toast("변경권이 필요해요."));
      }else add(foot,"적용",async()=>{
        if(saving||!this.canVisit("beauty"))return;
        if(remote.active){
          if(key!=="face"||!faceChosen||draft.faceShape!==this.outfit.faceShape||options.some(([,field])=>field!=="face"&&draft[field]!==this.outfit[field]))
            return ui.toast("온라인에서는 표정만 저장할 수 있어요. 다른 변경을 취소해 주세요.");
          const mood=draft.face;
          if(mood===this.outfit.face)return ui.toast("변경된 표정이 없어요.");
          if(mood===undefined||!Number.isInteger(mood)||!faceNames[mood])return ui.toast("표정을 다시 선택해 주세요.");
          saving=true;
          try{
            await rpc("set_face",{mood});
            this.outfit.face=mood;
            this.applyGear(false);this.savePosition();ui.toast("표정을 바꿨어요.");
          }catch(e){ui.toast((e as Error).message)}
          finally{saving=false}
          return;
        }
        for(const [,field] of options)if(field!=="skin")this.outfit[field]=draft[field];
        this.outfit.faceShape=draft.faceShape;this.applyGear();this.savePosition();ui.toast("외모를 바꿨어요.");
      },true);
    };
    draw(0);
  }
  extraShop(host:HTMLElement){
    const preview=document.createElement("button");preview.textContent="이모티콘 · 미리보기";
    preview.onclick=()=>this.showEmotes("wave");host.append(preview);
    for(const i of pool("shop",isAdmin())){
      const k=i.key;
      if(k.startsWith("i:")||k.startsWith("d:")||Object.hasOwn(goods,k)||["rope","family","rename"].includes(k))continue;
      const b=document.createElement("button");b.innerHTML='<strong class="shop-name">'+i.name+'</strong><img src="'+import.meta.env.BASE_URL+'thumbs/'+k.replaceAll(":","-")+'.webp" alt=""><span>'+won(i.cost)+'</span>';b.dataset.itemKey=k;
      if(k.startsWith("emote:")){
        b.onclick=()=>this.showEmotes(k.slice(6) as EmoteName);host.append(b);continue;
      }
      b.onclick=()=>choose(i.name+" 1개 · "+won(i.cost)+"에 구매할까요?",["취소","구매"],j=>{
        if(j!==1||!enabled(k,"shop")||!this.canVisit("shop"))return;
        if(!isAdmin()&&this.money<i.cost)return ui.toast("원화가 부족해요");
        this.receive(i);if(!isAdmin())this.money-=i.cost;this.applyGear();ui.toast(i.name+" 구매 완료");
      });host.append(b);
    }
  }
  private async ropeAction(op:"buy"|"consume"){
    try{
      const row=await rpc("player_action",{op,sku:"s:rope"});
      window.dispatchEvent(new CustomEvent("ajit:sync",{detail:row}));
      return true;
    }catch(e){
      ui.toast((e as Error).message);
      window.dispatchEvent(new Event("ajit:sync"));return false;
    }
  }
  async dressModels(host:HTMLElement){
    for(const canvas of host.querySelectorAll<HTMLCanvasElement>("canvas[data-doll]")){
      if(!canvas.isConnected)return;
      const index=Number(canvas.dataset.doll),gender=outfits[index].gender;
      let photo=this.photos.get(gender);
      if(!photo){photo=new Portrait(this.renderer,gender);this.photos.set(gender,photo)}
      await photo.refresh(mannequin(index),canvas);
      await new Promise(requestAnimationFrame);
    }
  }
  boxShelf(host:HTMLElement){
    for(let i=0;i<5;i++){
      const card=document.createElement("button");card.className="box-card";
      card.innerHTML=chest(i)+"<strong>+"+(i+1)+" 행운상자 · 보유 "+(this.collection.boxes[i]??0)+"개</strong><small>"+cost(i)+"</small>";
      card.onclick=()=>{
        const d=document.createElement("dialog");d.className="oak box-list";
        const pool=boxPool(i+1,isAdmin());
        d.innerHTML='<button aria-label="닫기">×</button><h2>+'+(i+1)+' 행운상자 · '+pool.length+'종</h2><section>'+
          pool.map(v=>'<div class="reward-cell"><img loading="lazy" src="'+import.meta.env.BASE_URL+'thumbs/'+thumbFor(v.key)+'">'+v.grade+' · '+v.name+'</div>').join("")+'</section>';
        d.querySelector("button")!.onclick=()=>d.close();d.onclose=()=>d.remove();document.body.append(d);d.showModal();
      };
      host.append(card);
    }
  }
  ropeShop(host:HTMLElement){
    if(!enabled("rope","shop"))return;
    const b=document.createElement("button");b.className="buy-rope";
    const label=()=>'<strong class="shop-name">암벽 로프</strong><span class="coil"></span><span>2,000원 / 10개 · 보유 '+this.ropes+'개'+(remote.active?' · 묶음 준비 중':'')+'</span>';
    b.disabled=remote.active;b.innerHTML=label();
    b.onclick=()=>choose("암벽 로프 2,000원 / 10개 묶음을 구매할까요?",["취소","구매"],i=>{
      if(i!==1||remote.active||!enabled("rope","shop")||!this.canVisit("shop"))return;
      if(this.money<2000)return ui.toast("원화가 부족해요");
      this.money-=2000;this.ropes+=10;b.innerHTML=label();this.updateUI();
    });host.prepend(b);
  }
  private rockPoint(node:THREE.Group,side:number,y:number){
    node.updateMatrixWorld(true);
    const v=node.localToWorld(new THREE.Vector3(side,y,3));
    const ray=new THREE.Raycaster(v,node.getWorldDirection(new THREE.Vector3()).negate());
    return ray.intersectObject(node,true)[0]?.point??node.position.clone().setY(y);
  }
  private anchorMiner(){
    const node=this.miningNode!;
    const p=this.playerPosition,dir=node.getWorldDirection(new THREE.Vector3());
    p.copy(this.anchor);this.player.root.position.copy(p);this.player.root.rotation.y=node.rotation.y+Math.PI;
    this.player.trigger("mine",0);this.player.update(0,480,0,true);
    const tip=this.player.strikePoint(),local=node.worldToLocal(tip.clone());
    const contact=this.rockPoint(node,local.x,tip.y);
    const depth=tip.clone().sub(contact).dot(dir);
    p.addScaledVector(dir,-depth);
    this.anchor.copy(p);this.player.root.position.copy(p);this.player.trigger("idle");
  }
  private interrupted(){
    if(!this.miningNode)return false;
    if(this.tied){
      if(--this.wear<=0){
        if(remote.active)void this.ropeAction("consume");
        this.ropes--;this.wear=this.ropes?10:0;
        if(!this.ropes){this.tied=this.rope.visible=false;ui.toast("로프가 소진됐어요. 일반 채굴로 전환해요.")}
      }
      this.savePosition();return true;
    }
    if(++this.blows>=this.pushLimit){this.stopMining();ui.toast("여러 번 밀려 채굴이 중단됐어요");return false}
    return false;
  }
  private canArrange(){
    return this.indoors&&!this.inCouncil&&!!this.roomPlot&&this.roomPlot.id===this.family.plot?.id&&this.family.canBuild&&this.family.ownsPlot();
  }
  private work=new Workshop(()=>this.family,(n,inside)=>{
    if(inside?!this.canArrange()||remote.active:!this.canVisit("furniture"))return false;
    if(this.money<n){ui.toast("원화가 부족해요");return false}
    this.money-=n;return true;
  },()=>this.updateUI(),host=>previewFurniture(this.renderer,host));
  private impactAt=Infinity;
  private pending:Item|null=null;

  private miningNode:THREE.Group|null=null;

  private stopMining(){
    this.route=undefined;this.drawGuide();
    if(!this.miningNode)return;
    this.rope.visible=this.tied=false;this.miningNode=null;this.impactAt=Infinity;
    this.savePosition();

    if(this.player.getAction()==="mine")this.player.trigger("idle");
    ui.setMessage("자동 채굴 중단",1100);
  }

  mine(): void {
    if(this.indoors||this.onRoof||this.climb)return;
    this.route=undefined;
    if(this.miningNode){this.stopMining();return}
    if(!this.started||!this.grounded)return;
    this.ride(false);
    const node=this.world.nearestMiningNode(this.playerPosition,4.7);
    if(!node){
      const p=this.playerPosition;
      const nearest=this.world.miningNodes.reduce((a,b)=>a.position.distanceTo(p)<b.position.distanceTo(p)?a:b);
      const v=nearest.position.clone().sub(p);
      const angle=Math.atan2(v.x,-v.z)-this.input.yaw+Math.PI;
      const arrow=["↑","↗","→","↘","↓","↙","←","↖"][(Math.round(angle*4/Math.PI)+16)%8];
      ui.toast("가까운 산자락 암벽 "+arrow+" "+Math.round(v.length())+"m");return;
    }
    if(!this.player.hoe.children.length)return;
    this.stopMining();this.standUp();this.player.setSeated(false);
    const start=(use:boolean)=>{
      if(!this.grounded||this.climb||this.indoors||this.isBuilding||this.playerPosition.distanceTo(node.position)>4.7)return;
      this.miningNode=node;this.lastMineAt=-Infinity;
      this.strikes=5+Math.floor(Math.random()*6);this.blows=0;this.pushLimit=3+Math.floor(Math.random()*2);
      this.anchor.copy(node.position).addScaledVector(node.getWorldDirection(new THREE.Vector3()),.8);
      this.anchor.y=this.world.supportHeight(this.anchor.x,this.anchor.z,1);
      this.anchorMiner();
      this.tied=use&&this.ropes>0;
      if(this.tied){
        this.wear||=10;
        this.rope.tie(this.rockPoint(node,.65,1.28).addScaledVector(node.getWorldDirection(new THREE.Vector3()),.095),node.rotation.y);
        this.savePosition();
      }
      ui.setMessage("자동 채굴 시작");
    };
    if(this.ropes)choose("암벽 로프를 사용해 밀림을 방어할까요?",["일반 채굴","로프 사용"],i=>{if(i>=0)start(i===1)});
    else start(false);

  }

  private updateMining(now:number,movement:number){
    const node=this.miningNode;
    if(!node)return;
    if(movement>0 || !this.grounded || node.position.distanceTo(this.playerPosition)>4.7){
      this.stopMining();return;
    }
    if(this.playerPosition.distanceTo(this.anchor)>.015){
      const d=this.anchor.clone().sub(this.playerPosition).clampLength(0,.09);
      if(this.playerPosition.distanceTo(this.anchor)<=.09)this.playerPosition.copy(this.anchor);
      else this.world.slide(this.playerPosition,d.x,d.z);
      return;
    }
    const delay=3600000/HITS_PER_HOUR/(1+((isAdmin()?100:stats(this.outfit)[1]))/100);
    if(this.pending&&!enabled(this.pending.key,"mine"))this.pending=null;
    if(!this.pending){
      if(now>=this.lastMineAt+delay&&this.impactAt===Infinity){
        this.lastMineAt=now;this.impactAt=now+480;
        this.player.root.rotation.y=node.rotation.y+Math.PI;
        this.player.trigger("mine",now);
      }
      if(now<this.impactAt)return;
      this.impactAt=Infinity;
      this.world.scatter(this.playerPosition.clone().lerp(node.position,.4),now);
      sound.effect("mine");
      if(--this.strikes>0)return;
      this.strikes=5+Math.floor(Math.random()*6);
      if(remote.active){void this.claimOre();return}
      this.pending=mineReward(isAdmin(),(isAdmin()?100:stats(this.outfit)[2]))??null;
      if(!this.pending){this.stopMining();ui.toast("현재 채굴할 아이템이 없어요");return}
    }
    const reward=this.pending,k=reward.key as ResourceKind;
    if(Object.hasOwn(goods,k)){
      if(!this.room(k)){this.stopMining();ui.toast("가방을 비운 뒤 암벽을 탭해 받아 주세요.");return}
      this.addResource(k,1);
      if(k==="gold"||k==="crystal")ui.mineral(this.nickname,reward.name);
      if(goods[k][1]>=6000)ui.celebrate(this.nickname,reward.name);
      this.pending=null;
    }else{
      this.pending=null; // receive() can synchronously flush the profile.
      this.receive(reward);
    }
    this.xp++;this.level=levelForXp(this.xp);
    ui.setMessage(reward.name+" × 1 · XP +1");
    this.updateUI();
  }

  private room(kind:ResourceKind){
    return this.pack.some(s=>s.kind===kind)||this.used<this.packSize?Number.MAX_SAFE_INTEGER:0;
  }

  emote(name: EmoteName): void {
    if (!this.started) return;
    if(this.mounted)this.ride(false);
    sound.effect("emote");
    if (name === "sit") {
      if (this.seated) { this.standUp(); return; }
      const bench = this.closestBench();
      if (bench) { this.sitOn(bench); return; }
      if (this.player.getAction() === "sit") { this.player.setSeated(false, true); return; }
      this.player.playEmote("sit");
      return;
    }
    if (this.seated) this.standUp();
    this.player.playEmote(name);
  }

  sellResource(kind: ResourceKind): void {
    if(!this.canVisit("shop"))return;
    if(remote.active){
      void rpc("player_action",{op:"sell",sku:kind}).then(row=>{
        this.money=row.money;this.pack.splice(0,this.pack.length,...row.pack);this.updateUI();
      }).catch(e=>ui.toast(e.message));return;
    }
    void this.market.stock(kind,1);
  }

  deposit(): void {
    if(!this.canVisit("bank"))return;
    if (this.pack.length === 0) { ui.toast("은행에 맡길 자원이 없어요."); return; }
    if(remote.active)return void this.bankMove(false);
    let moved=0;
    for(const stack of [...this.pack]){
      const count=this.store(this.bank,this.capacity,stack.kind,stack.amount);
      moved+=count;stack.amount-=count;
      if(!stack.amount)this.pack.splice(this.pack.indexOf(stack),1);
    }
    if (moved > 0) this.player.trigger("deposit");
    ui.toast(moved ? `자원 ${moved}개를 은행에 맡겼어요.` : "은행 보관함이 꽉 찼어요.");
    this.updateUI();
  }

  private syncFamily(){
    const f=this.family;
    f.reconcileBridge();
    if(f.plot)this.world.syncHouse(f.plot,f.state.wall,f.linked?.name??"",f.state.cells,f.state.legacyCount);
    else this.world.clearHouse();
    this.builtLevels=f.floors;
    this.world.house.ceilings(this.builtLevels,f.state.decor??[]);
    if(this.onRoof&&!this.roomPlot&&f.plot&&this.builtLevels&&this.grounded){
      if(Math.max(Math.abs(this.playerPosition.x-f.plot.x),Math.abs(this.playerPosition.z-f.plot.z))>5.86)this.onRoof=false;
      else this.playerPosition.y=this.roofY;
    }
    if(this.onRoof&&!this.roomPlot&&(!f.plot||!f.floors)){this.onRoof=false;this.rope.visible=false;this.relocate(-21,23)}
    this.world.paintBuilding(finishes[f.state.finish??-1]?.[1]);
    const roofs=this.world.plots.flatMap(p=>{
      const levels=f.levelsAt(p);
      return levels?[{...p,top:floorY+levels*STOREY}]:[];
    });
    for(const {plot,levels} of this.world.displays.values())roofs.push({...plot,top:floorY+levels*STOREY});
    this.doors=roofs;
    if(this.entry&&(this.entry.plot!==f.plot?.id||!f.canBuild))this.leaveBuild();
    this.world.syncLots(f);
    this.world.syncDoors(roofs,f.plot);
    if(this.pendingRoof){
      const loc=this.pendingRoof;
      if(this.playerPosition.distanceTo(loc.spawn)<.1&&!this.flying&&!this.climb&&this.grounded){
        this.playerPosition.copy(this.world.safePosition(loc.x,loc.z,loc.y));
        this.player.root.position.copy(this.playerPosition);
      }
      this.pendingRoof=undefined;
    }
    if(this.roomPlot){
      if(!this.canVisitHome(this.roomPlot)||this.roomLevel>=this.roomFloors){if(this.indoors)this.leaveRoom();else this.relocate(0,0)}
      else this.showInterior();
    }
    this.map.sync(f);
    ui.setFamily(f.state.plot,f.state.created?f.name:"",f.linked?.name??"");
    this.editor?.reload();
    for(const plot of this.world.plots){
      const state=plot===f.plot?f.state:f.snapshot(plot);
      this.world.paintPlot(plot,f.ownerName(plot),state?.signTier,state?.cells??legacyCells(state?.wall.length??0));
    }
    this.updateUI();
    if(this.started)this.updateAim();
  }
  private visit(build:boolean){
    const plot=this.family.plot;
    if(!plot||this.isBuilding||this.transitioning)return;
    if(this.indoors)this.leaveRoom();
    this.ride(false);this.stopMining();this.standUp();this.player.setSeated(false);
    if(!build||!this.nearOwnPlot()||!this.grounded){
      this.relocate(plot.x,plot.z+6.55,Math.PI,.42,8);
      this.player.root.rotation.y=Math.PI;
    }
    if(build)this.enterBuild();
  }

  // Multiplayer serializers read publicPose, never the local construction camera.
  get isBuilding(){return !!this.entry}
  get publicPose(){
    if(this.entry)return {...this.entry.pose};
    const {x,y,z}=this.playerPosition;
    return {x,y,z,pitch:this.player.root.rotation.x,yaw:this.player.root.rotation.y,action:this.player.getAction(),isBuilding:false};
  }
  private get activeScene(){
    return this.inCouncil?this.chamber!.scene:this.indoors?this.world.house.roomScene:this.isBuilding?this.buildScene:this.scene;
  }
  private enterBuild(){
    const plot=this.family.plot;
    if(!this.family.canBuild)return ui.toast("팸장의 건축 권한이 필요해요.");
    if(this.isBuilding||this.transitioning||!this.nearOwnPlot()||!plot||!this.family.ownsPlot()||!this.grounded)return;
    this.stopMining();this.standUp();this.ride(false);this.player.setSeated(false);
    this.savePosition();
    const {x,y,z}=this.playerPosition;
    this.entry={
      pose:{x,y,z,yaw:this.player.root.rotation.y,action:"plan",isBuilding:true},
      camera:[this.input.yaw,this.input.pitch,this.input.distance],plot:plot.id
    };
    this.resetFades();
    this.scene.visible=false;
    // Transfer only objects that belong to this plot. Async world loads stay outside.
    this.borrowed=[this.world.plotMeshes.get(plot.id)!,this.world.plotSigns[plot.number-1],
      this.world.house.shell,this.world.joints,...this.world.brickMeshes.values(),this.player.root];
    const other=this.family.neighbor;
    if(other)this.borrowed.push(this.world.plotMeshes.get(other.id)!,this.world.plotSigns[other.number-1]);
    this.borrowed.push(this.world.connection);
    this.buildScene.add(...this.borrowed);
    this.input.yaw=Math.atan2(x-plot.x,plot.z-z);
    this.eye.set(x,3.3,z);this.player.planning=true;this.route=undefined;
    this.input.pitch=.45;this.input.distance=4.8;this.input.minPitch=-1.15;
    this.grounded=false;this.velocityY=0;
    overlay.classList.add("building");
    ui.closePanel();ui.setChatSize(0);
    this.resize();this.updateCamera(this.input.frame());this.updateAim();
  }
  private leaveBuild(){
    const entry=this.entry;
    if(!entry)return;
    this.input.minPitch=.04;this.player.planning=false;this.entry=undefined;this.lift=0;
    this.scene.add(...this.borrowed);this.borrowed=[];
    this.scene.visible=true;
    const {x,y,z,yaw}=entry.pose;
    this.playerPosition.set(x,y,z);this.player.root.position.copy(this.playerPosition);
    this.player.root.rotation.y=yaw;this.player.trigger("idle");
    [this.input.yaw,this.input.pitch,this.input.distance]=entry.camera;
    this.grounded=true;this.velocityY=0;this.flying=false;this.flightControls();
    overlay.classList.remove("building");
    this.resize();this.updateAim();this.savePosition();
  }
  private hover(input:ReturnType<InputController["frame"]>,dt:number){
    const plot=this.family.plot;
    if(!plot||this.entry?.plot!==plot.id||!this.family.canBuild){this.leaveBuild();return 0}
    const p=this.eye,s=Math.sin(input.yaw),c=Math.cos(input.yaw);
    const dx=-c*input.moveX+s*input.moveZ,dz=-s*input.moveX-c*input.moveZ;
    const {x,z}=p;
    p.x=THREE.MathUtils.clamp(x+dx*dt*5,(this.family.bridge?.a.x??plot.x)-11,(this.family.bridge?.b.x??plot.x)+11);
    p.z=THREE.MathUtils.clamp(z+dz*dt*5,plot.z-11,plot.z+11);
    p.y=THREE.MathUtils.clamp(p.y+this.lift*dt*6,floorY,MAX_BUILDING_HEIGHT+4);
    this.distanceMoved=0;
    return Math.hypot(input.moveX,input.moveZ);
  }

  private doorLock=false;
  private doorPrompt=false;
  private roomLevel=0;
  private onRoof=false;
  private doorSide=0;
  private climb?: Passage & {t:number;reverse:boolean;pending:boolean};
  private canVisitHome(plot:Plot){return this.world.displays.has(plot.id)||this.family.canEnter(plot.id)}
  private roomData(plot:Plot){
    return this.world.displays.get(plot.id)??(plot.id===this.family.plot?.id?this.family.state:this.family.snapshot(plot));
  }
  private get roomFloors(){
    return this.roomPlot?this.world.displays.get(this.roomPlot.id)?.levels??this.family.levelsAt(this.roomPlot):this.builtLevels;
  }
  private get layouts(){return this.roomPlot?this.roomData(this.roomPlot)?.decor:this.family.state.decor}
  private get layout(){return floorPlan(this.layouts?.[this.roomLevel],this.roomLevel)}
  private get roofDoor(){
    const index=this.roomFloors-1;
    return roofLanding(this.layouts?.[index],index);
  }
  private showInterior(){

    if(!this.roomPlot||!this.indoors||this.inCouncil)return;
    const h=this.world.house,door=this.roofDoor;
    h.origin.set(this.roomPlot.x+door.x-door.end.x*this.pitchCell,
      floorY,this.roomPlot.z+door.z-door.end.z*this.pitchCell);
    const furnished=this.world.displays.has(this.roomPlot.id);
    this.plans=Array.from({length:this.roomFloors},(_,i)=>{
      const layout=this.layouts?.[i]??{items:[]};
      return furnished||layout.items.some(p=>p.id===10||p.id===11)?floorPlan(layout,i):layout;
    });
    h.showRooms(this.plans,this.roomLevel);
  }
  private plans:ReturnType<typeof floorPlan>[]=[];
  private builtLevels=0;
  private get roofY(){return floorY+this.roomFloors*STOREY}
  private askDoor(plot?:Plot){
    if(this.doorPrompt||this.transitioning)return;
    this.doorPrompt=this.doorLock=true;this.route=undefined;
    choose(plot?"건물 내부로 들어가시겠어요?":"밖으로 나가시겠어요?",["취소",plot?"들어가기":"나가기"],i=>{
      this.doorPrompt=false;
      if(i===1){if(plot)void this.enterRoom(plot);else this.leaveRoom()}
    });
  }
  private get pitchCell(){return stairPitch(this.world.house.stairHalf)}
  private support(x:number,z:number,top:number){
    if(this.inCouncil)return chamberFloor(x,z);
    if(this.onRoof)return this.roofY;
    if(!this.indoors)return this.world.supportHeight(x,z,top);
    const d=this.pitchCell,o=this.world.house.origin;
    const localX=x-o.x,localZ=z-o.z;
    const up=treadHeight(this.plans[this.roomLevel].items,localX,localZ,d,top-o.y);
    if(this.roomLevel===this.roomFloors-1&&top>=this.roofY){
      const door=this.roofDoor;
      if(Math.abs(x-this.roomPlot!.x-door.x)<.67&&Math.abs(z-this.roomPlot!.z-door.z)<.67)return this.roofY;
    }
    let floor=0;
    if(this.roomLevel){
      const prev=this.plans[this.roomLevel-1];
      const y=treadHeight(prev.items,localX,localZ,d,STOREY);
      if(y>=STOREY*.65)floor=y-STOREY;
    }
    return o.y+Math.max(floor,up);
  }
  private walkLandings(){
    if(this.inCouncil||!this.roomPlot||!this.grounded||this.transitioning)return;
    const p=this.playerPosition,level=this.roomLevel;
    if(this.indoors){
      const h=p.y-this.world.house.origin.y;
      const next=h<-.01?level-1:h>=STOREY-.01?level+1:level;
      if(next!==level&&next>=0&&next<this.roomFloors){
        this.work.stop();this.roomLevel=next;this.world.house.activate(next);return;
      }
    }
    if((!this.onRoof&&!this.indoors)||Math.abs(p.y-this.roofY)>.015){this.doorSide=0;return}
    const door=this.roofDoor,x=p.x-this.roomPlot.x-door.x,z=p.z-this.roomPlot.z-door.z;
    const side=x*door.nx+z*door.nz-.56;
    const last=this.doorSide;this.doorSide=side;
    if(Math.abs(x*door.nz-z*door.nx)>.69)return;
    if(this.indoors&&last<=0&&side>0){
      this.indoors=false;this.onRoof=true;this.scene.visible=true;
      this.scene.add(this.player.root);overlay.classList.remove("indoors");
      document.querySelector("#exit-room")!.classList.add("hidden");
      this.flightControls();
    }else if(this.onRoof&&last>0&&side<=0&&this.canVisitHome(this.roomPlot)){
      this.onRoof=false;this.indoors=true;this.roomLevel=this.roomFloors-1;
      this.world.house.resize(this.roomData(this.roomPlot)?.cells??[]);
      this.world.house.roomScene.add(this.player.root);this.scene.visible=false;
      this.showInterior();overlay.classList.add("indoors");this.flightControls();
      p.set(this.roomPlot.x+door.x,floorY+this.roomLevel*STOREY,this.roomPlot.z+door.z);
      this.player.root.position.copy(p);this.velocityY=0;this.grounded=true;this.doorSide=0;
      document.querySelector("#exit-room")!.classList.add("hidden");
    }
  }

  private ropeRoute(){
    if(this.onRoof)return;
    if(!this.started||!this.grounded||this.indoors||this.isBuilding||this.flying||this.climb||
      this.transitioning||this.circuit?.running||this.miningNode||this.seated||this.ropes<1||
      this.neighbours?.driverDoll||this.market?.trading)return;
    return this.world.ropeRoute(this.playerPosition);
  }
  private ropeControls(){
    const bar=document.querySelector<HTMLElement>("#rope-tools")!;
    const route=this.ropeRoute(),c=this.climb;
    bar.hidden=this.onRoof||this.indoors||!this.world.ropeAllowed(this.playerPosition)||(!route&&!c);
    if(bar.hidden)return;
    const button=bar.querySelector<HTMLButtonElement>("#rope-climb")!;
    const cancel=bar.querySelector<HTMLButtonElement>("#rope-cancel")!;
    cancel.hidden=!c||c.pending;
    button.disabled=!!c?.pending;
    const label=c?.pending?"확인 중":c?c.reverse!==c.down?"계속 오르기":"내려가기":route?.down?"로프로 내려가기":"로프로 올라가기";
    if(button.textContent!==label)button.textContent=label;
  }
  private useRope(){
    if(this.climb)return this.reverseClimb(false);
    const route=this.ropeRoute();
    if(!route)return;
    this.ride(false);this.route=undefined;this.player.setSeated(false);
    this.climb={...route,t:route.down?1:0,reverse:false,pending:false};
    this.onRoof=false;this.grounded=false;this.velocityY=0;
    const {high,low}=route;
    this.rope.tie(new THREE.Vector3(high.x,high.y,high.z),Math.atan2(low.x-high.x,low.z-high.z));
    this.flightControls();this.ropeControls();
  }
  private reverseClimb(cancel:boolean){
    const c=this.climb;
    if(c&&!c.pending)c.reverse=cancel||!c.reverse;
  }
  private advanceRope(dt:number){
    const c=this.climb!;
    if(c.pending)return;
    const down=c.down!==c.reverse;
    c.t=THREE.MathUtils.clamp(c.t+(down?-1:1)*dt/(.75+(c.high.y-c.low.y)/6),0,1);
    this.playerPosition.copy(ropePoint(c,c.t));
    this.player.root.position.copy(this.playerPosition);
    if(c.t===(down?0:1))void this.finishRope(c);
  }
  private async finishRope(c:NonNullable<AjitGame["climb"]>){
    c.pending=true;
    const destination=c.down?c.low:c.high;
    const start=c.down?c.high:c.low;
    const valid=(p:typeof start)=>Math.abs(this.world.supportHeight(p.x,p.z,p.y+.06)-p.y)<.06&&!this.world.blocked(p.x,p.z,p.y);
    let ok=!c.reverse&&this.ropes>0&&valid(destination);
    if(ok&&remote.active)ok=await this.ropeAction("consume");
    if(this.climb!==c)return;
    if(ok&&!remote.active)this.ropes--;
    if(!this.ropes)this.wear=0;
    const p=ok?destination:start;
    this.playerPosition.copy(valid(p)?p:this.world.safePosition(p.x,p.z,p.y));
    this.player.root.position.copy(this.playerPosition);
    this.climb=undefined;this.rope.visible=false;this.grounded=true;this.velocityY=0;
    this.doorLock=true;this.flightControls();this.ropeControls();this.savePosition();
  }
  private chamber?:Chamber;
  private inCouncil=false;
  private beforeSeat=new THREE.Vector3();
  private gateNotice=0;
  private get councilPass(){return councilAccess(isAdmin(),remote.id)}
  private enterCouncil(){
    if(this.indoors||this.transitioning||this.isBuilding||this.circuit?.running)return;
    this.chamber??=new Chamber();
    this.previousCamera=[this.input.yaw,this.input.pitch,this.input.distance];
    this.ride(false);this.stopMining();this.standUp();this.route=undefined;
    this.savePosition();
    this.roomPlot=undefined;this.roomLevel=0;
    this.inCouncil=this.indoors=true;
    this.flying=this.railJump=this.onRoof=false;
    this.grounded=true;this.velocityY=0;this.flightControls();
    this.scene.visible=false;this.chamber.scene.add(this.player.root);
    this.playerPosition.set(0,chamberFloor(0,8.65),8.65);
    this.player.root.position.copy(this.playerPosition);this.player.root.rotation.y=Math.PI;
    this.input.yaw=Math.PI;this.input.pitch=.71;this.input.distance=15;
    overlay.classList.add("indoors");
    const exit=document.querySelector("#exit-room")!;
    exit.textContent="의회 나가기 ↗";exit.classList.remove("hidden");
    ui.closePanel();window.dispatchEvent(new Event("ajit:modal"));
  }
  private enterRoom(plot:Plot){
    if(this.climb||this.indoors||this.isBuilding||this.transitioning||!this.canVisitHome(plot))return;
    this.onRoof=false;this.roomLevel=0;this.doorSide=0;
    this.transitioning=true;
    this.updateAim();
    this.ride(false);this.stopMining();this.standUp();this.player.setSeated(false);
    this.savePosition();
    this.previousCamera=[this.input.yaw,this.input.pitch,this.input.distance];
    this.world.house.resize(this.roomData(plot)?.cells??[]);this.roomPlot=plot;
    this.flying=this.railJump=false;this.indoors=true;this.flightControls();
    this.world.house.roomScene.add(this.player.root);this.showInterior();
    this.scene.visible=false;
    this.playerPosition.copy(this.world.house.origin);this.playerPosition.z+=this.world.house.halfZ*.5;this.velocityY=0;this.grounded=true;
    this.world.house.slide(this.playerPosition,0,0);
    this.player.root.position.copy(this.playerPosition);
    this.input.distance=6+Math.max(this.world.house.halfX,this.world.house.halfZ);this.input.pitch=.78;this.input.yaw=Math.PI;
    overlay.classList.add("indoors");
    document.querySelector("#exit-room")!.classList.add("hidden");
    ui.closePanel();
    this.transitioning=false;
  }
  private leaveRoom(){
    if(!this.indoors||this.transitioning)return;
    this.standUp();
    const council=this.inCouncil;
    this.inCouncil=false;
    this.doorLock=true;this.indoors=false;this.flightControls();
    this.scene.visible=true;
    this.scene.add(this.player.root);
    const plot=this.roomPlot;this.roomPlot=undefined;
    if(council){
      const exit=civicPoint(0,5);this.relocate(exit.x,exit.z,civicYaw,.4,8);
      this.playerPosition.y=landing;this.player.root.position.copy(this.playerPosition);
      this.player.root.rotation.y=0;
      window.dispatchEvent(new Event("ajit:modal"));
    }else if(plot)this.relocate(plot.x,plot.z+6.65,...this.previousCamera);
    else this.relocate(-21,23,...this.previousCamera);
    overlay.classList.remove("indoors");
    document.querySelector("#exit-room")!.classList.add("hidden");
  }

  private service(name:Service){
    if(!this.canVisit(name))return;
    if(name==="furniture")return this.work.shop();
    if(name==="auction"){this.market.open("경매장");return}
    ui.openPanel(name);
  }
  private interact(): void {
    if(this.indoors)return;
    const now = performance.now();
    if (now - this.lastInteractAt < 350) return;
    this.lastInteractAt = now;
    const [closest]=this.world.staff.map(({service})=>({service,d:this.world.clerkDistance(service,this.playerPosition)})).sort((a,b)=>a.d-b.d);
    if(closest&&closest.d<=7){this.service(closest.service);return}
    const node = this.world.nearestMiningNode(this.playerPosition, 4.7);
    if (node) { this.mine(); return; }
    ui.toast("가까이 있는 시설이나 암벽이 없어요.");
  }

  private updateMovement(input: ReturnType<InputController["frame"]>, dt: number): number {
    this.distanceMoved=0;
    const exam=this.circuit?.examControls;
    if(exam){
      const ride=driveBike(exam.bike,exam.speed,this.player.root.rotation.y,input,dt,performance.now(),exam.guide,exam.boost);
      this.player.root.rotation.set(0,ride.heading,0);
      const yard=this.circuit!.yardOrigin;
      const local=this.playerPosition.sub(yard);
      this.world.slide(local,ride.dx,ride.dz,this.circuit!.yardSolids);
      this.playerPosition.add(yard);
      this.motorSpeed=ride.speed;
      return Math.hypot(input.moveX,input.moveZ);
    }
    if(this.transitioning)return 0;
    if(this.climb){this.advanceRope(dt);return 0}
    if(!ui.jumping)this.suppressJump=false;
    let pitchRate=0;
    if(this.doorLock&&!this.doorPrompt){
      const p=this.playerPosition;
      if(this.indoors?Math.abs(p.x-this.world.house.origin.x)>1.2||p.z-this.world.house.origin.z<this.world.house.halfZ-1.6:
        !this.doors.some(d=>Math.abs(p.x-d.x)<1.2&&Math.abs(p.z-d.z-6)<1.1))this.doorLock=false;
    }
    if(this.isBuilding)return this.hover(input,dt);
    if(this.mounted&&this.player.motor&&!this.hasMotorcycleLicense)this.ride(false);
    let intentLength = Math.hypot(input.moveX, input.moveZ);
    if(this.neighbours?.driverDoll){
      if(intentLength||input.jumpPressed||this.mounted)this.neighbours.exit();
      else{
        this.playerPosition.copy(this.neighbours.driverDoll.root.position);
        this.route=undefined;this.stopMining();return 0;
      }
    }
    if(intentLength){this.pendingRoof=undefined;this.route=undefined}
    if(intentLength||input.jumpPressed)this.market?.cancelTrade();
    if(this.route?.target&&this.grounded&&this.playerPosition.distanceTo(this.route.target.position)<3.6)this.mine();
    const waypoint=this.route?.points[0];
    if(waypoint)intentLength=1;
    if(this.flying&&!isAdmin()&&!hasWings(this.outfit))this.flightControls();
    if (this.seated || this.player.getAction() === "sit") {
      if (this.started && (intentLength > 0 || input.jumpPressed)) {
        // Movement or jump while sitting: stand up at once (snaps the sit pose upright) before moving/jumping.
        if (this.seated) this.standUp();
        else this.player.setSeated(false, false);
      } else if (this.seated) {
        const target = this.seatPosition(this.seated);
        const k = Math.min(1, dt * 16);
        this.playerPosition.lerp(target, k);
        this.velocityY = 0;
        this.grounded = true;
        this.player.root.position.copy(this.playerPosition);
        this.player.root.rotation.y = this.seated.facing;
        return 0;
      }
    }
    if (this.started) {
      const running=input.running||intentLength>.91;
      const boost=isAdmin()?2.5:this.equipped[0]&&samples[this.outfit.selected[0]]?.style===3?2.5:1+stats(this.outfit)[0]/100;
      let speed=this.speedMultiplier*(this.flying?7.2:running?4.8:3.4)*(this.mounted?(this.vehicle?.style?2.5:1.65):boost);
      const bike=this.mounted&&this.vehicle?.style?BIKES[this.vehicle.style-1]:undefined;
      const ride=bike&&driveBike(bike,this.motorSpeed,this.player.root.rotation.y,input,dt,performance.now());
      if(ride){this.motorSpeed=ride.speed;speed=ride.speed*this.speedMultiplier}
      if(this.flying)this.flightHeading+=input.moveX*dt*2;
      const velocity=flightVelocity(this.flying?0:input.moveX,this.flying?(input.moveZ>0?intentLength:-intentLength):input.moveZ,
        this.flying?this.flightHeading:input.yaw,this.flying?input.pitch:0,speed);
      if(this.flying&&!this.launching)pitchRate=velocity.dy;
      const {x,z}=this.playerPosition;
      let dx=velocity.dx*dt,dz=velocity.dz*dt;
      if(waypoint){
        const dist=Math.hypot(waypoint.x-x,waypoint.z-z);
        const scale=dist?Math.min(1,speed*dt/dist):0;
        dx=(waypoint.x-x)*scale;dz=(waypoint.z-z)*scale;
      }
      if(ride&&!waypoint){dx=ride.dx*this.speedMultiplier;dz=ride.dz*this.speedMultiplier}
      if(this.flying)this.world.flightOpenings(this.playerPosition,true);
      if(this.inCouncil){
        const p=this.playerPosition;
        if(this.chamber!.move(p,dx,dz,this.councilPass)&&performance.now()>this.gateNotice){
          ui.toast("팸 임원·운영자만 들어갈 수 있어요");this.gateNotice=performance.now()+2600;
        }
        if(p.z>9.22&&Math.abs(p.x)<.93&&dz>0){this.leaveRoom();return 0}
      }else if(this.indoors){
        this.world.house.slide(this.playerPosition,dx,dz,this.railJump&&!this.grounded,this.flying);
        if(this.roomLevel===0&&this.playerPosition.z-this.world.house.origin.z>this.world.house.halfZ-1&&Math.abs(this.playerPosition.x-this.world.house.origin.x)<1&&!this.doorLock)this.askDoor();
      }else if(this.onRoof){
        const lot=this.roomPlot??this.family.plot!,p=this.playerPosition;
        this.world.slide(p,dx,dz);
        const radius=Math.max(Math.abs(p.x-lot.x),Math.abs(p.z-lot.z));
        if(radius>5.86){
          if(this.world.bridgeAt(p.x,p.z,p.y))this.onRoof=false;
          else{
            p.x=THREE.MathUtils.clamp(p.x,lot.x-5.86,lot.x+5.86);
            p.z=THREE.MathUtils.clamp(p.z,lot.z-5.86,lot.z+5.86);
          }
        }
      }else{
        if(!this.miningNode||dx||dz)this.world.slide(this.playerPosition,dx,dz);
        this.collide(dt,dx,dz);
        const p=this.playerPosition;
        const local=civicLocal(p.x,p.z);
        if(dx*Math.sin(civicYaw)+dz*Math.cos(civicYaw)<0&&this.grounded&&!this.flying&&Math.abs(local.x)<.86&&
          local.z>=3.35&&local.z<=4.37&&Math.abs(p.y-landing)<.12){
          this.enterCouncil();return 0;
        }
        if(!this.flying&&this.playerPosition.y<1)for(const plot of this.doors){
          // Test the approach apron before the finished shell, jambs or
          // wall colliders can push the capsule out of the threshold.
          if(!doorReached(this.playerPosition.x-plot.x,this.playerPosition.z-plot.z,z-plot.z,this.playerPosition.y,dx,dz))continue;
          if(this.grounded&&!this.doorLock&&this.canVisitHome(plot)){this.askDoor(plot);return 0}
        }
      }
      const mx=this.playerPosition.x-x,mz=this.playerPosition.z-z;
      this.distanceMoved=Math.hypot(mx,mz);
      if(this.distanceMoved>1e-6){
        const yaw=Math.atan2(mx,mz),rot=this.player.root.rotation;
        // flightVelocity uses camera yaw (forward is -sin(yaw), cos(yaw)).
        // Convert the resolved world displacement back to that basis after sliding.
        if(this.flying&&!waypoint&&input.moveZ<=0)this.flightHeading=-yaw;
        const diff=yaw-rot.y;
        rot.y+=Math.atan2(Math.sin(diff),Math.cos(diff))*(waypoint?1-Math.exp(-14*dt):1);
      }
      if(waypoint&&this.route){
        if(Math.hypot(waypoint.x-this.playerPosition.x,waypoint.z-this.playerPosition.z)<.01)this.route.points.shift();
        else if(dt>0&&this.distanceMoved<1e-6)this.stopMining();
        if(this.route&&!this.route.target&&!this.route.points.length){
          this.route=undefined;ui.setMessage("목적지에 도착했어요",1400);
        }
      }
      if (input.jumpPressed) this.jump();
      if (input.interactPressed) this.interact();
    }

    const { x, z } = this.playerPosition;
    if(this.flying){
      const floor=this.support(x,z,this.playerPosition.y+.15);
      const down=ui.vertical<0;
      if(down)this.launching=false;
      const next=flightStep(this.playerPosition.y,this.altitude,floor,dt,pitchRate,ui.vertical>0||input.jumpHeld,down,input.jumpHeld?1:Math.abs(ui.vertical));
      if(down&&next.y<=floor+.001){
        this.toggleFlight();this.grounded=true;next.y=floor;
      }
      const limit=this.indoors?Math.max(this.world.house.origin.y+STOREY-2.14,floor+.38):this.world.ceilingLimit(this.playerPosition);
      this.altitude=Math.min(limit,next.altitude);
      next.y=Math.min(limit,next.y);
      if(next.y>=this.altitude-.001)this.launching=false;
      this.velocityY=dt?(next.y-this.playerPosition.y)/dt:0;
      this.playerPosition.y=next.y;
      this.player.root.position.copy(this.playerPosition);
      return intentLength;
    }
    if(this.grounded)this.railJump=false;
    const STEP = 0.32;
    if (this.grounded) {
      // Follow the terrain height: step up small ledges/steps/rings, step down, or start falling off an edge.
      const support=this.support(x,z,this.playerPosition.y+STEP);
      const diff = support - this.playerPosition.y;
      if(diff>=-STEP)this.playerPosition.y=support;
      else this.grounded=false;
      if (this.grounded) this.velocityY = 0;
    }
    if (!this.grounded) {
      const previousY = this.playerPosition.y;
      this.velocityY -= 17.5 * dt;
      this.playerPosition.y += this.velocityY * dt;
      if (this.velocityY <= 0) {
        // Land cleanly on the highest walkable surface underneath (ground, plaza rings, bench seat, cliff shelf).
        const landTop=this.support(x,z,previousY+.06);
        if (this.playerPosition.y <= landTop) {
          this.playerPosition.y = landTop;
          this.velocityY = 0;
          this.grounded = true;
          if(ui.jumping&&!this.suppressJump)this.jump();
        }
      }
    }
    if(!this.onRoof&&!this.indoors)this.roomPlot=undefined;
    const home=this.doors.find(d=>Math.max(Math.abs(x-d.x),Math.abs(z-d.z))<=5.86&&this.canVisitHome(d));
    if(!this.onRoof&&!this.indoors&&home&&this.grounded)this.roomPlot=home;
    if(!this.onRoof&&!this.indoors&&home&&this.roomFloors&&this.grounded&&Math.abs(this.playerPosition.y-this.roofY)<.01&&
      Math.max(Math.abs(x-home.x),Math.abs(z-home.z))<=5.86&&this.canVisitHome(home)){
      this.onRoof=true;this.doorSide=0;
    }
    this.walkLandings();
    this.player.root.position.copy(this.playerPosition);
    return intentLength;
  }

  private updateCamera(input: ReturnType<InputController["frame"]>): void {
    input.yaw = this.input.yaw;
    input.pitch = this.input.pitch;
    input.distance = this.input.distance;
    const pivot = this.playerPosition.clone().add(new THREE.Vector3(0, 1.08, 0));
    if(this.isBuilding){
      this.camera.position.copy(this.eye);
      this.camera.rotation.set(-input.pitch,Math.PI-input.yaw,0,"YXZ");
      this.camera.zoom=4.8/input.distance;
      this.camera.updateProjectionMatrix();this.camera.updateMatrixWorld();return;
    }
    const horizontal = Math.cos(input.pitch) * input.distance;
    const desired = new THREE.Vector3(
      Math.sin(input.yaw) * horizontal,
      Math.sin(input.pitch) * input.distance,
      -Math.cos(input.yaw) * horizontal,
    );
    const direction = desired.clone().normalize();
    this.raycaster.set(pivot, direction);
    this.raycaster.far = input.distance;
    const hits = this.indoors||this.isBuilding?[]:this.raycaster.intersectObjects(this.world.fadeables, false);
    const blocked = hits.find((hit) => hit.distance > 0.2 && hit.distance < input.distance);
    let cameraDistance = input.distance;
    this.resetFades();
    if(hits.some(h=>h.object.parent===this.world.landmark&&h.distance<input.distance)){
      this.world.landmark.traverse(o=>{if(o instanceof THREE.Mesh)this.fadeMesh(o)});
    }
    if (blocked) {
      // When backed against a storefront, pivot up rather than crossing the
      // wall to enforce the usual minimum distance. Check the eaves too.
      cameraDistance = Math.max(2.3,blocked.distance-.55);
      if(blocked.distance<2.65){
        let building=blocked.object;
        while(building.parent&&building.parent!==this.scene)building=building.parent;
        if([...this.world.facilities.values()].some(group=>group===building)){
          const offset=Math.max(.02,blocked.distance-.38);
          direction.multiplyScalar(offset);
          direction.y=Math.sqrt(2.3**2-direction.x**2-direction.z**2);
          direction.normalize();
          this.raycaster.set(pivot,direction);
          this.raycaster.far=2.3;
          const roof=this.raycaster.intersectObjects(this.world.fadeables,false)[0];
          cameraDistance=roof?Math.max(.14,roof.distance-.3):2.3;
        }
      }
      if(blocked.object.parent!==this.world.landmark)this.fadeMesh(blocked.object as THREE.Mesh);
    }
    this.camera.position.copy(pivot).addScaledVector(direction, cameraDistance);
    this.camera.lookAt(pivot);
    this.camera.updateMatrixWorld();
    const emotePoint = this.playerPosition.clone().add(new THREE.Vector3(0, 2.45, 0)).project(this.camera);
    ui.positionEmote((emotePoint.x * 0.5 + 0.5) * window.innerWidth, (-emotePoint.y * 0.5 + 0.5) * window.innerHeight);
    const speechPoint = this.playerPosition.clone().add(new THREE.Vector3(0, 2.72, 0)).project(this.camera);
    ui.positionSpeech((speechPoint.x * 0.5 + 0.5) * window.innerWidth, (-speechPoint.y * 0.5 + 0.5) * window.innerHeight);
  }

  private fadeMesh(mesh: THREE.Mesh): void {
    const material = mesh.material;
    const materials = Array.isArray(material) ? material : [material];
    for (const item of materials) {
      if (!(item instanceof THREE.Material)) continue;
      if (!this.fades.has(item)) this.fades.set(item, { opacity: item.opacity, transparent: item.transparent, depthWrite: item.depthWrite });
      item.transparent = true;
      item.opacity = 0.22;
      item.depthWrite = false;
      item.needsUpdate = true;
    }
  }

  private resetFades(): void {
    for (const [material, original] of this.fades) {
      material.opacity = original.opacity;
      material.transparent = original.transparent;
      material.depthWrite = original.depthWrite;
      material.needsUpdate = true;
    }
    this.fades.clear();
  }

  private resize(): void {
    const width = Math.max(1, worldRoot.clientWidth);
    const height = Math.max(1, worldRoot.clientHeight);
    this.camera.aspect = width / height;
    this.camera.zoom=1;this.camera.fov = 48;
    this.camera.near = 0.2;
    this.camera.far = 430;
    // Keep the builder above the material tray while preserving the centre ray.
    const offset=this.isBuilding?0:-height/6;
    this.camera.setViewOffset(width,height,0,offset,width,height);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(width, height, false);
  }

  private updateAim(){
    const near=!this.isBuilding&&!this.transitioning&&this.grounded&&this.nearOwnPlot();
    document.getElementById("enter-build")!.hidden=!near;
    this.editor?.update(this.camera,this.playerPosition,this.isBuilding);
  }

  private nearOwnPlot(): boolean {
    const plot=this.family.plot;
    if(this.climb||this.indoors||this.onRoof||!plot)return false;
    return Math.abs(this.playerPosition.x - plot.x) <= 9.2 && Math.abs(this.playerPosition.z - plot.z) <= 9.2;
  }

  private store(list:ResourceStack[],limit:number,kind:ResourceKind,amount:number){
    if(list===this.pack){
      if(this.room(kind)<amount)return 0;
      const existing=list.find(s=>s.kind===kind);
      if(existing)existing.amount+=amount;
      else list.push({kind,amount});
      return amount;
    }
    let left=amount;
    const max=this.stackLimit(kind);
    while(left>0){
      let stack=list.find(s=>s.kind===kind&&s.amount<max);
      if(!stack){
        if(list.length>=limit)break;
        stack={kind,amount:0};list.push(stack);
      }
      const n=Math.min(max-stack.amount,left);stack.amount+=n;left-=n;
    }
    return amount-left;
  }
  private addResource(kind:ResourceKind,amount:number){return this.store(this.pack,this.packSize,kind,amount)}

  private removeResource(kind: ResourceKind, amount: number): boolean {
    if(this.pack.reduce((n,s)=>n+(s.kind===kind?s.amount:0),0)<amount)return false;
    for(const stack of [...this.pack])if(stack.kind===kind&&amount){
      const take=Math.min(stack.amount,amount);stack.amount-=take;amount-=take;
      if(!stack.amount)this.pack.splice(this.pack.indexOf(stack),1);
    }
    return true;
  }

  private resourceName(kind:ResourceKind){return goods[kind][0]}

  private updateUI(): void {
    for(const id of this.outfit.owned)if(!this.collection.seen.includes(id))this.collection.seen.push(id);
    this.savePosition();
    void this.photo?.refresh(this.outfit,undefined,isAdmin());
    const snapshot: GameSnapshot = {ruby:this.ruby,bag:this.bag,ropes:this.ropes,renamePass:this.renamePass,skinTickets:this.skinTickets, ticket:this.family?.personal.ticket, boxes:this.collection.boxes, plot:this.family?.plot?.id??"",progress:this.family?.progress??"",packSize:this.packSize, level: this.level, xp: this.xp, money: this.money, backpack: this.pack, bank: this.bank, capacity:this.capacity,wardrobe:this.outfit,equipped:this.equipped,activeTool: this.activeTool };
    ui.update(snapshot);
  }

  private resetCamera(): void {
    this.input.yaw = Math.PI;
    this.input.pitch = 0.34;
    this.input.distance = 8;
    ui.toast("시점을 기본 위치로 돌렸어요.");
  }

  private raceClock=new RaceClock();
  private animate = (): void => {
    if(this.absence.expired)return;
    requestAnimationFrame(this.animate);
    if(this.absence.paused)return;
    const elapsed=this.clock.getDelta(),dt=Math.min(.05,elapsed);
    if(this.flying)this.input.yaw+=ui.yawRate*1.6*dt;
    const input = this.input.frame();
    if(this.started)this.circuit?.poll(this.playerPosition);
    const racing=this.circuit?.running;
    let moveAmount=0;
    if(racing){
      this.distanceMoved=this.raceClock.advance(elapsed,step=>{
        if(!this.circuit!.running)return 0;
        if(!this.circuit!.stuntRide)moveAmount=this.updateMovement(input,step);
        return this.circuit!.update(this.playerPosition,input,step,this.motorSpeed);
      });
      this.player.root.position.copy(this.playerPosition);
    }
    if(!this.circuit?.running)this.raceClock.reset();
    if(!this.indoors&&this.world.security(this.playerPosition.x,this.playerPosition.z,this.councilPass,dt)&&performance.now()>this.gateNotice){
      ui.toast("팸 임원·운영자만 들어갈 수 있어요");this.gateNotice=performance.now()+4500;
    }
    this.world.flying=this.flying;
    if(!racing)moveAmount=this.updateMovement(input,dt);
    this.drawGuide();
    if(!this.isBuilding&&!this.indoors)this.map.update(this.playerPosition.x,this.playerPosition.z,this.player.root.rotation.y,this.indoors);
    this.world.highlight(this.playerPosition);ui.proximity();
    this.updateMining(performance.now(),moveAmount);
    if(!racing)this.gather(dt);
    this.market?.tick(performance.now());
    this.neighbours?.update(performance.now(),dt,this.person,this.publicPose,this.indoors);
    const arrange=document.querySelector<HTMLElement>("#arrange")!;
    const editable=this.canArrange();
    if(!editable&&this.work.arranging)this.work.stop();
    if(editable!==arrange.classList.contains("editable"))arrange.classList.toggle("editable",editable);
    if(this.seated)this.renewSeat();
    if(this.player.lying){
      this.sleepCredit+=sleepXP(dt,true,remote.active&&!this.absence.paused&&!this.transitioning,!document.hidden&&!document.querySelector("dialog[open]"));
      if(this.sleepCredit>=1){this.sleepCredit--;this.xp++;this.level=levelForXp(this.xp);this.updateUI()}
    }
    const bench = this.seated ?? (this.started && this.grounded ? this.closestBench() : null);
    this.nearBench = bench;
    const sitMode: "none" | "near" | "seated" | "bed" = this.seated ? "seated" : bench?.bed?"bed":bench ? "near" : "none";
    if (sitMode !== this.sitUiMode) { this.sitUiMode = sitMode; ui.setSitState(sitMode); }
    this.sun.target.position.set(this.playerPosition.x, 0, this.playerPosition.z);
    this.sun.position.set(this.playerPosition.x - 45, 85, this.playerPosition.z + 35);
    const now=performance.now();
    if(ui.attacking())this.attack(true);
    this.player.stunned=this.circuit?.stunned??false;
    this.player.update(dt,now,this.distanceMoved,this.grounded||this.isBuilding,this.velocityY,input.running||moveAmount>.91,this.flying,input.moveX);
    if(!this.indoors&&!this.isBuilding)this.demo?.update(now);
    if(!this.indoors&&!this.isBuilding)for(const {character} of this.world.staff)character.update(dt,now,0,true);
    if(this.started&&!this.isBuilding&&!this.indoors){
      this.tutor.update(now);this.tutor.root.rotation.y=Math.atan2(this.camera.position.x-this.tutor.root.position.x,this.camera.position.z-this.tutor.root.position.z);
      const names=this.family.shown;tag(this.player.root,this.person(),names);
      const people=[...this.demo?.people??[],...this.neighbours?.people??[]];
      for(const root of this.others){
        const p=people.find(v=>v.id===root.userData.peer);if(p)tag(root,p,names);
      }
    }
    this.ropeControls();
    this.seat(now);
    if(this.rope.visible)this.rope.follow(this.player.waist(),this.player.root.rotation.y,now);
    this.camera.up.set(0,1,0);
    if(this.circuit?.stuntRide)this.circuit.camera(this.camera,this.playerPosition);else this.updateCamera(input);
    this.updateAim();
    if(performance.now()-this.lastSave>2500){this.savePosition();this.lastSave=performance.now()}
    if(!this.indoors&&!this.isBuilding)this.world.updateDust(performance.now());
    if(this.inCouncil)this.chamber!.view(this.camera.position,this.councilPass);
    else if(this.indoors)this.world.house.cutaway(this.camera.position);
    this.renderer.render(this.activeScene,this.camera);
    this.fpsFrames++;
    this.fpsTime += dt;
    if (this.fpsTime >= 0.8) {
      const fps = Math.round(this.fpsFrames / this.fpsTime);
      const indicator = overlay.querySelector<HTMLElement>("#fps-indicator");
      if (indicator) indicator.textContent = `${fps} fps · 목표 60`;
      this.fpsFrames = 0; this.fpsTime = 0;
    }
  };
}

try {
  game = new AjitGame();
  void arrival.ready(ready);
} catch (error) {
  console.error(error);
  root.innerHTML = `<div style="padding:2rem;color:#33443c;font-family:system-ui"><h1>3D 월드를 시작하지 못했어요</h1><p>WebGL을 지원하는 최신 브라우저에서 열어 주세요.</p></div>`;
}

// Lightweight hook for automated preview verification (does nothing in normal play).
if(import.meta.env.DEV)(window as unknown as { __ajit?: unknown }).__ajit = {
  teleport: (x: number, z: number, yaw?: number, pitch?: number, distance?: number) => game?.relocate(x, z, yaw, pitch, distance),
  chat: (text: string) => game?.sendChat(text),
  toggleSit: () => game?.toggleSit(),
  dock: (size: number) => ui.setChatSize(size),
  state: () => game?.debugState(),
  publicPose: () => game?.publicPose,
  staff: () => game?.debugStaff(),
};
