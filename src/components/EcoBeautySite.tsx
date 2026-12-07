import { useEffect, useRef, useState, type FormEvent } from "react";
import {
  INTS,
  PREF,
  PRODUCTS,
  ST,
  type ClaimStatus,
  type PrefKey,
  type Product,
} from "../data/siteContent";
import { hashPassword, verifyPassword } from "../utils/passwordHash";

type TabKey = "home" | "search" | "detail" | "compare" | "saved" | "login" | "signup";
type FilterKey = "all" | ClaimStatus;

interface SavedUser {
  name: string;
  email: string;
  ints: PrefKey[];
  joined: number;
}

interface StoredAccount extends SavedUser {
  pwSalt: string;
  pwHash: string;
}

interface PersistedState {
  cmp: string[];
  prefs: PrefKey[];
  saved: string[];
  user?: SavedUser;
  accounts: StoredAccount[];
}

interface SignupForm {
  name: string;
  email: string;
  pw: string;
  pw2: string;
  ints: PrefKey[];
  terms: boolean;
}

interface SignupErrors {
  name?: string;
  email?: string;
  pw?: string;
  pw2?: string;
  terms?: string;
  form?: string;
}

interface LoginForm {
  email: string;
  pw: string;
}

interface LoginErrors {
  email?: string;
  pw?: string;
  form?: string;
}

interface ConfirmPrompt {
  message: string;
  onConfirm: () => void;
}

const STORAGE_KEY = "ecoBeauty.v1";
const PREF_KEYS: PrefKey[] = ["refill", "certification", "recycling"];

const byId = (id: string | null): Product | undefined =>
  id ? PRODUCTS.find((p) => p.id === id) : undefined;

function loadState(): PersistedState {
  const base: PersistedState = { cmp: [], prefs: [], saved: [], accounts: [] };
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    const validCmp = Array.isArray(parsed.cmp)
      ? parsed.cmp.filter((id): id is string => typeof id === "string" && Boolean(byId(id))).slice(0, 2)
      : [];
    const validSaved = Array.isArray(parsed.saved)
      ? parsed.saved.filter((id): id is string => typeof id === "string" && Boolean(byId(id)))
      : [];
    const validPrefs = Array.isArray(parsed.prefs)
      ? parsed.prefs.filter((k): k is PrefKey => PREF_KEYS.includes(k as PrefKey))
      : [];
    const validAccounts: StoredAccount[] = Array.isArray(parsed.accounts)
      ? parsed.accounts
          .filter(
            (a): a is StoredAccount =>
              Boolean(a) &&
              typeof a.name === "string" &&
              typeof a.email === "string" &&
              typeof a.pwSalt === "string" &&
              typeof a.pwHash === "string",
          )
          .map((a) => ({
            name: a.name,
            email: a.email,
            ints: Array.isArray(a.ints)
              ? a.ints.filter((k): k is PrefKey => PREF_KEYS.includes(k as PrefKey))
              : [],
            joined: typeof a.joined === "number" ? a.joined : Date.now(),
            pwSalt: a.pwSalt,
            pwHash: a.pwHash,
          }))
      : [];
    const result: PersistedState = {
      cmp: validCmp,
      prefs: validPrefs,
      saved: validSaved,
      accounts: validAccounts,
    };
    if (
      parsed.user &&
      typeof parsed.user.name === "string" &&
      typeof parsed.user.email === "string"
    ) {
      result.user = {
        name: parsed.user.name,
        email: parsed.user.email,
        ints: Array.isArray(parsed.user.ints)
          ? parsed.user.ints.filter((k): k is PrefKey => PREF_KEYS.includes(k as PrefKey))
          : [],
        joined: typeof parsed.user.joined === "number" ? parsed.user.joined : Date.now(),
      };
    }
    return result;
  } catch {
    return base;
  }
}

function saveState(state: PersistedState): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    // localStorage 실패해도 동작
  }
}

function formatText(v: string | boolean | null | undefined): string {
  if (v === null || v === undefined) return "미공개";
  if (v === true) return "가능";
  if (v === false) return "불가";
  return v;
}

function renderVal(v: string | boolean | null | undefined) {
  if (v === null || v === undefined) return <span className="na">미공개</span>;
  if (v === true) return "가능";
  if (v === false) return "불가";
  return v;
}

function counts(p: Product): Record<ClaimStatus, number> {
  const c: Record<ClaimStatus, number> = { verified: 0, claimed: 0, unverified: 0 };
  p.claims.forEach((x) => {
    c[x.status]++;
  });
  return c;
}

function Badges({ product }: { product: Product }) {
  const c = counts(product);
  const statuses: ClaimStatus[] = ["verified", "claimed", "unverified"];
  return (
    <div className="badges">
      {statuses
        .filter((k) => c[k] > 0)
        .map((k) => (
          <span key={k} className={`b ${k}`}>
            {ST[k].ico} {ST[k].label} {c[k]}
          </span>
        ))}
    </div>
  );
}

