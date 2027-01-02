// Small hand-drawn pictograms with the same outline and palette as the clay controls.
const art:Record<string,string>={
 smile:'<circle cx="20" cy="20" r="16" fill="#ffc581"/><path d="M13 16v3m14-3v3M13 24q7 9 14 0" fill="none"/>',
 book:'<rect x="7" y="5" width="26" height="31" rx="4" fill="#8ebda5"/><path d="M13 6v29M17 12h11M17 18h8M9 31h23" fill="none"/>',
 ticket:'<path d="M5 13h30v22H5Z" fill="#d77453"/><path d="M3 11h34v8H3zM17 11h6v24h-6zM20 11Q5 9 11 4q6-3 9 7 5-12 10-6 2 6-10 6" fill="#ffdc81"/>',
 group:'<circle cx="13" cy="14" r="8" fill="#ffcb9a"/><circle cx="27" cy="15" r="7" fill="#ebb086"/><path d="M2 33q11-24 22 0Z" fill="#82bdaa"/><path d="M17 34q11-22 21 0Z" fill="#da8963"/>',
 settings:'<circle cx="20" cy="20" r="14" fill="#a3c9c9" stroke-width="6" stroke-dasharray="6 5"/><circle cx="20" cy="20" r="6" fill="#fff2d3"/>',
 report:'<path d="M8 33V16h24v18" fill="none" stroke-width="4"/><rect x="3" y="6" width="34" height="21" rx="3" fill="#dfaa71"/><path d="M10 13h20M10 19h12"/>',
 key:'<path d="M5 32 21 16l4 4L11 35H5zm6-5 6 6" fill="#f0bd64"/><circle cx="26" cy="13" r="10" fill="#f5c16d"/><circle cx="26" cy="13" r="4" fill="#fff2de"/>',
 mail:'<rect fill="#d66841" x="6" y="10" width="27" height="22" rx="6"/><path d="M24 13v14H6v-9q2-10 10-9" fill="#ee9261"/><path fill="#ffedd1" d="M4 19h20v14H4zM4 19l10 8 10-8"/><path d="M30 16V4h7v6h-7" fill="#ffb533"/>',
 map:'<path d="M3 9l11-4 12 4 11-4v26l-11 4-12-4-11 4z" fill="#91c489"/><path d="M14 5v26l12 4V9z" fill="#ffe9b4"/><path d="M4 24l10-4 12 6 10-5" stroke="#fff4cb" stroke-width="4"/><path fill="#ec7044" d="M21 20Q6 4 21 3q15 1 0 17"/><circle cx="21" cy="9" r="3" fill="#fff2d7"/>',
 shop:'<path fill="#b4d2c0" d="M7 16h26v18H7z"/><path fill="#ffdfae" d="M13 22h14v12H13z"/><path fill="#db7754" d="M4 15 9 6h22l5 9v2a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0Z"/><path fill="#fff0cb" d="M12 15l3-9h5v11a4 4 0 0 1-8 0zM28 15l-2-9h5l5 9v2a4 4 0 0 1-8 0Z"/><path d="M4 35h32M20 22v11"/>',
 bank:'<path fill="#efa18a" d="M7 17q2-6 10-7 13-2 16 7 4 7-4 12v5h-5l-2-3h-7l-2 3H9v-6l-4-3H3v-7h4l1-8 6 3"/><circle cx="11" cy="20" r="1"/><path d="M16 15h8m9 3q6-2 4-5-3-2-3 1" fill="none"/><circle cx="21" cy="7" r="5" fill="#eeb959"/><path fill="#ffc96e" d="M26 25h11v10H26z"/><path d="M26 29h11m-11 3h11"/>',
 bag:'<rect x="14" y="4" width="12" height="8" rx="4" fill="#c08148"/><rect x="3" y="17" width="34" height="17" rx="5" fill="#b8804e"/><rect x="7" y="9" width="26" height="27" rx="6" fill="#dc9b5c"/><rect x="7" y="9" width="26" height="14" rx="5" fill="#efbd78"/><rect x="17" y="18" width="6" height="10" rx="2" fill="#a46842"/><path d="M12 13h15" stroke="#ffe1a7"/>',
 estate:'<path fill="#efcf95" d="M7 16h26v18H7Z"/><path fill="#c67a52" d="M3 18 18 5h5l14 13Z"/><path fill="#8eaa70" d="M16 23h8v11h-8Z"/><path d="M4 35h32"/>',
 more:'<rect x="7" y="7" width="26" height="29" rx="4" fill="#ffe9bd"/><rect x="14" y="3" width="12" height="8" rx="3" fill="#b69a77"/><path d="M13 17h14m-14 6h14m-14 6h14" stroke="#727d50" stroke-width="3"/>',
 ranking:'<path fill="#e8aa4f" d="m20 4 5 10 11 2-8 8 2 11-10-6-10 6 2-11-8-8 11-2Z"/>',
 chat:'<path fill="#b6ce8e" d="M4 16Q4 6 19 6t17 12q0 12-16 12l-11 6 2-8Q4 25 4 16Z"/><path d="M12 16h16m-16 6h10"/>',
 jump:'<path d="M6 22 20 5l14 17-9-2v10H15V20Z" fill="#fff0c7"/><path d="M13 35h14"/>'
};
export function clay(id:string){
  return `<svg viewBox="0 0 40 40" width="30" height="30" fill="#68462f" stroke="#68462f" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${art[id]}</svg>`;
}
export function brickIcon(color:string,holes:boolean){
  return `<svg viewBox="0 0 52 34" width="48" height="30" aria-hidden="true" stroke="#704834" stroke-width="1.1" stroke-linejoin="round">
    <path fill="${color}" d="m3 16 30-14 16 7v10L19 33 3 26Z"/>
    <path fill="#fff" fill-opacity=".24" d="m3 16 30-14 16 7-30 14Z"/>
    <path fill="#5e341d" fill-opacity=".19" d="M3 16l16 7v10L3 26Z"/>
    ${holes?[0,1,2].map(i=>`<ellipse cx="${17+i*9}" cy="${16-4*i}" rx="1.85" ry="1.1" fill="#7b4732"/>`).join(""):'<path d="M24 24l20-10" stroke="#fff9"/>'}
  </svg>`;
}
