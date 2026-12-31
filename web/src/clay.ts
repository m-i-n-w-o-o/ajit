// Small hand-drawn pictograms with the same outline and palette as the clay controls.
const art:Record<string,string>={
 mail:'<rect fill="#d66841" x="6" y="10" width="27" height="22" rx="6"/><path d="M24 13v14H6v-9q2-10 10-9" fill="#ee9261"/><path fill="#ffedd1" d="M4 19h20v14H4zM4 19l10 8 10-8"/><path d="M30 16V4h7v6h-7" fill="#ffb533"/>',
 map:'<path d="M3 9l11-4 12 4 11-4v26l-11 4-12-4-11 4z" fill="#91c489"/><path d="M14 5v26l12 4V9z" fill="#ffe9b4"/><path d="M4 24l10-4 12 6 10-5" stroke="#fff4cb" stroke-width="4"/><path fill="#ec7044" d="M21 20Q6 4 21 3q15 1 0 17"/><circle cx="21" cy="9" r="3" fill="#fff2d7"/>',
 shop:'<path fill="#b4d2c0" d="M7 16h26v18H7z"/><path fill="#ffdfae" d="M13 22h14v12H13z"/><path fill="#db7754" d="M4 15 9 6h22l5 9v2a4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0 4 4 0 0 1-8 0Z"/><path fill="#fff0cb" d="M12 15l3-9h5v11a4 4 0 0 1-8 0zM28 15l-2-9h5l5 9v2a4 4 0 0 1-8 0Z"/><path d="M4 35h32M20 22v11"/>',
 bank:'<path fill="#efa18a" d="M7 17q2-6 10-7 13-2 16 7 4 7-4 12v5h-5l-2-3h-7l-2 3H9v-6l-4-3H3v-7h4l1-8 6 3"/><circle cx="11" cy="20" r="1"/><path d="M16 15h8m9 3q6-2 4-5-3-2-3 1" fill="none"/><circle cx="21" cy="7" r="5" fill="#eeb959"/><path fill="#ffc96e" d="M26 25h11v10H26z"/><path d="M26 29h11m-11 3h11"/>',
 bag:'<rect x="14" y="4" width="12" height="8" rx="4" fill="#c08148"/><rect x="3" y="17" width="34" height="17" rx="5" fill="#b8804e"/><rect x="7" y="9" width="26" height="27" rx="6" fill="#dc9b5c"/><rect x="7" y="9" width="26" height="14" rx="5" fill="#efbd78"/><rect x="17" y="18" width="6" height="10" rx="2" fill="#a46842"/><path d="M12 13h15" stroke="#ffe1a7"/>',
 estate:'<path fill="#efcf95" d="M7 16h26v18H7Z"/><path fill="#c67a52" d="M3 18 18 5h5l14 13Z"/><path fill="#8eaa70" d="M16 23h8v11h-8Z"/><path d="M4 35h32"/>',
 more:'<rect x="7" y="7" width="26" height="29" rx="4" fill="#ffe9bd"/><rect x="14" y="3" width="12" height="8" rx="3" fill="#b69a77"/><path d="M13 17h14m-14 6h14m-14 6h14" stroke="#727d50" stroke-width="3"/>',
 ranking:'<path fill="#e8aa4f" d="m20 4 5 10 11 2-8 8 2 11-10-6-10 6 2-11-8-8 11-2Z"/>',
 chat:'<path fill="#b6ce8e" d="M4 16Q4 6 19 6t17 12q0 12-16 12l-11 6 2-8Q4 25 4 16Z"/><path d="M12 16h16m-16 6h10"/>',
 report:'<path fill="#e88668" d="M10 6q6-3 12 0t11 0v16q-5 4-11 0t-12 0Z"/><path d="M10 5v30" stroke-width="3"/>',
 smile:'<circle cx="20" cy="20" r="16" fill="#f6cb80"/><path d="M14 16v3m12-3v3m-13 5q7 9 14 0" stroke-width="2.6" fill="none"/>',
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