/* 규칙 기반 쉬운 요약 */
function easySummary(p: Product): string {
  const c = counts(p);
  const t = p.claims.length;
  const parts: string[] = [];
  parts.push(
    `친환경 관련 주장 ${t}건 중 근거를 확인할 수 있는 것은 ${c.verified}건, 기업 자체 주장은 ${c.claimed}건, 근거를 찾지 못한 것은 ${c.unverified}건입니다.`,
  );
  if (p.refill === true) parts.push("리필 구매가 가능합니다.");
  else if (p.refill === false) parts.push("리필 제품은 확인되지 않았습니다.");
  else parts.push("리필 여부는 공개되지 않았습니다.");
  if (p.certification === null) parts.push("공개된 환경 인증 정보는 없습니다.");
  if (c.unverified) {
    parts.push(
      "근거 미확인은 친환경이 아니라는 뜻이 아니라, 현재 확인 가능한 근거가 부족하다는 뜻입니다.",
    );
  }
  return parts.join(" ");
}

function compareRows(
  a: Product,
  b: Product,
): Array<[string, string | boolean | null, string | boolean | null, PrefKey | null]> {
  const cnt = (p: Product) => {
    const c = counts(p);
    return `확인 ${c.verified} / 기업 주장 ${c.claimed} / 미확인 ${c.unverified}`;
  };
  return [
    ["패키징", a.packaging, b.packaging, null],
    ["재활용 안내", a.recycling, b.recycling, "recycling"],
    ["리필", a.refill, b.refill, "refill"],
    ["환경 인증", a.certification, b.certification, "certification"],
    ["주장 근거 현황", cnt(a), cnt(b), null],
  ];
}

function diffSummary(a: Product, b: Product): string {
  const out: string[] = [];
  if (a.refill !== b.refill && (a.refill === true || b.refill === true)) {
    const w = a.refill === true ? a : b;
    out.push(`리필은 ${w.name}만 확인됩니다.`);
  }
  if (a.certification !== b.certification && (a.certification || b.certification)) {
    const w = a.certification ? a : b;
    out.push(`환경 인증은 ${w.name}에서만 공개되어 있습니다.`);
  }
  const ua = counts(a).unverified;
  const ub = counts(b).unverified;
  if (ua !== ub) {
    out.push(`근거 미확인 주장은 ${a.name} ${ua}건, ${b.name} ${ub}건입니다.`);
  }
  const nulls = [a, b]
    .filter((p) => p.recycling === null || p.refill === null || p.certification === null)
    .map((p) => p.name);
  if (nulls.length) {
    out.push(`${nulls.join(", ")}은(는) 일부 정보가 미공개라 비교에 한계가 있습니다.`);
  }
  return out.length
    ? out.join(" ")
    : "두 제품의 공개 정보에서 뚜렷한 차이가 확인되지 않았습니다.";
}

const EMPTY_SIGNUP: SignupForm = {
  name: "",
  email: "",
  pw: "",
  pw2: "",
  ints: [],
  terms: false,
};

const EMPTY_LOGIN: LoginForm = {
  email: "",
  pw: "",
};

