export interface HomeOut {
  todo: TodoOut;
}

export interface TodoOut {
  needs_review: number;
  recognizing: number;
  failed: number;
  next_problem?: NextProblemOut | null;
}

export interface NextProblemOut {
  exam_id: string;
  problem_id: string;
}

export interface ExamOut {
  id: string;
  title: string;
  student: string;
  memo: string;
  // 출처: 내보낼 때 "[대안중 2025기말]"처럼 찍는 인쇄용 이름(관리용 제목과 별개). 옛 서버는 안 줄 수 있다
  source_label?: string;
  version: number;
  created_at: string;
  updated_at: string;
  page_count: number;
  picked_count: number;
  needs_review: number;
  confirmed: number;
  next_action: string;
  poll_after_ms?: number | null;
}

export interface ExamListOut {
  items: ExamOut[];
  next_cursor?: string | null;
}

export interface WorksheetListItem {
  id: string;
  title: string;
  student: string;
  problem_count: number;
  last_export?: Record<string, unknown> | null;
  updated_at: string;
}

export interface WorksheetListOut {
  items: WorksheetListItem[];
  next_cursor?: string | null;
}

export interface StudentsOut {
  items: string[];
}

export interface TrashItemOut {
  type: 'exam' | 'page' | 'problem' | 'worksheet';
  id: string;
  label: string;
  deleted_at: string;
  purge_at: string;
}

export interface TrashListOut {
  items: TrashItemOut[];
}

export interface RestoreOut {
  type: string;
  id: string;
  restored: Record<string, number>;
}

export interface ExamCreateIn {
  title?: string;
  student?: string;
  memo?: string;
}

export interface WorksheetCreateIn {
  title?: string;
  student?: string | null;
  from_exam_id?: string | null;
  problem_ids?: string[] | null;
}

export interface ExamPatchIn {
  title?: string | null;
  student?: string | null;
  memo?: string | null;
  source_label?: string | null;
}

export interface ProcessingOut {
  state: string;
  step?: string | null;
  message?: string | null;
}

export interface PageOut {
  id: string;
  exam_id: string;
  order: number;
  thumb_url: string;
  processing: ProcessingOut;
  picked_count: number;
  version: number;
}

export interface PageListOut {
  items: PageOut[];
  poll_after_ms?: number | null;
}

export interface PageDetailOut {
  id: string;
  exam_id: string;
  order: number;
  thumb_url: string;
  processing: ProcessingOut;
  picked_count: number;
  version: number;
  image?: {
    original_url?: string | null;
    corrected_url?: string | null;
    width?: number | null;
    height?: number | null;
  };
  correction?: CorrectionOut | null;
  segments?: SegmentOut[];
  poll_after_ms?: number | null;
}

// 사진 보정 설정과 실제로 쓴 결과. null이면 자동(예전 사진)
export interface CorrectionOut {
  mode: 'auto' | 'none' | 'manual';
  rotation: number;
  angle?: number; // 90° 회전 위에 더한 미세 회전(시계 방향 °). 없으면 0
  corners?: number[][] | null;
  applied?: { corners: number[][]; found: boolean; skew: number } | null;
}

// corners는 manual에서만, 원본을 rotation만큼 돌린 사진 기준 0~1 비율(왼위·오른위·오른아래·왼아래)
export interface RecorrectIn {
  mode: 'auto' | 'none' | 'manual';
  rotation: 0 | 90 | 180 | 270;
  angle?: number; // -45~45. 보정이 끝난 결과에 더하는 미세 회전
  corners?: number[][];
}

export interface SegmentOut {
  id: string;
  bbox: number[];
  number?: string | null;
  kind?: 'essay' | 'normal' | null;
  marked: boolean;
}

export interface PageOrderIn {
  page_ids: string[];
}

export interface ProblemListItemOut {
  segment_id: string;
  page_id: string;
  number?: string | null;
  kind?: 'essay' | 'normal' | null;
  bbox: number[];
  crop_url?: string | null;
  state: 'not_read' | 'recognizing' | 'needs_review' | 'confirmed' | 'failed';
  problem_id?: string | null;
  preview: string;
  preview_tex?: string;
  badges: string[];
  fail_reason?: string | null; // state가 failed일 때만: 왜 읽지 못했는지
}

