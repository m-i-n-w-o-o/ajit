// Relief silhouettes share one light source. Only the ink changes on selection.
const shapes:Record<string,string>={
 hat:'<ellipse cx="24" cy="29" rx="22" ry="6"/><path d="M10 28 14 16C16 9 32 9 34 16L38 28Q24 34 10 28Z"/><path d="M12 22Q24 27 36 22" stroke-width="3"/>',
 tools:'<path d="M7 18C4 4-4 14 9 25M11 17Q12 5 18 17M19 23l10-8" fill="none" stroke="currentColor" stroke-width="3"/><path d="M6 16H23L20 31H9Z"/><path d="M25 34 40 14M40 14l-4-4 3-4 7 5-3 5Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M27 27 33 32Q28 42 21 39Q19 34 27 27Z"/>',
 coat:'<path d="M16 8 9 12 2 34 9 37 15 23 13 39 35 39 33 23 39 37 46 34 39 12 32 8Q24 17 16 8Z"/><path d="M15 35H33M16 8Q24 22 32 8M4 30l6 3m28 0 6-3" fill="none"/>',
 bike:'<g fill="none" stroke="currentColor" stroke-width="2.7"><circle cx="11" cy="30" r="9"/><circle cx="37" cy="30" r="9"/><path d="M11 30 18 17 24 30H11L32 17H18l-3-6m-5 0h10m17 19-7-21h7q5 0 2 4"/></g>',
 bag:'<rect x="18" y="4" width="12" height="10" rx="5" fill="none" stroke="currentColor" stroke-width="3"/><rect x="5" y="22" width="38" height="15" rx="5"/><rect x="10" y="10" width="28" height="31" rx="6"/><rect x="10" y="10" width="28" height="15" rx="6"/><rect x="21" y="21" width="6" height="8" rx="2"/><rect x="15" y="30" width="18" height="7" rx="2"/>',
 bricks:[0,1,2].map(y=>Array.from({length:y+1},(_,i)=>'<rect rx="2" x="'+(17-y*7.5+i*15)+'" y="'+(10+10*y)+'" width="14" height="9"/>').join("")).join(""),
 gem:'<path d="M11 38 4 19 16 23 14 13 24 3 33 14 31 23 44 18 37 38Z"/><path d="M14 13 25 20 33 14M25 20 24 38M16 23 19 38M31 23 28 38M4 19 17 38M44 18 31 38" fill="none"/>',
 leaf:'<path d="M6 40 30 16M16 30Q3 26 6 11Q19 17 16 30M21 25Q22 7 41 6Q39 22 21 25M14 33Q26 23 38 31Q28 39 14 33Z"/><path d="M10 36 36 10" fill="none"/>',
 gift:'<rect x="7" y="19" width="34" height="22" rx="3"/><rect x="5" y="14" width="38" height="8" rx="2"/><path d="M24 14C3 16 13-5 24 14C35-5 45 16 24 14Z" fill="none" stroke="currentColor" stroke-width="3"/><path d="M20 14h8v27h-8Z"/>',
 scale:'<path d="M24 6v34m-9 0h18M5 15 43 8M9 15 2 29h14Zm29-6-7 16h14Z" stroke="currentColor" stroke-width="2.7" fill="none"/><path d="M2 29h14q-7 12-14 0m29-4h14q-7 12-14 0"/>',
 vault:'<rect x="5" y="6" width="38" height="35" rx="6"/><rect x="9" y="10" width="30" height="27" rx="3"/><circle cx="23" cy="24" r="8"/><circle cx="23" cy="24" r="3"/><path d="M34 19v10M10 18H6M10 29H6" stroke-width="3"/>',
 hammer:'<path d="M4 35 23 16 28 21 9 40Z M14 14 24 4 42 22 32 32Z M22 37h19l4 5H18Z"/><path d="M17 11 35 29M21 7 39 25"/>'
};
export function relief(key:string){
 return '<svg class="relief" viewBox="0 0 48 46" aria-hidden="true" fill="currentColor" stroke="var(--cut)" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.4">'+shapes[key]+'</svg>';
}
export const folders:Record<string,string[][]>={
 shop:[["hat","모자 · 장신구"],["tools","도구 · 자원"],["coat","옷 · 신발"],["bike","탈것"],["hat","꾸미기·외형"],["bricks","벽돌"],["bag","기타"],["gift","행운의 상자"]],
 bag:[["bag","전체"],["tools","장비"],["leaf","재료"],["gift","상자"]],
 bank:[["bag","전체"],["tools","장비"],["leaf","재료"],["gift","상자"]]
};
export function folderTabs(view:string,index:number){
 return folders[view].map(([key,label],i)=>'<button data-folder="'+i+'" aria-pressed="'+(i===index)+'" aria-label="'+label+'" title="'+label+'">'+relief(key) +label+'</button>').join("");
}
