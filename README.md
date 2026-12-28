# 아지트(AJIT) v3.2

아지트는 유저가 수원 채널에서 도시와 경제를 함께 만드는 3D 소셜 샌드박스 RPG입니다.
현재 PR은 Phase 1의 웹 3D 기반과 로컬 플레이 수직 슬라이스를 추가합니다.

## 프로젝트 위치

- `web/`: Vite + TypeScript + Three.js 클라이언트
- `docs/`: Phase 1 아키텍처와 범위 기록
- `supabase/`: 인증·데이터 경계용 초기 스키마
- 기존 루트 2.5D 빌드: 보존 상태 유지

## 로컬 실행

```powershell
cd web
npm install
npm run dev
```

Vite가 표시하는 LAN 주소를 같은 Wi-Fi의 iPhone Safari에서 열 수 있습니다.

## 보안·현재 제한

현재 브라우저 플레이는 로컬 프로토타입입니다. 코인, 자원, 채팅, 신고, 랭킹은 서버 권위 기능으로 연결되지 않았으며 이 파일들은 실제 계정·비밀값을 포함하지 않습니다. Supabase에 연결하기 전에는 실서비스 데이터로 사용하지 않습니다.