export function EcoBeautySite() {
  const [state, setState] = useState<PersistedState>(() => loadState());
  const [tab, setTab] = useState<TabKey>("home");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("전체");
  const [detailId, setDetailId] = useState<string | null>(null);
  const [filter, setFilter] = useState<FilterKey>("all");
  const [su, setSu] = useState<SignupForm>(EMPTY_SIGNUP);
  const [err, setErr] = useState<SignupErrors>({});
  const [li, setLi] = useState<LoginForm>(EMPTY_LOGIN);
  const [liErr, setLiErr] = useState<LoginErrors>({});
  const [isAuthBusy, setIsAuthBusy] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [confirmPrompt, setConfirmPrompt] = useState<ConfirmPrompt | null>(null);

  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!confirmPrompt) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setConfirmPrompt(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [confirmPrompt]);

  function toast(text: string) {
    setToastMsg(text);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMsg(null);
    }, 2200);
  }

  function updatePersisted(next: PersistedState) {
    setState(next);
    saveState(next);
  }

  function goTab(next: TabKey) {
    setTab(next);
    window.scrollTo(0, 0);
  }

  function openDetail(id: string) {
    setDetailId(id);
    setFilter("all");
    setTab("detail");
    window.scrollTo(0, 0);
  }

  function toggleCompare(id: string) {
    if (state.cmp.includes(id)) {
      updatePersisted({ ...state, cmp: state.cmp.filter((x) => x !== id) });
      return;
    }
    if (state.cmp.length >= 2) {
      toast("비교는 최대 2개까지 담을 수 있어요. 하나를 빼고 다시 담아 주세요.");
      return;
    }
    const nextCmp = [...state.cmp, id];
    if (nextCmp.length === 2) {
      toast("2개를 담았어요. 비교 탭에서 확인해 보세요.");
    }
    updatePersisted({ ...state, cmp: nextCmp });
  }

  function toggleSave(id: string) {
    if (state.saved.includes(id)) {
      updatePersisted({ ...state, saved: state.saved.filter((x) => x !== id) });
      toast("내 선택에서 삭제했어요.");
    } else {
      updatePersisted({ ...state, saved: [...state.saved, id] });
      toast("내 선택에 저장했어요.");
    }
  }

  function togglePref(key: PrefKey, checked: boolean) {
    const nextPrefs = checked
      ? [...new Set([...state.prefs, key])]
      : state.prefs.filter((x) => x !== key);
    updatePersisted({ ...state, prefs: nextPrefs });
  }

  async function submitSignup(e?: FormEvent<HTMLFormElement>) {
    if (e) e.preventDefault();
    if (isAuthBusy) return;

    const trimmedName = su.name.trim();
    const trimmedEmail = su.email.trim();
    const normalizedEmail = trimmedEmail.toLowerCase();
    const nextErr: SignupErrors = {};
    if (trimmedName.length < 2) {
      nextErr.name = "이름을 2자 이상 입력해 주세요.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErr.email = "이메일 형식을 확인해 주세요. 예: name@example.com";
    } else if (state.accounts.some((a) => a.email.toLowerCase() === normalizedEmail)) {
      nextErr.email = "이미 가입된 이메일이에요. 로그인을 이용해 주세요.";
    }
    if (su.pw.length < 8 || !/[A-Za-z]/.test(su.pw) || !/\d/.test(su.pw)) {
      nextErr.pw = "8자 이상, 영문과 숫자를 모두 포함해야 해요.";
    }
    if (su.pw2 !== su.pw || !su.pw2) {
      nextErr.pw2 = "비밀번호가 일치하지 않아요.";
    }
    if (!su.terms) {
      nextErr.terms = "필수 약관에 동의해 주세요.";
    }
    setErr(nextErr);
    if (Object.keys(nextErr).length > 0) {
      toast("입력 내용을 확인해 주세요.");
      return;
    }

    setIsAuthBusy(true);
    try {
      const { salt, hash } = await hashPassword(su.pw);
      const nextUser: SavedUser = {
        name: trimmedName,
        email: trimmedEmail,
        ints: su.ints.slice(),
        joined: Date.now(),
      };
      const nextAccount: StoredAccount = {
        ...nextUser,
        pwSalt: salt,
        pwHash: hash,
      };
      updatePersisted({
        ...state,
        user: nextUser,
        accounts: [...state.accounts, nextAccount],
        prefs: [...new Set([...state.prefs, ...su.ints])],
      });
      setSu(EMPTY_SIGNUP);
      setErr({});
      setLiErr({});
      toast("가입이 완료됐어요.");
    } catch {
      setErr({ form: "보안 암호화 기능을 사용할 수 없는 환경입니다. HTTPS에서 다시 시도해 주세요." });
    } finally {
      setIsAuthBusy(false);
    }
  }

  async function submitLogin(e?: FormEvent<HTMLFormElement>) {
    if (e) e.preventDefault();
    if (isAuthBusy) return;

    const trimmedEmail = li.email.trim();
    const normalizedEmail = trimmedEmail.toLowerCase();
    const nextErr: LoginErrors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      nextErr.email = "이메일 형식을 확인해 주세요. 예: name@example.com";
    }
    if (!li.pw) {
      nextErr.pw = "비밀번호를 입력해 주세요.";
    }
    setLiErr(nextErr);
    if (Object.keys(nextErr).length > 0) {
      toast("입력 내용을 확인해 주세요.");
      return;
    }

    if (state.accounts.length === 0) {
      setLiErr({
        form: "아직 이 브라우저에 가입된 계정이 없어요. 먼저 회원가입을 진행해 주세요.",
      });
      return;
    }

    setIsAuthBusy(true);
    try {
      const account = state.accounts.find((a) => a.email.toLowerCase() === normalizedEmail);
      const matched = account ? await verifyPassword(li.pw, account.pwSalt, account.pwHash) : false;
      if (!account || !matched) {
        setLi((prev) => ({ ...prev, pw: "" }));
        setLiErr({ form: "이메일 또는 비밀번호가 올바르지 않아요." });
        toast("로그인 정보를 확인해 주세요.");
        return;
      }

      const nextUser: SavedUser = {
        name: account.name,
        email: account.email,
        ints: account.ints.slice(),
        joined: account.joined,
      };
      updatePersisted({
        ...state,
        user: nextUser,
        prefs: [...new Set([...state.prefs, ...account.ints])],
      });
      setLi(EMPTY_LOGIN);
      setLiErr({});
      setTab("signup");
      toast(`${account.name}님, 로그인됐어요.`);
    } catch {
      setLiErr({ form: "보안 검증 기능을 사용할 수 없는 환경입니다. HTTPS에서 다시 시도해 주세요." });
    } finally {
      setIsAuthBusy(false);
    }
  }

  function handleSignOut() {
    updatePersisted({
      cmp: state.cmp,
      prefs: state.prefs,
      saved: state.saved,
      accounts: state.accounts,
    });
    setTab("login");
    toast("로그아웃했어요.");
  }

  function handleDeleteAccount() {
    setConfirmPrompt({
      message: "저장된 회원 정보를 삭제할까요?",
      onConfirm: () => {
        const currentEmail = state.user?.email.toLowerCase();
        const next: PersistedState = {
          cmp: state.cmp,
          prefs: state.prefs,
          saved: state.saved,
          accounts: currentEmail
            ? state.accounts.filter((a) => a.email.toLowerCase() !== currentEmail)
            : state.accounts,
        };
        updatePersisted(next);
        toast("회원 정보를 삭제했어요.");
        setConfirmPrompt(null);
      },
    });
  }

  function handleReset() {
    setConfirmPrompt({
      message: "저장한 비교·관심 항목·내 선택·회원 정보를 모두 지울까요?",
      onConfirm: () => {
        updatePersisted({ cmp: [], prefs: [], saved: [], accounts: [] });
        setLi(EMPTY_LOGIN);
        setLiErr({});
        setSu(EMPTY_SIGNUP);
        setErr({});
        toast("초기화했어요.");
        setConfirmPrompt(null);
      },
    });
  }

  const tabs: Array<[TabKey, string]> = state.user
    ? [
        ["home", "서비스 소개"],
        ["search", "제품 검색"],
        ["detail", "제품 상세"],
        ["compare", `비교 (${state.cmp.length}/2)`],
        ["saved", `내 선택 (${state.saved.length})`],
        ["signup", `${state.user.name}님`],
      ]
    : [
        ["home", "서비스 소개"],
        ["search", "제품 검색"],
        ["detail", "제품 상세"],
        ["compare", `비교 (${state.cmp.length}/2)`],
        ["saved", `내 선택 (${state.saved.length})`],
        ["login", "로그인"],
        ["signup", "회원가입"],
      ];

  const renderHome = () => (
    <>
      <section className="hero">
        <h2>친환경이라는 말, 근거까지 확인하고 고르세요</h2>
        <p>
          ECO BEAUTY GUIDE는 화장품의 환경 정보를 한곳에 모아 보여주고, 브랜드의 친환경 문구가{" "}
          <b>확인된 사실인지 기업의 주장인지</b> 구분해 주며, 두 제품을 같은 기준으로 비교해 주는
          서비스입니다.
        </p>
        <div className="row">
          <button type="button" className="btn cta" onClick={() => goTab("search")}>
            제품 둘러보기
          </button>
          <button type="button" className="btn" onClick={() => goTab("signup")}>
            회원가입
          </button>
        </div>
      </section>

      <section className="sec">
        <h2>이 서비스는 이런 곳이에요</h2>
        <p className="lead">
          환경을 생각하며 화장품을 사고 싶지만, 정보를 찾고 믿고 비교하는 일은 전부 소비자의
          몫이었습니다. 우리는 그 과정을 대신 정리해 드립니다.
        </p>
        <div className="cols">
          <div className="card">
            <h3>정보를 한곳에 모아요</h3>
            <p>
              패키징 소재, 재활용 방법, 리필 여부, 환경 인증을 제품마다 같은 형식으로 보여줍니다.
              사이트를 여러 곳 돌아다닐 필요가 없습니다.
            </p>
          </div>
          <div className="card">
            <h3>주장과 근거를 나눠 보여줘요</h3>
            <p>
              브랜드 문구마다 근거 자료를 연결하고 ‘확인 가능 · 기업 주장 · 근거 미확인’ 라벨을
              붙입니다. 출처 링크로 직접 확인할 수 있습니다.
            </p>
          </div>
          <div className="card">
            <h3>두 제품을 나란히 비교해요</h3>
            <p>
              고른 두 제품을 같은 항목으로 비교하고, 값이 다른 항목과 공개되지 않은 항목을 한눈에
              보여줍니다.
            </p>
          </div>
        </div>
      </section>

      <section className="sec">
        <h2>이런 분을 위해 만들었어요</h2>
        <p className="lead">
          가치소비를 지향하며 화장품을 자주 사는 사회 초년~직장인 소비자를 가장 먼저 생각했습니다.
        </p>
        <div className="persona">
          <div className="card">
            <h3>김○○ · 26세 직장인 (가상 페르소나)</h3>
            <p className="meta">스킨케어·메이크업을 정기적으로 구매</p>
            <ul className="plain">
              <li>환경 문제에 관심이 많고 가치소비를 지향해요.</li>
              <li>구매 전에 성분, 패키징, 브랜드의 친환경 정책을 확인하려고 해요.</li>
              <li>출퇴근 시간에 휴대폰으로 제품을 찾아봐요. (가정)</li>
            </ul>
          </div>
          <div className="card">
            <h3>이런 불편을 겪고 있어요</h3>
            <ul className="plain">
              <li>친환경 정보를 찾으려면 사이트를 여러 곳 방문해야 해요.</li>
              <li>“친환경” 광고에 어떤 근거가 있는지 알기 어려워요.</li>
              <li>제품마다 공개하는 정보가 달라 비교가 안 돼요.</li>
            </ul>
            <p className="note2">
              “일일이 검색하지 않아도 믿을 만한 정보를 한눈에 비교하고 싶다.”
            </p>
          </div>
        </div>
        <p className="note2">
          김○○은 서비스 기획을 위한 가상 인물이며, 실제 고객 인터뷰로 검증할 예정입니다.
        </p>
      </section>

      <section className="sec">
        <h2>서비스의 목적</h2>
        <div className="card">
          <p>
            <b>소비자가 직접 판단할 수 있게 돕는 것</b>이 목적입니다. 특정 제품을 “친환경이다”라고
            추천하거나 점수를 매기지 않습니다. 대신 정보를 모으고, 근거를 확인하고, 같은 기준으로
            비교하는 수고를 줄여 드립니다.
          </p>
          <ul className="plain">
            <li>
              근거가 부족하면 “친환경이 아니다”라고 단정하지 않고{" "}
              <b>“현재 확인 가능한 근거가 부족합니다”</b>라고 표시합니다.
            </li>
            <li>
              공개되지 않은 정보는 비워 두지 않고 <b>“미공개”</b>로 보여줍니다.
            </li>
            <li>모든 정보에는 가능한 한 출처를 함께 표시합니다.</li>
          </ul>
        </div>
      </section>

      <section className="sec">
        <h2>이렇게 이용하세요</h2>
        <p className="lead">5단계면 충분합니다. 회원가입 없이도 모든 기능을 쓸 수 있어요.</p>
        <ol className="steps">
          <li>
            <div>
              <b>제품 검색</b>
              <span>
                ‘제품 검색’에서 제품명이나 선크림·세럼·쿠션 같은 카테고리로 찾아보세요.
              </span>
            </div>
          </li>
          <li>
            <div>
              <b>환경 정보 확인</b>
              <span>
                [상세 보기]에서 패키징, 재활용, 리필, 인증 정보와 쉬운 요약을 확인하세요.
              </span>
            </div>
          </li>
          <li>
            <div>
              <b>친환경 주장 근거 확인</b>
              <span>
                브랜드 문구 옆의 라벨과 근거 자료 링크로 주장이 얼마나 뒷받침되는지 살펴보세요.
              </span>
            </div>
          </li>
          <li>
            <div>
              <b>두 제품 비교</b>
              <span>
                [비교 담기]로 제품 2개를 담고 ‘비교’ 탭에서 항목별 차이를 확인하세요. 중요하게
                보는 항목(리필·인증·재활용)을 체크하면 표시됩니다.
              </span>
            </div>
          </li>
          <li>
            <div>
              <b>내 선택 저장</b>
              <span>마음에 드는 제품을 [내 선택에 저장]하면 나중에 다시 볼 수 있어요.</span>
            </div>
          </li>
        </ol>
      </section>

      <section className="sec">
        <h2>라벨은 이렇게 읽어요</h2>
        <div className="cols">
          <div className="card">
            <span className="b verified">🟢 확인 가능</span>
            <p className="label-desc">공개된 자료로 주장의 근거를 확인할 수 있어요.</p>
          </div>
          <div className="card">
            <span className="b claimed">🟡 기업 주장</span>
            <p className="label-desc">
              브랜드가 밝힌 내용이지만 독립적인 검증 자료는 확인되지 않았어요.
            </p>
          </div>
          <div className="card">
            <span className="b unverified">⚪ 근거 미확인</span>
            <p className="label-desc">
              현재 확인 가능한 근거가 부족해요. 친환경이 아니라는 뜻은 아닙니다.
            </p>
          </div>
        </div>
      </section>

      <section className="sec">
        <div className="card">
          <h3>지금 바로 시작해 보세요</h3>
          <p>이 화면의 제품 정보는 시연용 가상 데이터입니다.</p>
          <div className="row">
            <button type="button" className="btn primary" onClick={() => goTab("search")}>
              제품 둘러보기
            </button>
            <button type="button" className="btn" onClick={() => goTab("signup")}>
              회원가입
            </button>
          </div>
        </div>
      </section>
    </>
  );

  const renderSearch = () => {
    const cats = ["전체", ...new Set(PRODUCTS.map((p) => p.category))];
    const trimmed = query.trim();
    const list = PRODUCTS.filter(
      (p) => (cat === "전체" || p.category === cat) && (p.name + p.brand + p.category).includes(trimmed),
    );
    return (
      <>
        <input
          type="search"
          id="q"
          placeholder="제품명, 브랜드, 카테고리로 검색"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="제품 검색"
        />
        <div className="chips">
          {cats.map((c) => (
            <button
              type="button"
              key={c}
              className="chip"
              aria-pressed={cat === c}
              onClick={() => setCat(c)}
            >
              {c}
            </button>
          ))}
        </div>
        {list.length ? (
          <div className="grid">
            {list.map((p) => {
              const inCmp = state.cmp.includes(p.id);
              return (
                <article key={p.id} className="card">
                  <h3>{p.name}</h3>
                  <div className="meta">
                    {p.brand} · {p.category}
                  </div>
                  <Badges product={p} />
                  <div className="row">
                    <button
                      type="button"
                      className="btn primary"
                      onClick={() => openDetail(p.id)}
                    >
                      상세 보기
                    </button>
                    <button
                      type="button"
                      className={`btn ${inCmp ? "on" : ""}`}
                      onClick={() => toggleCompare(p.id)}
                    >
                      {inCmp ? "담김 ✓" : "비교 담기"}
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        ) : (
          <div className="empty">
            검색 결과가 없어요. 다른 제품명이나 카테고리를 선택해 보세요.
          </div>
        )}
      </>
    );
  };

  const renderDetail = () => {
    const p = byId(detailId);
    if (!p) {
      return (
        <div className="empty">
          제품을 선택하면 환경 정보와 근거를 볼 수 있어요.
          <br />
          <br />
          <button type="button" className="btn primary" onClick={() => goTab("search")}>
            제품 검색하기
          </button>
        </div>
      );
    }
    const rows: Array<[string, string | boolean | null]> = [
      ["패키징", p.packaging],
      ["재활용 안내", p.recycling],
      ["리필", p.refill],
      ["환경 인증", p.certification],
    ];
    const filterOptions: Array<[FilterKey, string]> = [
      ["all", "전체"],
      ["verified", "🟢 확인 가능"],
      ["claimed", "🟡 기업 주장"],
      ["unverified", "⚪ 근거 미확인"],
    ];
    const shown = p.claims.filter((c) => filter === "all" || c.status === filter);
    const inCmp = state.cmp.includes(p.id);
    const inSaved = state.saved.includes(p.id);

    return (
      <>
        <h2>{p.name}</h2>
        <div className="meta">
          {p.brand} · {p.category}
        </div>
        <div className="summary">
          <strong>쉬운 요약</strong>
          <br />
          {easySummary(p)}
        </div>
        <div className="scroll">
          <table>
            <tbody>
              {rows.map(([k, v]) => (
                <tr key={k}>
                  <th>{k}</th>
                  <td>{renderVal(v)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <h2 className="claim-heading">친환경 주장 확인 (Claim Checker)</h2>
        <div className="chips">
          {filterOptions.map(([k, l]) => (
            <button
              type="button"
              key={k}
              className="chip"
              aria-pressed={filter === k}
              onClick={() => setFilter(k)}
            >
              {l}
            </button>
          ))}
        </div>
        {shown.length ? (
          shown.map((c, idx) => (
            <div key={`${p.id}-${idx}`} className="claim">
              <span className={`b ${c.status}`}>
                {ST[c.status].ico} {ST[c.status].label}
              </span>
              <p>
                <strong>“{c.text}”</strong>
              </p>
              <p>{c.evidence ? c.evidence : "현재 확인 가능한 근거가 부족합니다."}</p>
              {c.sourceUrl ? (
                <a href={c.sourceUrl} target="_blank" rel="noopener noreferrer">
                  근거 자료 보기
                </a>
              ) : (
                <span className="limit">연결된 출처 없음</span>
              )}
            </div>
          ))
        ) : (
          <div className="empty">이 상태의 주장이 없어요.</div>
        )}
        <p className="limit">
          라벨은 공개 자료와의 연결 여부를 나타내며 제품의 친환경 여부를 판정하지 않습니다.
        </p>
        <div className="row">
          <button
            type="button"
            className={`btn ${inCmp ? "on" : ""}`}
            onClick={() => toggleCompare(p.id)}
          >
            {inCmp ? "담김 ✓" : "비교 담기"}
          </button>
          <button
            type="button"
            className={`btn ${inSaved ? "on" : ""}`}
            onClick={() => toggleSave(p.id)}
          >
            {inSaved ? "내 선택에 저장됨" : "내 선택에 저장"}
          </button>
        </div>
      </>
    );
  };

  const renderCompare = () => {
    if (state.cmp.length < 2) {
      return (
        <div className="empty">
          비교할 제품을 2개 담아 주세요. (현재 {state.cmp.length}개)
          <br />
          <br />
          <button type="button" className="btn primary" onClick={() => goTab("search")}>
            제품 고르러 가기
          </button>
        </div>
      );
    }
    const a = byId(state.cmp[0]);
    const b = byId(state.cmp[1]);
    if (!a || !b) return null;
    const rows = compareRows(a, b);
    return (
      <>
        <h2>
          {a.name} vs {b.name}
        </h2>
        <div className="checks" role="group" aria-label="관심 항목">
          관심 항목:
          {PREF_KEYS.map((k) => (
            <label key={k}>
              <input
                type="checkbox"
                checked={state.prefs.includes(k)}
                onChange={(e) => togglePref(k, e.target.checked)}
              />{" "}
              {PREF[k]}
            </label>
          ))}
        </div>
        <div className="scroll">
          <table>
            <tbody>
              <tr>
                <th></th>
                <th>{a.name}</th>
                <th>{b.name}</th>
              </tr>
              {rows.map(([k, x, y, pk]) => {
                const isDiff = formatText(x) !== formatText(y);
                const isPref = Boolean(pk && state.prefs.includes(pk));
                const cls = `${isDiff ? "diff" : ""} ${isPref ? "pref" : ""}`.trim();
                return (
                  <tr key={k} className={cls || undefined}>
                    <th>{k}</th>
                    <td>{renderVal(x)}</td>
                    <td>{renderVal(y)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        <p className="limit">
          배경색이 있는 행은 두 제품의 값이 다른 항목입니다. ★은 내가 고른 관심 항목입니다.
        </p>
        <div className="summary">
          <strong>차이 요약</strong>
          <br />
          {diffSummary(a, b)}
        </div>
        <div className="row">
          <button type="button" className="btn primary" onClick={() => toggleSave(a.id)}>
            {a.name} 저장
          </button>
          <button type="button" className="btn primary" onClick={() => toggleSave(b.id)}>
            {b.name} 저장
          </button>
          <button
            type="button"
            className="btn ghost"
            onClick={() => updatePersisted({ ...state, cmp: [] })}
          >
            비교 비우기
          </button>
        </div>
      </>
    );
  };

  const renderSaved = () => {
    const items = state.saved.map((id) => byId(id)).filter((p): p is Product => Boolean(p));
    if (!items.length) {
      return (
        <div className="empty">
          아직 저장한 제품이 없어요. 상세나 비교 화면에서 저장해 보세요.
        </div>
      );
    }
    return (
      <>
        <h2>내 선택</h2>
        <div className="grid">
          {items.map((p) => (
            <article key={p.id} className="card">
              <h3>{p.name}</h3>
              <div className="meta">
                {p.brand} · {p.category}
              </div>
              <Badges product={p} />
              <div className="row">
                <button type="button" className="btn" onClick={() => openDetail(p.id)}>
                  상세 보기
                </button>
                <button type="button" className="btn ghost" onClick={() => toggleSave(p.id)}>
                  삭제
                </button>
              </div>
            </article>
          ))}
        </div>
      </>
    );
  };

  const renderAccount = (u: SavedUser) => (
    <div className="signbox">
      <h2>{u.name}님, 환영합니다</h2>
      <div className="card">
        <p className="meta">가입 이메일</p>
        <p>{u.email}</p>
        <p className="meta meta-gap">중요하게 보는 항목</p>
        <p>{u.ints.length ? u.ints.map((k) => INTS[k]).join(", ") : "선택 안 함"}</p>
        <div className="row">
          <button type="button" className="btn primary" onClick={() => goTab("search")}>
            제품 둘러보기
          </button>
          <button type="button" className="btn" onClick={handleSignOut}>
            로그아웃
          </button>
          <button type="button" className="btn ghost" onClick={handleDeleteAccount}>
            회원 정보 삭제
          </button>
        </div>
      </div>
      <p className="note2">
        시연용 화면입니다. 서버가 없어 정보는 이 브라우저에만 저장되고, 비밀번호 원문은 저장하지
        않습니다.
      </p>
    </div>
  );

  const renderLogin = () => {
    if (state.user) {
      return renderAccount(state.user);
    }

    return (
      <form className="signbox" onSubmit={(e) => void submitLogin(e)} noValidate>
        <h2>로그인</h2>
        <p className="lead">
          가입한 이메일과 비밀번호로 로그인하세요. 로그인하지 않아도 모든 기능을 쓸 수 있습니다.
        </p>
        <div className="fld">
          <label className="l" htmlFor="li-email">
            이메일
          </label>
          <input
            type="email"
            id="li-email"
            value={li.email}
            autoComplete="email"
            onChange={(e) => setLi((prev) => ({ ...prev, email: e.target.value }))}
          />
          {liErr.email && (
            <div className="err" role="alert">
              {liErr.email}
            </div>
          )}
        </div>
        <div className="fld">
          <label className="l" htmlFor="li-pw">
            비밀번호
          </label>
          <input
            type="password"
            id="li-pw"
            value={li.pw}
            autoComplete="current-password"
            onChange={(e) => setLi((prev) => ({ ...prev, pw: e.target.value }))}
          />
          {liErr.pw && (
            <div className="err" role="alert">
              {liErr.pw}
            </div>
          )}
        </div>
        {liErr.form && (
          <div className="err fld" role="alert">
            {liErr.form}
          </div>
        )}
        <div className="row">
          <button type="submit" className="btn primary" disabled={isAuthBusy}>
            {isAuthBusy ? "확인 중…" : "로그인"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setLiErr({});
              goTab("signup");
            }}
          >
            회원가입
          </button>
          <button type="button" className="btn ghost" onClick={() => goTab("home")}>
            서비스 소개로
          </button>
        </div>
        <p className="note2">
          시연용 화면입니다. 서버가 없어 계정 정보는 이 브라우저에만 저장되며, 비밀번호 원문은
          저장하지 않고 암호화된 해시 값으로만 확인합니다.
        </p>
      </form>
    );
  };

  const renderSignup = () => {
    if (state.user) {
      return renderAccount(state.user);
    }

    return (
      <form className="signbox" onSubmit={(e) => void submitSignup(e)} noValidate>
        <h2>회원가입</h2>
        <p className="lead">
          가입하면 중요하게 보는 항목이 비교 화면에 기본으로 적용돼요. 가입하지 않아도 모든 기능을
          쓸 수 있습니다.
        </p>
        <div className="fld">
          <label className="l" htmlFor="su-name">
            이름
          </label>
          <input
            type="text"
            id="su-name"
            value={su.name}
            autoComplete="name"
            onChange={(e) => setSu((prev) => ({ ...prev, name: e.target.value }))}
          />
          {err.name && (
            <div className="err" role="alert">
              {err.name}
            </div>
          )}
        </div>
        <div className="fld">
          <label className="l" htmlFor="su-email">
            이메일
          </label>
          <input
            type="email"
            id="su-email"
            value={su.email}
            autoComplete="email"
            onChange={(e) => setSu((prev) => ({ ...prev, email: e.target.value }))}
          />
          {err.email && (
            <div className="err" role="alert">
              {err.email}
            </div>
          )}
        </div>
        <div className="fld">
          <label className="l" htmlFor="su-pw">
            비밀번호
          </label>
          <input
            type="password"
            id="su-pw"
            value={su.pw}
            autoComplete="new-password"
            onChange={(e) => setSu((prev) => ({ ...prev, pw: e.target.value }))}
          />
          <small>8자 이상, 영문과 숫자를 함께 사용해 주세요.</small>
          {err.pw && (
            <div className="err" role="alert">
              {err.pw}
            </div>
          )}
        </div>
        <div className="fld">
          <label className="l" htmlFor="su-pw2">
            비밀번호 확인
          </label>
          <input
            type="password"
            id="su-pw2"
            value={su.pw2}
            autoComplete="new-password"
            onChange={(e) => setSu((prev) => ({ ...prev, pw2: e.target.value }))}
          />
          {err.pw2 && (
            <div className="err" role="alert">
              {err.pw2}
            </div>
          )}
        </div>
        <div className="fld">
          <span className="l">중요하게 보는 항목 (선택)</span>
          <div className="checks">
            {PREF_KEYS.map((k) => (
              <label key={k}>
                <input
                  type="checkbox"
                  checked={su.ints.includes(k)}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setSu((prev) => ({
                      ...prev,
                      ints: checked
                        ? [...new Set([...prev.ints, k])]
                        : prev.ints.filter((x) => x !== k),
                    }));
                  }}
                />{" "}
                {INTS[k]}
              </label>
            ))}
          </div>
        </div>
        <div className="fld">
          <label>
            <input
              type="checkbox"
              checked={su.terms}
              onChange={(e) => setSu((prev) => ({ ...prev, terms: e.target.checked }))}
            />{" "}
            서비스 이용약관과 개인정보 수집·이용에 동의합니다. (필수)
          </label>
          {err.terms && (
            <div className="err" role="alert">
              {err.terms}
            </div>
          )}
        </div>
        {err.form && (
          <div className="err fld" role="alert">
            {err.form}
          </div>
        )}
        <div className="row">
          <button type="submit" className="btn primary" disabled={isAuthBusy}>
            {isAuthBusy ? "처리 중…" : "가입하기"}
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => {
              setErr({});
              goTab("login");
            }}
          >
            로그인
          </button>
          <button type="button" className="btn ghost" onClick={() => goTab("home")}>
            서비스 소개로
          </button>
        </div>
        <p className="note2">
          시연용 화면입니다. 서버가 없어 입력한 정보는 이 브라우저에만 저장되며, 비밀번호 원문은
          저장하지 않고 암호화된 해시 값으로만 보관합니다.
        </p>
      </form>
    );
  };

  return (
    <>
      <div className="wrap">
        <header>
          <div className="top">
            <div>
              <h1>
                <button type="button" className="logo" onClick={() => goTab("home")}>
                  ECO BEAUTY GUIDE
                </button>
              </h1>
              <p>친환경 주장, 근거와 함께 확인하고 두 제품을 비교하세요.</p>
            </div>
            <button type="button" className="btn ghost" id="reset" onClick={handleReset}>
              저장 데이터 초기화
            </button>
          </div>
        </header>
        <nav id="nav">
          {tabs.map(([k, label]) => (
            <button
              type="button"
              key={k}
              aria-current={tab === k ? "true" : "false"}
              onClick={() => goTab(k)}
            >
              {label}
            </button>
          ))}
        </nav>
        <main id="view">
          {tab === "home" && renderHome()}
          {tab === "search" && renderSearch()}
          {tab === "detail" && renderDetail()}
          {tab === "compare" && renderCompare()}
          {tab === "saved" && renderSaved()}
          {tab === "login" && renderLogin()}
          {tab === "signup" && renderSignup()}
        </main>
        <footer>데모용 가상 데이터입니다. 실제 제품의 환경 정보가 아닙니다.</footer>
      </div>

      {toastMsg && (
        <div className="msg" id="msg" role="status">
          {toastMsg}
        </div>
      )}

      {confirmPrompt && (
        <div
          className="confirm-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="확인"
          onClick={() => setConfirmPrompt(null)}
        >
          <div className="confirm-dialog" onClick={(e) => e.stopPropagation()}>
            <p>{confirmPrompt.message}</p>
            <div className="confirm-actions">
              <button
                type="button"
                className="btn ghost"
                onClick={() => setConfirmPrompt(null)}
              >
                취소
              </button>
              <button
                type="button"
                className="btn primary"
                onClick={confirmPrompt.onConfirm}
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