export interface ProblemListOut {
  items: ProblemListItemOut[];
  poll_after_ms?: number | null;
}

export interface SegmentsMarkIn {
  marked: boolean;
  segment_ids?: string[] | null;
  page_id?: string | null;
}

export interface MarkOut {
  changed: number;
  skipped: number;
  picked_count: number;
}

export interface ReadIn {
  segment_ids?: string[] | null;
}

export interface ReadOut {
  requested: number;
  skipped: { segment_id: string; reason: string }[];
  problems: { id: string; segment_id: string; status: string }[];
  poll_after_ms?: number | null;
}

export interface SegmentPatchIn {
  marked: boolean;
}

export interface SegmentPatchOut {
  segment: SegmentOut;
  picked_count: number;
  exam_picked_count: number;
}

export interface SegmentItemIn {
  id?: string | null;
  bbox: number[];
  number?: string | null;
  kind?: 'essay' | 'normal' | null; // 안 보내면 서버가 그대로 둔다. null이면 '자동'
}

export interface SegmentsPutIn {
  segments: SegmentItemIn[];
}

export interface SegmentsPutOut {
  segments: SegmentOut[];
  picked_count: number;
}

export interface ProblemSourceOut {
  page_id: string;
  segment_id: string;
  bbox: number[];
  number?: string | null;
  kind?: 'essay' | 'normal' | null;
  crop_url?: string | null;
}

export interface TextInlineOut {
  t: 'text';
  v: string;
  bold?: boolean | null;
  underline?: boolean | null;
  conf?: number | null;
}

export interface MathInlineOut {
  t: 'math';
  latex: string;
  breaks?: number[] | null;
  conf?: number | null;
  // 웹에서 못 고치는 수식: 내보낸 한글 파일에서 직접 고치겠다는 표시. 내보내기에는 원본 LaTeX가 글자로 들어간다.
  hwp_fix?: boolean | null;
}

// 시험지의 (가)·(나) 빈칸 네모 조각
export interface BlankInlineOut {
  t: 'blank';
  v: string;
  conf?: number | null;
}

export interface ImageInlineOut {
  t: 'image';
  ref?: string | null;
  conf?: number | null;
  url?: string | null; // 선택지 그림 조각의 화면 표시용 주소(서버가 붙인다)
  fig?: string | null; // 상자 조각: 나눈 그림 id와 상자 번호, 화면용 상자 비율(rect, 서버가 붙인다)
  box?: number | null;
  rect?: number[] | null;
  width_mm?: number | null;
}

export type InlineOut = TextInlineOut | MathInlineOut | ImageInlineOut | BlankInlineOut;

export interface ParagraphBlockOut {
  type: 'paragraph';
  inlines: InlineOut[];
}

// 소문항(1-1. (2) …) 머리 블록. 문단과 모양이 같고, 한글로 내보낼 때 위에 간격이 붙는다.
export interface SubBlockOut {
  type: 'sub';
  inlines: InlineOut[];
}

export interface BoxBlockOut {
  type: 'box';
  // "<보기>" 같은 제목. 빈 문자열이면 제목 없는 상자(조건 상자)로 내보낸다.
  title: string;
  paragraphs: { inlines: InlineOut[] }[];
}

export interface TableBlockOut {
  type: 'table';
  rows: InlineOut[][][];
  // 칸 합치기 [[행, 열, 세로 칸 수, 가로 칸 수], ...] (0부터). 없으면 합친 칸이 없다.
  merges?: number[][];
  // 표 제목(표 위에 따로 인쇄된 글). 한글의 표 캡션이 된다. 없으면 제목이 없다.
  caption?: InlineOut[];
  // 회색 음영 {rows, cols}(0부터). 없으면 음영이 없다.
  shade?: { rows?: number[]; cols?: number[] };
}

export interface UnknownBlockOut {
  type: string;
  [key: string]: unknown;
}

