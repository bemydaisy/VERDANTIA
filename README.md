# ECO BEAUTY GUIDE

친환경 주장, 근거와 함께 확인하고 두 제품을 비교하는 웹앱(안내 챗봇 포함)입니다.

## 로컬 실행

```bash
npm install
cp .env.example .env
# .env 파일에 GEMINI_API_KEY 입력
npm run dev
```

브라우저에서 `http://localhost:3000` 으로 접속합니다.

## Vercel 배포 방법

1. 이 저장소를 GitHub에 업로드합니다.
2. Vercel에서 **Add New > Project**로 해당 GitHub 저장소를 연결합니다.
   - Framework Preset: `Vite` (`vercel.json` 자동 인식)
   - Build Command: `npm run build`
   - Output Directory: `dist`
   - API Route: `/api/chat` (`api/chat.ts` 서버리스 함수 자동 배포)
3. **Settings > Environment Variables**에 아래 환경 변수를 추가합니다.
   - Key: `GEMINI_API_KEY`
   - Value: 본인의 Google Gemini API 키
4. **Deploy**를 실행합니다.
