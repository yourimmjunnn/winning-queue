# E-SPORTS존 위닝 대기표

## 1. Supabase
새 프로젝트 생성 → SQL Editor에서 `supabase/schema.sql` 전체를 한 번 실행.
Project Settings → API에서 URL, anon key, service_role key 확인.

## 2. 환경변수
`.env.example`을 `.env.local`로 복사해 입력.
`SUPABASE_SERVICE_ROLE_KEY`, `ADMIN_PIN`에는 절대 NEXT_PUBLIC_을 붙이지 말 것.

## 3. 로컬 실행 (Node 20 이상)
    npm install
    npm run dev
참가자 http://localhost:3000 , 운영자 http://localhost:3000/admin

## 4. 배포 (Vercel)
GitHub에 올림 → Vercel에서 Import → 환경변수 4개 등록 → Deploy.
배포 주소(/)로 QR코드 생성. 배너는 `public/keyvisual.png`에 넣고 다시 배포.

## RLS 구조
- tickets, counter: 정책 없음(직접 접근 불가). 참가자는 RPC만 사용
- queue_signal: 개인정보 없는 변경 신호만 공개
- 호출/입장/초기화: 서버(/api/admin)에서 PIN 확인 후 처리

## 행사 전 점검
- 화면이 꺼지거나 브라우저를 닫은 휴대폰에는 소리·진동이 가지 않음
- iPhone은 웹 진동 미지원, 무음 모드에서는 알림음이 안 날 수 있음
- 새로고침 후에는 '알림음 켜기'를 다시 눌러야 소리가 남
- 휴대폰 본인인증이 없어 타인 번호 입력이나 반복 발급 시도는 막지 못함
- 행사 종료 후 전체 초기화로 전화번호 삭제
- 실제 휴대폰 2대 이상으로 발급·호출·취소를 미리 시험할 것