export type StemBlockOut =
  ParagraphBlockOut | SubBlockOut | BoxBlockOut | TableBlockOut | UnknownBlockOut;

export function isParagraphBlock(b: StemBlockOut): b is ParagraphBlockOut {
  return b.type === 'paragraph';
}

export function isSubBlock(b: StemBlockOut): b is SubBlockOut {
  return b.type === 'sub';
}

// 글 조각(inlines)을 가진 블록: 문단·소문항
export function isTextBlock(b: StemBlockOut): b is ParagraphBlockOut | SubBlockOut {
  return b.type === 'paragraph' || b.type === 'sub';
}

export function isBoxBlock(b: StemBlockOut): b is BoxBlockOut {
  return b.type === 'box';
}

export function isTableBlock(b: StemBlockOut): b is TableBlockOut {
  return b.type === 'table';
}

export interface ChoicesOut {
  items: InlineOut[][];
  layout?: string;
}

export interface FigureOut {
  id: string;
  kind?: string;
  raw_ref?: string | null;
  clean_ref?: string | null;
  use?: 'raw' | 'clean';
  placement?: 'after_stem' | 'after_choices';
  width_mm?: number | null;
  bbox?: number[] | null;
  levels?: Record<string, string | null> | null;
  clean_level?: number | null;
  clean_hues?: number[] | null; // pick일 때 지운 색의 색상 값
  pick_ref?: string | null; // pick일 때 고른 색을 지운 정리본
  palette?: { hue: number; rgb: string; share: number }[] | null; // 그림의 주요 색 견본
  clean_color?: 'keep' | 'erase' | 'pick' | null; // 색 처리: keep = 색 유지, erase = 색 낙서 지움(없으면 erase, 옛 그림)
  erased?: boolean; // 낙서 지우개로 고치거나 AI로 다시 그린 그림이면 true(clean_ref가 그 결과)
  redrawn?: boolean; // AI로 다시 그려 적용한 그림이면 true(erased도 true). 되돌리기는 POST …/redraw/undo
  redraw?: RedrawOut | null; // AI 그림 복원 상태(없으면 요청한 적 없음)
  state?: 'processing' | 'ready' | 'failed';
  choice_split?: { boxes: number[][]; width_mm?: number | null } | null; // 선택지 그림으로 나눈 그림의 상자(내보내기에서 빠진다)
}

export interface ContentOut {
  stem: StemBlockOut[];
  choices?: ChoicesOut;
  figures?: FigureOut[];
}

export interface HintOut {
  path: string;
  kind: 'low_confidence' | 'math_warning' | 'hwp_fix' | 'figure_choices';
  message?: string | null;
}

export interface BlockerOut {
  path: string;
  code: string;
  message: string;
}

export interface ChecksOut {
  can_confirm: boolean;
  blockers: BlockerOut[];
}

export interface RemovedFigureOut extends FigureOut {
  removed_at?: string | null;
}

export interface ProblemOut {
  id: string;
  exam_id: string;
  status: 'recognizing' | 'needs_review' | 'confirmed' | 'failed';
  version: number;
  source: ProblemSourceOut;
  content: ContentOut;
  points?: number | null;
  ocr: { has_recognized: boolean };
  hints: HintOut[];
  removed_figures?: RemovedFigureOut[]; // 지웠지만 되살릴 수 있는 그림
  checks: ChecksOut;
  fail_reason?: string | null; // 읽기에 실패했을 때만: 왜 실패했는지
  poll_after_ms?: number | null;
}

export interface NeighborsOut {
  index: number;
  total: number;
  prev_id?: string | null;
  next_id?: string | null;
}

export interface ContentPutBody {
  stem: StemBlockOut[];
  choices?: ChoicesOut | null;
  figures?: FigureOut[];
}

export interface ContentPutIn {
  content: ContentPutBody;
  points?: number | null;
}

export interface MathCheckIn {
  items: { latex: string }[];
}

export interface MathResultOut {
  status: 'ok' | 'warn' | 'unsupported';
  message?: string | null;
  est_width?: number | null;
}

export interface MathCheckOut {
  results: MathResultOut[];
}

