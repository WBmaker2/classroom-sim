import type { EventCard } from "../domain/types.ts";

// 사건 카드 8장(주차별 2장). 관찰(auto) 5장 + 선택(choice) 3장.
// 일부 사건은 그 주 월요일 결정의 태그에 따라 variants(상황·선택지)가 달라진다.
export const EVENT_CARDS: EventCard[] = [
  // ───────────────────────── 1주차 ─────────────────────────
  {
    id: "e1-1",
    week: 1,
    kind: "auto",
    category: "rules",
    title: "첫 아침 인사",
    situation:
      "아침 조회 시간, 학생들이 아직 어색하게 서로를 기다리고 있어요. 먼저 웃으며 인사하는 학생 덕분에 교실 공기가 조금씩 풀려요. 작은 인사 한마디가 첫날의 분위기를 바꿉니다.",
    options: [
      {
        id: "observe",
        label: "이 장면을 지켜본다",
        detail: "먼저 건넨 인사가 어색한 교실에 작은 온기를 더해요.",
        tags: ["인사", "분위기", "첫걸음"],
        effects: [
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "어색함이 풀리고 교실 분위기가 조금 부드러워졌어요.",
          },
          {
            metric: "participation",
            base: 2,
            appliesTo: "all",
            reason: "먼저 인사한 학생 덕분에 대화가 조금씩 시작됐어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "먼저 인사했더니 친구들이 웃어 줬어요." },
          { studentId: "s3", text: "조용히 고개를 끄덕였는데 마음이 한결 편해졌어요." },
        ],
      },
    ],
    variants: [
      {
        whenTag: "교사",
        situation:
          "아침 조회 시간, 선생님이 먼저 밝게 인사하고 학생들이 조금씩 따라 인사해요. 낯설지만 한 번씩 눈을 맞추며 하루가 시작됩니다. 작은 인사가 교실의 긴장을 천천히 풀어 줍니다.",
      },
    ],
  },
  {
    id: "e1-2",
    week: 1,
    kind: "auto",
    category: "rules",
    title: "첫 약속을 지키는 아침",
    situation:
      "아침 조회가 끝나고 첫 약속을 지킬 시간이에요. 아직 약속이 손에 익지 않아 학생들이 서로의 눈치를 살피며 교실을 정리하기 시작해요. 작은 실천이 첫째 날의 리듬을 만듭니다.",
    options: [
      {
        id: "observe",
        label: "이 장면을 지켜본다",
        detail: "작은 약속 하나를 지키는 일이 첫째 날의 리듬을 만들어요.",
        tags: ["약속", "아침", "책임"],
        effects: [
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "첫 약속을 지키려는 마음이 조금씩 자리 잡아요.",
          },
          {
            metric: "safety",
            base: 1,
            appliesTo: "all",
            reason: "교실이 차분하게 정리되어 마음이 놓여요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "함께 교실을 정리하며 하루를 열어요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "약속을 잊지 않으려고 칠판을 한 번 더 봤어요." },
          { studentId: "s7", text: "순서대로 하니 금방 끝났어요." },
        ],
      },
    ],
    variants: [
      {
        whenTag: "자율",
        situation:
          "아침 조회가 끝나고 학생들이 스스로 첫 약속을 떠올리며 서로 알려 줘요. 누가 시키지 않아도 교실이 차분하게 정리됩니다. 스스로 지킨다는 느낌에 학생들의 표정이 밝아집니다.",
        options: [
          {
            id: "observe-autonomy",
            label: "이 장면을 지켜본다",
            detail: "스스로 떠올린 약속이라 학생들의 움직임이 한결 자연스러워요.",
            tags: ["자율", "약속", "아침"],
            effects: [
              {
                metric: "responsibility",
                base: 3,
                appliesTo: "all",
                reason: "스스로 약속을 떠올리며 책임감이 자라요.",
              },
              {
                metric: "participation",
                base: 2,
                appliesTo: "all",
                reason: "서로 알려 주며 함께 아침을 준비해요.",
              },
              {
                metric: "fairness",
                base: 1,
                appliesTo: "all",
                reason: "누가 시키지 않아도 모두가 같은 약속을 지켜요.",
              },
            ],
            studentReactions: [
              { studentId: "s2", text: "제가 먼저 약속을 알려 줬어요." },
              { studentId: "s3", text: "조용히 따라 했는데 마음이 뿌듯해요." },
            ],
          },
        ],
      },
      {
        whenTag: "질서",
        situation:
          "아침 조회가 끝나고 학생들이 정해진 약속을 하나씩 확인해요. 기준이 분명해서 교실은 빠르게 정돈되지만, 아직 긴장한 표정도 보입니다. 정해진 순서를 따르는 일이 익숙해지는 시간입니다.",
        options: [
          {
            id: "observe-order",
            label: "이 장면을 지켜본다",
            detail: "분명한 기준 덕분에 아침 정리가 빠르고 안정적으로 이뤄져요.",
            tags: ["질서", "약속", "안정"],
            effects: [
              {
                metric: "safety",
                base: 3,
                appliesTo: "all",
                reason: "기준이 분명해 교실이 빠르게 안정돼요.",
              },
              {
                metric: "responsibility",
                base: 2,
                appliesTo: "all",
                reason: "정해진 약속을 하나씩 확인하며 책임감이 생겨요.",
              },
              {
                metric: "participation",
                base: -1,
                appliesTo: "all",
                reason: "정해진 방식만 따라야 해 스스로 나설 기회가 적어요.",
              },
            ],
            studentReactions: [
              { studentId: "s3", text: "무엇을 해야 할지 분명해서 편해요." },
              { studentId: "s6", text: "조금 딱딱하게 느껴지기도 해요." },
            ],
          },
        ],
      },
    ],
  },

  // ───────────────────────── 2주차 ─────────────────────────
  {
    id: "e2-1",
    week: 2,
    kind: "choice",
    category: "grouping",
    title: "모둠 발표 순서 정하기",
    situation:
      "모둠 발표 순서를 정해야 해요. 먼저 발표하면 준비가 촉박하고, 마지막에 발표하면 긴장을 오래 이어 가야 해요. 모둠마다 준비 속도가 달라 어떤 순서로 할지 고민이 깊어요.",
    question: "어떤 순서로 발표할까요?",
    options: [
      {
        id: "draw-lots",
        label: "제비뽑기로 정한다",
        detail: "누구에게나 같은 기회가 주어지지만, 순서를 기다리는 동안 긴장이 길어질 수 있어요.",
        tags: ["공정", "기회", "추첨"],
        effects: [
          {
            metric: "fairness",
            base: 4,
            appliesTo: "all",
            reason: "누구에게나 같은 확률로 순서가 정해졌어요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "긴장" },
            reason: "순서를 기다리는 동안 긴장이 길어질 수 있어요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "순서가 정해지니 발표 준비에 집중하게 돼요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "제비뽑기 결과가 나올 때까지 마음이 졸여요." },
          { studentId: "s2", text: "어떤 순서든 준비만 잘하면 돼요." },
          { studentId: "s3", text: "뒤 순서가 되면 기다리는 시간이 길어요." },
        ],
      },
      {
        id: "volunteer",
        label: "준비가 된 모둠부터 자원한다",
        detail: "먼저 나서는 모둠이 생겨 활기가 돌지만, 준비가 늦은 모둠은 마음이 조급해질 수 있어요.",
        tags: ["자율", "자원", "준비"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "먼저 나서려는 모둠 덕분에 발표가 활기차게 시작돼요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "준비를 마친 모둠이 책임감을 보여 줘요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "준비가 늦은 모둠은 순서를 기다리며 조급할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "우리 모둠이 먼저 발표할게요!" },
          { studentId: "s5", text: "준비가 조금 늦어 마음이 급해요." },
          { studentId: "s6", text: "먼저 발표하면 재미있을 것 같아요." },
        ],
      },
    ],
  },
  {
    id: "e2-2",
    week: 2,
    kind: "auto",
    category: "praise",
    title: "모둠 발표를 앞둔 아침",
    situation:
      "모둠 발표를 앞둔 아침이에요. 교실 곳곳에서 대본을 확인하고 서로의 차례를 맞춰 보는 목소리가 들려요. 긴장과 기대가 함께 섞인 시간입니다. 각 모둠은 마지막 점검에 바빠요.",
    options: [
      {
        id: "observe",
        label: "이 장면을 지켜본다",
        detail: "발표 전 마지막 점검이 모둠의 호흡을 맞춰요.",
        tags: ["준비", "협력", "아침"],
        effects: [
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "맡은 부분을 다시 확인하며 준비를 마무리해요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "모둠이 함께 대본을 맞추며 발표를 준비해요.",
          },
          {
            metric: "safety",
            base: 1,
            appliesTo: "all",
            reason: "마지막 점검을 하니 마음이 조금 놓여요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "대본을 다시 읽어 보니 마음이 놓여요." },
          { studentId: "s7", text: "차례를 적어 두니 헷갈리지 않아요." },
        ],
      },
    ],
    variants: [
      {
        whenTag: "친구",
        situation:
          "친한 친구들끼리 모인 모둠이라 서로 장난을 주고받으며 긴장을 풀어요. 웃음소리가 교실에 퍼지지만, 아직 대본을 다 외우지 못한 모둠도 있어요. 편안함과 준비 사이에서 시간이 흘러갑니다.",
        options: [
          {
            id: "observe-friends",
            label: "이 장면을 지켜본다",
            detail: "편한 사이에서 나오는 웃음이 긴장을 풀어 주지만 준비도 함께 챙겨야 해요.",
            tags: ["친구", "웃음", "준비"],
            effects: [
              {
                metric: "safety",
                base: 2,
                appliesTo: "all",
                reason: "편한 친구와 웃으며 발표 긴장을 조금 덜어요.",
              },
              {
                metric: "participation",
                base: 2,
                appliesTo: "all",
                reason: "즐거운 분위기 속에서 발표 준비가 활기차요.",
              },
              {
                metric: "responsibility",
                base: -1,
                appliesTo: "all",
                reason: "장난이 길어지면 준비 시간이 부족해질 수 있어요.",
              },
            ],
            studentReactions: [
              { studentId: "s6", text: "친구들이랑 웃다 보니 긴장이 풀렸어요." },
              { studentId: "s2", text: "웃다가 대본을 잊어버릴 뻔했어요." },
            ],
          },
        ],
      },
      {
        whenTag: "공정",
        situation:
          "서로 다른 친구들이 모인 모둠에서 각자 맡은 부분을 다시 확인해요. 낯설지만 차분히 호흡을 맞추는 모습이 보입니다. 어색함을 넘어 서로의 목소리를 맞춰 가는 아침입니다.",
        options: [
          {
            id: "observe-mixed",
            label: "이 장면을 지켜본다",
            detail: "낯선 사이에서도 차분히 호흡을 맞추며 준비가 무르익어요.",
            tags: ["공정", "호흡", "준비"],
            effects: [
              {
                metric: "responsibility",
                base: 2,
                appliesTo: "all",
                reason: "각자 맡은 부분을 다시 확인하며 준비해요.",
              },
              {
                metric: "fairness",
                base: 2,
                appliesTo: "all",
                reason: "서로 다른 친구들이 고르게 역할을 나눠요.",
              },
              {
                metric: "safety",
                base: -1,
                per: { noteIncludes: "조용" },
                reason: "낯선 모둠에서는 조용한 학생이 긴장될 수 있어요.",
              },
            ],
            studentReactions: [
              { studentId: "s4", text: "각자 맡은 부분을 차분히 맞춰 가요." },
              { studentId: "s3", text: "아직 어색하지만 대본을 함께 읽으니 조금 낫네요." },
            ],
          },
        ],
      },
    ],
  },

  // ───────────────────────── 3주차 ─────────────────────────
  {
    id: "e3-1",
    week: 3,
    kind: "auto",
    category: "budget",
    title: "축제 예산이 줄어들었다",
    situation:
      "체험 활동을 앞두고 예산이 조금 줄었다는 소식이 전해졌어요. 준비물 목록을 다시 살펴보며 무엇을 줄이고 무엇을 남길지 고민하는 시간이 필요해요. 작은 조정이지만 하루의 분위기에 영향을 줄 수 있어요.",
    options: [
      {
        id: "observe",
        label: "이 장면을 지켜본다",
        detail: "줄어든 예산 안에서 꼭 필요한 것을 다시 살펴요.",
        tags: ["예산", "조정", "책임"],
        effects: [
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "줄어든 예산을 살피며 꼭 필요한 것을 챙겨요.",
          },
          {
            metric: "safety",
            base: 1,
            appliesTo: "all",
            reason: "준비물을 다시 점검하며 안전을 살펴요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "기대했던 것보다 준비가 줄어 아쉬워요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "목록을 다시 적어 보니 꼭 필요한 게 보여요." },
          { studentId: "s4", text: "조금 아쉽지만 방법을 찾아볼 수 있어요." },
        ],
      },
    ],
    variants: [
      {
        whenTag: "안전",
        situation:
          "예산이 줄었지만 안전에 먼저 쓰기로 한 덕분에 차량과 안전용품은 그대로 준비할 수 있었어요. 대신 간식과 기념품은 조금 줄어듭니다. 든든함과 아쉬움이 함께 남는 순간입니다.",
        options: [
          {
            id: "observe-safety",
            label: "이 장면을 지켜본다",
            detail: "안전을 먼저 챙긴 선택 덕분에 중요한 준비는 그대로 지킬 수 있었어요.",
            tags: ["안전", "예산", "책임"],
            effects: [
              {
                metric: "safety",
                base: 2,
                appliesTo: "all",
                reason: "차량과 안전용품을 그대로 준비해 마음이 든든해요.",
              },
              {
                metric: "responsibility",
                base: 2,
                appliesTo: "all",
                reason: "꼭 필요한 것부터 챙긴 결정이었어요.",
              },
              {
                metric: "participation",
                base: -1,
                appliesTo: "all",
                reason: "간식과 기념품이 줄어 조금 아쉬워요.",
              },
            ],
            studentReactions: [
              { studentId: "s7", text: "안전용품이 그대로라 다행이에요." },
              { studentId: "s6", text: "간식이 줄어서 조금 아쉬워요." },
            ],
          },
        ],
      },
      {
        whenTag: "분위기",
        situation:
          "예산이 줄어 간식과 준비물을 조금씩 나눠야 했어요. 학생들이 각자 맡은 몫을 조정하며 하루를 즐겁게 만들 방법을 찾아요. 작은 아쉬움을 서로의 아이디어로 채워 갑니다.",
        options: [
          {
            id: "observe-mood",
            label: "이 장면을 지켜본다",
            detail: "줄어든 예산을 학생들이 지혜롭게 나누며 분위기를 이어 가요.",
            tags: ["분위기", "조정", "협력"],
            effects: [
              {
                metric: "responsibility",
                base: 3,
                appliesTo: "all",
                reason: "줄어든 몫을 스스로 조정하며 책임감을 보여요.",
              },
              {
                metric: "fairness",
                base: 2,
                appliesTo: "all",
                reason: "남은 예산을 함께 나누어 써요.",
              },
              {
                metric: "participation",
                base: -1,
                appliesTo: "all",
                reason: "준비물이 줄어 아쉬운 마음도 있어요.",
              },
            ],
            studentReactions: [
              { studentId: "s2", text: "남은 예산으로 무엇을 할 수 있을지 같이 궁리했어요." },
              { studentId: "s4", text: "조금씩 나누니 아쉬움이 덜해요." },
            ],
          },
        ],
      },
    ],
  },
  {
    id: "e3-2",
    week: 3,
    kind: "choice",
    category: "budget",
    title: "행사 전날, 준비물 점검",
    situation:
      "행사 전날, 아직 확인하지 못한 준비물이 몇 가지 남았어요. 남은 시간은 이십 분뿐이라 모두가 분주해졌어요. 빠르게 끝내는 것과 꼼꼼히 챙기는 것 사이에서 고민돼요.",
    question: "남은 준비물을 어떻게 확인할까요?",
    options: [
      {
        id: "all-check",
        label: "모두가 맡은 것을 하나씩 확인한다",
        detail: "빠짐없이 챙길 수 있지만, 시간이 조금 더 걸려 쉬는 시간이 줄어들 수 있어요.",
        tags: ["책임", "협력", "점검"],
        effects: [
          {
            metric: "responsibility",
            base: 4,
            appliesTo: "all",
            reason: "각자 맡은 준비물을 하나씩 확인하며 책임감이 커져요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "준비물이 빠짐없이 챙겨져 마음이 놓여요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "함께 확인하니 모두가 준비에 참여해요.",
          },
          {
            metric: "safety",
            base: -1,
            appliesTo: "all",
            reason: "남은 시간이 빠듯해 조금 서두르게 돼요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "목록을 보며 하나씩 지우니 빠뜨린 게 없어요." },
          { studentId: "s2", text: "제가 맡은 짐부터 확인할게요." },
          { studentId: "s6", text: "쉬는 시간이 줄어 조금 아쉬워요." },
        ],
      },
      {
        id: "few-finish",
        label: "몇몇 학생이 빠르게 마무리한다",
        detail: "빨리 끝낼 수 있지만, 역할이 몇몇 학생에게 몰려 다른 학생들은 기다리기만 할 수 있어요.",
        tags: ["효율", "집중", "지원"],
        effects: [
          {
            metric: "safety",
            base: 3,
            appliesTo: "all",
            reason: "빠르게 정리되어 모두가 안심하고 쉴 수 있어요.",
          },
          {
            metric: "responsibility",
            base: 1,
            appliesTo: "all",
            reason: "남은 준비물을 끝까지 챙겼어요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "역할이 일부 학생에게 몰려 부담이 될 수 있어요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "기다리는 학생은 준비 과정에 함께하지 못해요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "제가 남은 것들을 빨리 챙길게요." },
          { studentId: "s4", text: "가만히 기다리려니 조금 미안해요." },
          { studentId: "s7", text: "역할을 나누면 더 좋았을 것 같아요." },
        ],
      },
    ],
  },

  // ───────────────────────── 4주차 ─────────────────────────
  {
    id: "e4-1",
    week: 4,
    kind: "choice",
    category: "assessment",
    title: "마지막 주, 늦어진 과제",
    situation:
      "마무리 과제를 아직 내지 못한 학생이 있어요. 이유를 물어보니 집에서 준비할 시간이 부족했다고 해요. 마감을 지킨 친구들의 마음도 함께 살펴야 해요. 어떻게 도와줄지 생각해 봐요.",
    question: "늦어진 과제를 어떻게 도와줄까요?",
    options: [
      {
        id: "more-time",
        label: "한 번 더 시간을 주고 중간 점검을 한다",
        detail: "학생이 끝까지 해낼 기회를 주지만, 마감을 지킨 다른 학생은 조금 아쉬울 수 있어요.",
        tags: ["배려", "지원", "책임"],
        effects: [
          {
            metric: "safety",
            base: 4,
            per: { noteIncludes: "긴장" },
            reason: "시간을 더 받고 중간 점검을 받으니 마음이 놓여요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "끝까지 해내겠다는 책임감을 북돋아요.",
          },
          {
            metric: "fairness",
            base: -1,
            appliesTo: "all",
            reason: "마감을 넘긴 학생에게 기회를 더 주는 만큼 다른 학생은 조금 아쉬울 수 있어요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "다시 도전할 수 있어 수업 참여가 이어져요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "중간에 확인해 주시니 끝까지 해 낼 수 있을 것 같아요." },
          { studentId: "s7", text: "다음부터는 미리 계획해 볼게요." },
          { studentId: "s6", text: "시간을 더 주는 건 좋은데 조금 아쉬워요." },
        ],
      },
      {
        id: "friend-help",
        label: "친구가 함께 도와준다",
        detail: "곁에서 도와주면 힘이 되지만, 도와주는 친구의 시간이 더 들고 부담이 될 수 있어요.",
        tags: ["협력", "지원", "친구"],
        effects: [
          {
            metric: "participation",
            base: 2,
            appliesTo: "all",
            reason: "친구와 함께 해결하며 교실의 협력이 커져요.",
          },
          {
            metric: "safety",
            base: 3,
            per: { noteIncludes: "긴장" },
            reason: "친구가 곁에서 도와주니 마음이 든든해요.",
          },
          {
            metric: "responsibility",
            base: -1,
            appliesTo: "all",
            reason: "도와주는 친구의 시간이 더 들어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "친구의 도움으로 다시 해 볼 기회를 얻었어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "제가 옆에서 같이 정리해 줄게요." },
          { studentId: "s1", text: "친구가 도와주니 어디서부터 해야 할지 알겠어요." },
          { studentId: "s3", text: "도와주는 친구가 너무 바빠 보이지 않을까 걱정돼요." },
        ],
      },
    ],
  },
  {
    id: "e4-2",
    week: 4,
    kind: "auto",
    category: "closing",
    title: "4주를 마무리하는 금요일",
    situation:
      "4주를 함께 보낸 금요일이에요. 교실을 정리하고 칠판에 남은 흔적을 바라보며 학생들이 각자 이번 달을 떠올려요. 잔잔한 아쉬움과 뿌듯함이 함께 흐릅니다. 마지막 시간이 조용히 지나갑니다.",
    options: [
      {
        id: "observe",
        label: "이 장면을 지켜본다",
        detail: "마지막 정리가 4주 동안의 이야기를 조용히 매듭지어요.",
        tags: ["마무리", "정리", "이야기"],
        effects: [
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "함께 교실을 정리하며 마음이 차분해져요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "마지막까지 교실을 깔끔하게 정리해요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "함께 마무리하며 4주를 돌아봐요.",
          },
        ],
        studentReactions: [
          { studentId: "s5", text: "조용히 교실을 정리하니 마음이 차분해져요." },
          { studentId: "s8", text: "4주가 금방 지나간 것 같아요." },
        ],
      },
    ],
    variants: [
      {
        whenTag: "기록",
        situation:
          "우리 반 이야기 책의 마지막 쪽을 채우며 한 달을 돌아봐요. 각자 기억에 남는 장면을 적고 서로의 글을 조용히 읽습니다. 글 속에 4주의 장면들이 하나씩 되살아납니다.",
        options: [
          {
            id: "observe-record",
            label: "이 장면을 지켜본다",
            detail: "이야기 책의 마지막 쪽이 4주를 따뜻하게 매듭지어요.",
            tags: ["기록", "이야기", "마무리"],
            effects: [
              {
                metric: "participation",
                base: 2,
                appliesTo: "all",
                reason: "각자 이야기를 적으며 마지막까지 참여해요.",
              },
              {
                metric: "responsibility",
                base: 2,
                appliesTo: "all",
                reason: "맡은 쪽을 끝까지 채우며 책임감을 보여요.",
              },
              {
                metric: "safety",
                base: 1,
                appliesTo: "all",
                reason: "서로의 글을 읽으며 마음이 따뜻해져요.",
              },
            ],
            studentReactions: [
              { studentId: "s7", text: "마지막 쪽을 채우니 뿌듯해요." },
              { studentId: "s3", text: "친구들의 글을 읽으니 기억이 새로워요." },
            ],
          },
        ],
      },
      {
        whenTag: "발표",
        situation:
          "작은 발표회를 준비하며 서로의 발표를 격려해요. 무대가 조금 떨리지만 박수 소리에 용기가 나는 마무리 금요일입니다. 관객과 발표자가 함께 웃으며 마지막 시간을 채웁니다.",
        options: [
          {
            id: "observe-showcase",
            label: "이 장면을 지켜본다",
            detail: "서로의 발표에 박수를 보내며 4주를 축하해요.",
            tags: ["발표", "축하", "마무리"],
            effects: [
              {
                metric: "participation",
                base: 3,
                appliesTo: "all",
                reason: "발표와 박수로 모두가 축하에 함께해요.",
              },
              {
                metric: "safety",
                base: -1,
                per: { noteIncludes: "긴장" },
                reason: "무대에 서는 순간은 아직 조금 떨려요.",
              },
              {
                metric: "fairness",
                base: 1,
                appliesTo: "all",
                reason: "발표자와 관객 모두가 함께 즐겨요.",
              },
            ],
            studentReactions: [
              { studentId: "s6", text: "무대에 서니 정말 신나요!" },
              { studentId: "s1", text: "떨렸지만 박수를 받으니 뿌듯해요." },
            ],
          },
        ],
      },
      {
        whenTag: "배려",
        situation:
          "고마움 쪽지를 읽으며 교실이 잔잔하게 따뜻해져요. 짧은 한마디가 서로에게 오래 남는 마무리 금요일입니다. 쪽지를 받은 학생들의 얼굴에 옅은 미소가 번집니다.",
        options: [
          {
            id: "observe-notes",
            label: "이 장면을 지켜본다",
            detail: "고마움 쪽지가 4주의 끝을 따뜻하게 감싸요.",
            tags: ["배려", "쪽지", "마무리"],
            effects: [
              {
                metric: "safety",
                base: 3,
                appliesTo: "all",
                reason: "고마운 마음을 주고받으며 마음이 따뜻해져요.",
              },
              {
                metric: "participation",
                base: 1,
                appliesTo: "all",
                reason: "모두가 쪽지를 쓰고 나누며 함께해요.",
              },
              {
                metric: "responsibility",
                base: 1,
                appliesTo: "all",
                reason: "마지막까지 서로를 챙기며 마무리해요.",
              },
            ],
            studentReactions: [
              { studentId: "s8", text: "쪽지를 읽고 마음이 따뜻해졌어요." },
              { studentId: "s3", text: "짧은 한마디인데 오래 기억에 남아요." },
            ],
          },
        ],
      },
    ],
  },
];

