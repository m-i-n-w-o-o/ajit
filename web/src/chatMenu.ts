export function setMenu(button:HTMLButtonElement,open=false){
  button.textContent=open?"▼":"▲";
  button.setAttribute("aria-expanded",String(open));
  button.setAttribute("aria-label",open?"채팅 메뉴 접기":"채팅 메뉴 펼치기");
}