export type StemBlockIn = StemBlockOut;

export interface ChoicesIn {
  items: InlineOut[][];
  layout?: string;
}

export interface FigureEditIn {
  id?: string | null;
  raw_ref?: string | null;
  clean_ref?: string | null;
  use?: 'raw' | 'clean' | null;
  placement?: 'after_stem' | 'after_choices' | null;
  width_mm?: number | null;
}

export interface MeOut {
  id: string;
  display_name: string;
  email?: string;
  // 선생님(기본) 또는 개발자. 옛 서버는 안 줄 수 있다(없으면 선생님으로 본다)
  role?: 'teacher' | 'developer';
}

export interface InviteOut {
  email: string;
}

export interface AuthUserOut {
  id: string;
  display_name: string;
  email: string;
}

// ---------- 그림 AI 복원 ----------
export interface RedrawUsageOut {
  model?: string | null;
  status: string;
  input_tokens: number;
  output_tokens: number;
  thinking_tokens: number;
  image_output_tokens: number;
  total_tokens: number;
  latency_ms: number;
}

export interface RedrawErrorOut {
  code: string;
  message: string; // 선생님께 보일 쉬운 문장
  detail?: string | null; // 차단 종류 이름(SAFETY 등)
}

export interface RedrawOut {
  id: string;
  // running = 만드는 중(문제를 다시 불러 확인), preview = 미리보기, failed = 실패(error), applied = 적용됨
  state: 'running' | 'preview' | 'failed' | 'applied';
  memo: string;
  requested_at?: string | null;
  source_ref?: string | null; // AI에 보낸 그림(요청 때 화면에 보이던 편집본)
  preview_ref?: string | null; // preview일 때만
  ratio_drift?: number | null; // 보낸 그림과 가로세로 비율 차이(%). 크면 모양이 달라졌을 수 있다
  image_count?: number | null;
  usage?: RedrawUsageOut | null;
  error?: RedrawErrorOut | null;
}

export interface FigureRedrawIn {
  memo?: string | null;
}

export interface RedrawCallOut {
  id: number;
  created_at: string;
  model: string;
  status: string;
  input_tokens: number;
  output_tokens: number;
  thinking_tokens: number;
  image_output_tokens: number;
  total_tokens: number;
  latency_ms: number;
  cost_usd: number | null;
}

export interface FigureRedrawUsageOut {
  figure_id: string;
  total: TokenTotalOut;
  calls: RedrawCallOut[]; // 오래된 것부터. 다시 만들 때마다 한 줄씩 늘어난다
}

// ---------- 사용량 ----------
export interface TokenTotalOut {
  calls: number;
  input_tokens: number;
  output_tokens: number;
  thinking_tokens: number;
  total_tokens: number;
  image_output_tokens: number;
  latency_ms: number;
  failed_calls: number;
  failed_tokens: number;
  unknown_calls: number;
  cost_usd: number | null; // 추정 비용(단가를 아는 호출만). 선생님 계정에는 서버가 null로 내린다
  unpriced_calls: number; // 단가를 몰라 cost_usd에서 빠진 호출. 0보다 크면 "이상"으로 보여 줄 것
}

export interface CallTotalOut extends TokenTotalOut {
  call: string; // segment | read | repair | redraw
}

export interface ModelTotalOut extends CallTotalOut {
  model: string;
}

export interface StatusTotalOut extends TokenTotalOut {
  status: string;
}

export interface PageUsageOut {
  page_id: string;
  order: number | null; // 지운 사진은 null
  deleted: boolean;
  total: TokenTotalOut;
  by_call: CallTotalOut[];
}

export interface ExamUsageOut {
  exam_id: string;
  total: TokenTotalOut;
  pages: PageUsageOut[];
  unassigned: TokenTotalOut; // 사진을 알 수 없는 기록
  by_model: ModelTotalOut[]; // 개발자용
  by_status: StatusTotalOut[]; // 개발자용
  coverage: 'partial'; // 서버가 아는 것만 센 값이라 청구액과 다를 수 있다
  last_recorded_at: string | null;
}

