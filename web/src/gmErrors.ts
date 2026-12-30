export function gmError(status?:number,message?:string){
    if(status===404)return ("운영자 도우미가 아직 배포되지 않았어요.");
    if(status===401||status===403||message==="forbidden")return ("로그인 상태와 운영자 권한을 확인하세요.");
    if(!status)return ("네트워크 연결을 확인하고 다시 시도하세요.");
    if(status===422)return ("지원하지 않는 명령이에요. 예시를 확인하세요.");
    return ("도우미 서버가 요청을 처리하지 못했어요. 입력값과 서버 설정을 확인하세요.");
  }
