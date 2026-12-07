export type ClaimStatus = "verified" | "claimed" | "unverified";
export type PrefKey = "refill" | "certification" | "recycling";

export interface ProductClaim {
  text: string;
  status: ClaimStatus;
  evidence: string;
  sourceUrl: string | null;
}

export interface Product {
  id: string;
  name: string;
  brand: string;
  category: string;
  packaging: string | null;
  recycling: string | null;
  refill: boolean | null;
  certification: string | null;
  claims: ProductClaim[];
}

/* ===== 데이터 (가상 제품 6개). 값이 null이면 "미공개"로 표시 ===== */
export const PRODUCTS: Product[] = [
  {
    id: "s1",
    name: "리프 시카 세럼",
    brand: "모스랩 (가상)",
    category: "세럼",
    packaging: "유리 용기 + 플라스틱 스포이트",
    recycling: "유리는 분리배출, 스포이트는 일반 플라스틱으로 분리",
    refill: false,
    certification: null,
    claims: [
      {
        text: "재활용 가능한 유리 용기 사용",
        status: "verified",
        evidence: "브랜드 공식 분리배출 안내 페이지에 소재별 배출 방법이 게시됨",
        sourceUrl: "https://example.com/mosslab/recycle",
      },
      {
        text: "자연 유래 성분 98%",
        status: "claimed",
        evidence: "브랜드 자체 표기이며 산정 기준 공개 자료는 확인되지 않음",
        sourceUrl: "https://example.com/mosslab/ingredients",
      },
    ],
  },
  {
    id: "s2",
    name: "모이스트 토너 에센스",
    brand: "다온비 (가상)",
    category: "세럼",
    packaging: "재생 PET 용기",
    recycling: "라벨 제거 후 PET 분리배출",
    refill: true,
    certification: "재생 원료 사용 인증 (가상)",
    claims: [
      {
        text: "재생 PET 50% 사용",
        status: "verified",
        evidence: "인증기관 공개 목록에서 해당 제품 확인",
        sourceUrl: "https://example.com/cert/daonbi",
      },
      {
        text: "리필 시 플라스틱 70% 절감",
        status: "claimed",
        evidence: "브랜드 자체 산정치이며 비교 기준이 공개되지 않음",
        sourceUrl: "https://example.com/daonbi/refill",
      },
      {
        text: "지구를 생각하는 포뮬러",
        status: "unverified",
        evidence: "",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "c1",
    name: "데일리 선크림 SPF50+",
    brand: "선브릿지 (가상)",
    category: "선크림",
    packaging: "플라스틱 튜브",
    recycling: null,
    refill: false,
    certification: null,
    claims: [
      {
        text: "산호초에 안전한 자외선 차단 성분",
        status: "claimed",
        evidence: "성분명은 공개되어 있으나 환경 영향 평가 자료는 확인되지 않음",
        sourceUrl: "https://example.com/sunbridge/reef",
      },
      {
        text: "친환경 튜브",
        status: "unverified",
        evidence: "",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "k1",
    name: "글로우 쿠션 (리필 포함)",
    brand: "아르보 (가상)",
    category: "쿠션",
    packaging: "플라스틱 케이스 + 금속 거울 + 퍼프",
    recycling: "다중 소재라 분리 후 배출 필요",
    refill: true,
    certification: null,
    claims: [
      {
        text: "리필로 케이스 재사용 가능",
        status: "verified",
        evidence: "공식 쇼핑몰에서 리필 단독 상품 판매 확인",
        sourceUrl: "https://example.com/arbo/refill",
      },
      {
        text: "포장재 최소화",
        status: "claimed",
        evidence: "구체적 감축량 자료 없음",
        sourceUrl: "https://example.com/arbo/package",
      },
    ],
  },
  {
    id: "l1",
    name: "벨벳 틴트",
    brand: "로제하우스 (가상)",
    category: "립",
    packaging: "혼합 소재 튜브 (플라스틱 + 알루미늄)",
    recycling: null,
    refill: null,
    certification: null,
    claims: [
      {
        text: "지속가능한 패키지",
        status: "unverified",
        evidence: "",
        sourceUrl: null,
      },
    ],
  },
  {
    id: "o1",
    name: "퓨어 클렌징 오일",
    brand: "오션리프 (가상)",
    category: "클렌징오일",
    packaging: "유리병 + 알루미늄 펌프",
    recycling: "유리병·금속 펌프 분리 배출",
    refill: true,
    certification: "비건 인증 (가상)",
    claims: [
      {
        text: "리필 파우치 제공",
        status: "verified",
        evidence: "브랜드 공식 홈페이지 리필 상품 페이지 확인",
        sourceUrl: "https://example.com/oceanleaf/refill",
      },
      {
        text: "바다에 안전한 세정 성분",
        status: "claimed",
        evidence: "브랜드 문구만 있고 시험 자료는 공개되지 않음",
        sourceUrl: "https://example.com/oceanleaf/safe",
      },
    ],
  },
];

export const ST: Record<ClaimStatus, { ico: string; label: string }> = {
  verified: { ico: "🟢", label: "확인 가능" },
  claimed: { ico: "🟡", label: "기업 주장" },
  unverified: { ico: "⚪", label: "근거 미확인" },
};

export const PREF: Record<PrefKey, string> = {
  refill: "리필",
  certification: "인증",
  recycling: "재활용",
};

export const INTS: Record<PrefKey, string> = {
  refill: "리필 가능 여부",
  certification: "환경 인증",
  recycling: "재활용 안내",
};

function formatValue(v: string | boolean | null | undefined): string {
  if (v === null || v === undefined) return "미공개";
  if (v === true) return "가능";
  if (v === false) return "불가";
  return v;
}

export function buildSiteKnowledgeContext(): string {
  const productLines = PRODUCTS.map((p, idx) => {
    const claimsText = p.claims
      .map((c) => {
        const label = ST[c.status].label;
        const evidence = c.evidence ? c.evidence : "현재 확인 가능한 근거가 부족합니다.";
        const source = c.sourceUrl ? c.sourceUrl : "연결된 출처 없음";
        return `    - [${label}] "${c.text}" | 근거: ${evidence} | 출처: ${source}`;
      })
      .join("\n");

    return [
      `${idx + 1}. ${p.name} (브랜드: ${p.brand}, 카테고리: ${p.category})`,
      `   - 패키징: ${formatValue(p.packaging)}`,
      `   - 재활용 안내: ${formatValue(p.recycling)}`,
      `   - 리필: ${formatValue(p.refill)}`,
      `   - 환경 인증: ${formatValue(p.certification)}`,
      `   - 친환경 주장 목록 (${p.claims.length}건):`,
      claimsText,
    ].join("\n");
  }).join("\n\n");

  return `[사이트 게재 내용: ECO BEAUTY GUIDE]

1. 사이트 개요
- 사이트명: ECO BEAUTY GUIDE
- 한 줄 소개: 친환경 주장, 근거와 함께 확인하고 두 제품을 비교하세요.
- 핵심 설명: 화장품의 환경 정보를 한곳에 모아 보여주고, 브랜드의 친환경 문구가 확인된 사실인지 기업의 주장인지 구분해 주며, 두 제품을 같은 기준으로 비교해 주는 서비스입니다.
- 주요 안내 문구: 데모용 가상 데이터입니다. 실제 제품의 환경 정보가 아닙니다.

2. 상단 메뉴
- 서비스 소개, 제품 검색, 제품 상세, 비교 (최대 2개), 내 선택 (저장한 제품), 로그인, 회원가입 (로그인 후에는 '{이름}님' 탭으로 표시)
- 우측 상단 버튼: '저장 데이터 초기화' (저장한 비교·관심 항목·내 선택·회원 정보를 모두 삭제)

3. 이 서비스는 이런 곳이에요
- 정보를 한곳에 모아요: 패키징 소재, 재활용 방법, 리필 여부, 환경 인증을 제품마다 같은 형식으로 보여줍니다.
- 주장과 근거를 나눠 보여줘요: 브랜드 문구마다 근거 자료를 연결하고 '확인 가능 · 기업 주장 · 근거 미확인' 라벨을 붙입니다. 출처 링크로 직접 확인할 수 있습니다.
- 두 제품을 나란히 비교해요: 고른 두 제품을 같은 항목으로 비교하고, 값이 다른 항목(배경색 표시)과 공개되지 않은 항목(미공개)을 한눈에 보여줍니다.

4. 대상 사용자 (가상 페르소나)
- 가치소비를 지향하며 화장품을 자주 사는 사회 초년~직장인 소비자
- 김○○ · 26세 직장인 (가상 페르소나, 서비스 기획용 가상 인물이며 실제 고객 인터뷰로 검증 예정)
- 불편 사항: 여러 사이트를 방문해야 함, "친환경" 광고의 근거를 알기 어려움, 제품마다 공개 정보가 달라 비교가 어려움

5. 서비스의 목적 및 원칙
- 소비자가 직접 판단할 수 있게 돕는 것이 목적입니다.
- 특정 제품을 "친환경이다"라고 추천하거나 점수를 매기지 않습니다.
- 근거가 부족하면 "친환경이 아니다"라고 단정하지 않고 "현재 확인 가능한 근거가 부족합니다"라고 표시합니다.
- 공개되지 않은 정보는 비워 두지 않고 "미공개"로 보여줍니다.
- 모든 정보에는 가능한 한 출처를 함께 표시합니다.

6. 이용 방법 (5단계, 회원가입 없이도 모든 기능 이용 가능)
1) 제품 검색: 제품명, 브랜드, 카테고리(전체, 세럼, 선크림, 쿠션, 립, 클렌징오일)로 검색
2) 환경 정보 확인: [상세 보기]에서 패키징, 재활용, 리필, 인증 정보와 '쉬운 요약' 확인
3) 친환경 주장 근거 확인(Claim Checker): 전체/확인 가능/기업 주장/근거 미확인 필터와 출처 링크로 확인
4) 두 제품 비교: [비교 담기]로 최대 2개를 담고 '비교' 탭에서 항목별 차이 확인 (관심 항목: 리필·인증·재활용 체크 시 ★ 표시, 값이 다른 행은 배경색 표시, 차이 요약 제공, 비교 비우기 지원)
5) 내 선택 저장: [내 선택에 저장]으로 저장하고 '내 선택' 탭에서 다시 보거나 삭제

7. 라벨 읽는 법
- 🟢 확인 가능: 공개된 자료로 주장의 근거를 확인할 수 있어요.
- 🟡 기업 주장: 브랜드가 밝힌 내용이지만 독립적인 검증 자료는 확인되지 않았어요.
- ⚪ 근거 미확인: 현재 확인 가능한 근거가 부족해요. 친환경이 아니라는 뜻은 아닙니다.
- 참고: 라벨은 공개 자료와의 연결 여부를 나타내며 제품의 친환경 여부를 판정하지 않습니다.

8. 로그인 및 회원가입 안내
- 로그인·가입하지 않아도 모든 기능을 쓸 수 있습니다.
- 가입 시 선택한 '중요하게 보는 항목'(리필 가능 여부, 환경 인증, 재활용 안내)이 로그인 시 비교 화면 관심 항목에 기본 적용됩니다.
- 회원가입 입력 조건: 이름 2자 이상, 이메일 형식(중복 불가), 비밀번호 8자 이상(영문과 숫자 모두 포함), 비밀번호 확인 일치, 필수 약관 동의.
- 로그인 및 로그아웃: 가입한 이메일과 비밀번호로 로그인할 수 있으며, 로그인 후 '{이름}님' 화면에서 로그아웃 또는 회원 정보 삭제가 가능합니다.
- 저장 안내: 시연용 화면으로 계정 정보·비교·관심 항목·내 선택은 브라우저(localStorage)에만 저장되며, 비밀번호 원문은 저장하지 않고 암호화된 해시 값으로만 확인합니다.

9. 게재된 가상 제품 6개 상세 정보
${productLines}`;
}