export interface QuotaOut {
  limit: number;
  used: number;
  remaining: number;
}

export interface RedrawEstimateOut {
  model: string;
  basis: 'history' | 'default'; // default = 기록이 없어 대략값
  sample_size: number;
  input_tokens: number;
  output_tokens: number;
  thinking_tokens: number;
  image_output_tokens: number;
  total_tokens: number;
  cost_usd: number | null; // 모델 단가를 모르면 null
}

export interface RedrawQuotaOut extends QuotaOut {
  estimate: RedrawEstimateOut;
}

export interface TodayUsageOut {
  day: string; // 한국 시간 기준 날짜
  resets_at: string; // 한도가 다시 차는 시각(다음 날 한국 시간 0시)
  redraw: RedrawQuotaOut;
  read: QuotaOut;
  total: TokenTotalOut;
}

export interface OthersOut {
  exam_count: number;
  total: TokenTotalOut;
}

export interface ExamCompareItemOut {
  exam_id: string;
  title: string | null; // 영구 삭제된 시험지는 null
  student: string | null;
  state: 'active' | 'trash' | 'purged';
  page_count: number;
  total: TokenTotalOut;
  by_call: CallTotalOut[];
  cost_per_page_usd: number | null;
  last_used_at: string | null;
}

export interface ExamCompareOut {
  days: number;
  since: string;
  sort: 'cost' | 'tokens' | 'recent';
  total: TokenTotalOut;
  exams: ExamCompareItemOut[];
  others: OthersOut;
  unassigned: TokenTotalOut;
  coverage: 'partial';
}

// ---------- 개발자 전용 ----------
export interface UserUsageItemOut {
  owner_id: string;
  email: string | null; // 계정 행이 없는 기록은 null
  role: 'teacher' | 'developer' | null;
  total: TokenTotalOut;
  redraw_calls: number;
  last_used_at: string | null;
}

export interface UnpricedModelOut {
  call: string;
  model: string;
  calls: number; // 단가가 없어 합계에서 빠진 호출 수
}

export interface UserUsageOut {
  days: number;
  since: string;
  total: TokenTotalOut;
  users: UserUsageItemOut[];
  others_users: number;
  unpriced: UnpricedModelOut[]; // 비어 있지 않으면 total.cost_usd는 실제보다 작다
  coverage: 'partial';
}

export interface PriceOut {
  model: string;
  input: number;
  output: number;
  image_output: number | null; // null이면 output 단가를 쓴다
  source: 'default' | 'env';
}

export interface ModelPricedOut {
  use: string; // segment | read | reread | redraw
  model: string;
  priced: boolean; // false면 이 호출의 비용은 계산에서 빠진다
}

export interface PricesOut {
  unit: string;
  prices: PriceOut[];
  models: ModelPricedOut[];
  config_error: string | null;
}

export interface LedgerItemOut {
  id: number;
  created_at: string;
  job_kind: string;
  call: string;
  model: string;
  status: string;
  exam_id: string | null;
  page_id: string | null;
  target_id: string;
  input_tokens: number;
  output_tokens: number;
  thinking_tokens: number;
  image_output_tokens: number;
  total_tokens: number;
  latency_ms: number;
  cost_usd: number | null;
}

export interface LedgerOut {
  items: LedgerItemOut[]; // 최신순
  next_cursor: number | null; // 다음 쪽은 ?cursor=이 값
  total: TokenTotalOut; // 거른 조건 전체의 합계
}

export interface PromptImageOut {
  ref: string;
  bytes: number;
  mime_type: string;
  width: number | null;
  height: number | null;
}

export interface RedrawPromptOut {
  engine: string; // fake | real
  model: string;
  prompt_version: string;
  memo: string;
  prompt: string;
  prompt_chars: number;
  image: PromptImageOut | null; // 함께 보낼 그림(편집본)
  would_bill: boolean;
  can_request: boolean;
  blockers: string[]; // FIGURE_NOT_READY · REDRAW_BUSY · REDRAW_APPLIED · REDRAW_LIMIT
  remaining_today: number;
  estimate: RedrawEstimateOut;
}