// 관찰 사건 선택지마다 세 번째 학생 반응을 더해 한 장면을 여러 시선으로 읽을 수 있게 한다.
const EXTRA_OBSERVE_REACTIONS: Record<string, [studentId: string, text: string]> = {
  "e1-1:observe": ["s6", "먼저 인사한 친구 덕분에 하루가 가벼워요."],
  "e1-2:observe": ["s4", "첫 약속을 지키니 마음이 차분해져요."],
  "e1-2:observe-autonomy": ["s5", "스스로 지킨 약속이라 더 뿌듯해요."],
  "e1-2:observe-order": ["s7", "정해진 순서를 따르니 마음이 놓여요."],
  "e2-2:observe": ["s1", "모둠과 함께 점검하니 긴장이 조금 줄어요."],
  "e2-2:observe-friends": ["s3", "친구들이 웃는 사이에서 나도 조금 편해졌어요."],
  "e2-2:observe-mixed": ["s7", "낯설지만 차분히 준비할 수 있었어요."],
  "e3-1:observe": ["s1", "예산을 다시 살피니 아쉽지만 이해돼요."],
  "e3-1:observe-safety": ["s2", "안전용품이 그대로라 든든해요."],
  "e3-1:observe-mood": ["s6", "남은 예산으로 재미있는 방법을 찾아봤어요."],
  "e4-2:observe": ["s3", "마지막 정리를 함께하니 마음이 차분해져요."],
  "e4-2:observe-record": ["s5", "내 이야기를 글로 남기니 뿌듯해요."],
  "e4-2:observe-showcase": ["s4", "친구들의 발표를 보며 많이 배웠어요."],
  "e4-2:observe-notes": ["s2", "고마운 마음을 전할 수 있어 좋았어요."],
};

for (const event of EVENT_CARDS) {
  const fill = (options: { id: string; studentReactions: { studentId: string; text: string }[] }[]): void => {
    for (const option of options) {
      const extra = EXTRA_OBSERVE_REACTIONS[`${event.id}:${option.id}`];
      if (extra && option.studentReactions.length === 2) {
        option.studentReactions.push({ studentId: extra[0], text: extra[1] });
      }
    }
  };
  fill(event.options);
  for (const variant of event.variants ?? []) {
    if (variant.options) fill(variant.options);
  }
}
