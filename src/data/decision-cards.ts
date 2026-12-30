import type { DecisionCard } from "../domain/types.ts";

// 의사결정 카드 16장(주차별 4장). 모든 선택지는 장점과 부작용을 함께 가진다.
export const DECISION_CARDS: DecisionCard[] = [
  // ───────────────────────── 1주차: 우리 반의 첫 규칙 ─────────────────────────
  {
    id: "seating-1",
    week: 1,
    category: "seating",
    title: "첫 자리 배치",
    situation:
      "새 학기 첫날, 학생들이 앉을 자리를 정해야 해요. 친구끼리 앉으면 즐거워하지만 수업에 집중하기 어려워하는 학생도 있고, 낯선 친구 옆에 앉으면 긴장하는 학생도 있어요.",
    question: "어떤 방식으로 자리를 정할까요?",
    relationSensitive: true,
    reflectionPrompt: "공정함과 편안함 중 무엇을 더 중요하게 생각했나요?",
    options: [
      {
        id: "random",
        label: "무작위 추첨으로 정한다",
        detail: "누구나 같은 기회를 갖지만, 낯선 친구와 앉아 긴장하는 학생이 생길 수 있어요.",
        tags: ["공정", "기회", "추첨"],
        seatingPlan: "random",
        effects: [
          {
            metric: "fairness",
            base: 6,
            appliesTo: "all",
            reason: "모두 같은 방식으로 자리를 받아 공정하다고 느껴요.",
          },
          {
            metric: "participation",
            base: 3,
            per: { noteIncludes: "분위기" },
            reason: "누구와 앉아도 분위기를 즐기는 학생은 활기가 생겨요.",
          },
          {
            metric: "safety",
            base: -3,
            per: { noteIncludes: "긴장" },
            reason: "낯선 짝과 앉아 긴장한 학생은 조금 불편해요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "새 친구와 앉게 되어 떨리지만 공평해요." },
          { studentId: "s2", text: "어디에 앉아도 재미있을 것 같아요!" },
          { studentId: "s3", text: "모르는 친구와 말해 볼 기회가 생겼어요." },
        ],
      },
      {
        id: "friends",
        label: "친한 친구끼리 앉게 한다",
        detail: "서로 편하게 이야기할 수 있지만, 친구와 떨어진 학생은 아쉽고 교실이 들뜰 수 있어요.",
        tags: ["친구", "즐거움", "자율"],
        seatingPlan: "friends",
        effects: [
          {
            metric: "participation",
            base: 5,
            appliesTo: "all",
            reason: "편한 친구와 함께라 마음을 열고 참여하기 쉬워요.",
          },
          {
            metric: "fairness",
            base: -4,
            appliesTo: "all",
            reason: "짝이 없는 학생은 자리 배치가 고르지 않다고 느껴요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "소음" },
            reason: "떠드는 소리가 커지면 예민한 학생은 피로해요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "친구랑 앉으니 첫날부터 신나요!" },
          { studentId: "s6", text: "옆자리 친구와 이야기가 끊이지 않아요." },
          { studentId: "s5", text: "조금 시끄러워서 집중이 어려울 것 같아요." },
        ],
      },
      {
        id: "quiet-first",
        label: "조용히 집중할 학생을 먼저 배치한다",
        detail: "집중이 필요한 학생을 서로 떨어뜨려 배치하지만, 기준이 주관적이라 특별해 보일 수 있어요.",
        tags: ["배려", "집중", "분산"],
        seatingPlan: "quiet",
        effects: [
          {
            metric: "safety",
            base: 5,
            per: { noteIncludes: "소음" },
            reason: "소음이 적은 자리라 집중하고 편안하게 느껴요.",
          },
          {
            metric: "safety",
            base: 4,
            per: { noteIncludes: "긴장" },
            reason: "조용한 자리에서 마음을 가라앉히기 쉬워요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "기준이 분명하지 않으면 특별 대우로 보일 수 있어요.",
          },
          {
            metric: "participation",
            base: -2,
            appliesTo: "all",
            reason: "친구와 조금 떨어져 아쉬워하는 학생이 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s5", text: "조용한 자리라 집중이 잘될 것 같아요." },
          { studentId: "s3", text: "친구와 떨어져 조금 아쉽지만 편안해요." },
          { studentId: "s6", text: "왜 나는 뒤인지 궁금해요. 조금 서운해요." },
        ],
      },
    ],
  },
  {
    id: "rules-1",
    week: 1,
    category: "rules",
    title: "우리 반 약속 만들기",
    situation:
      "첫 주가 지나고 우리 반만의 약속이 필요해요. 약속을 누가, 어떻게 정하느냐에 따라 학생들이 느끼는 책임감과 규칙의 무게가 달라져요. 서로 지키기 쉬운 약속을 만드는 방법을 함께 골라요.",
    question: "학급 규칙을 어떤 방식으로 정할까요?",
    reflectionPrompt: "우리가 함께 정한 약속과 일방적으로 정해진 약속은 어떻게 다를까요?",
    options: [
      {
        id: "vote",
        label: "함께 토론하고 투표한다",
        detail: "모두가 의견을 내고 투표로 정하면 받아들이기 쉽지만, 시간이 오래 걸리고 조용한 학생의 의견은 묻힐 수 있어요.",
        tags: ["민주", "투표", "참여"],
        effects: [
          {
            metric: "responsibility",
            base: 5,
            appliesTo: "all",
            reason: "함께 정한 약속이라 스스로 지키려는 마음이 커져요.",
          },
          {
            metric: "fairness",
            base: 4,
            appliesTo: "all",
            reason: "한 사람의 생각만이 아니라 모두의 의견을 모아요.",
          },
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "내 의견이 규칙에 반영될 수 있다는 기대가 생겨요.",
          },
          {
            metric: "participation",
            base: -2,
            per: { noteIncludes: "조용" },
            reason: "말하기 어려운 학생은 토론에서 한 걸음 물러설 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "내 의견도 규칙에 들어갈 수 있어서 좋아요." },
          { studentId: "s2", text: "투표로 정하니 결과를 받아들이기 쉬워요." },
          { studentId: "s3", text: "여러 사람 앞에서 말하려니 조금 긴장돼요." },
        ],
      },
      {
        id: "teacher",
        label: "선생님이 핵심 세 가지를 정리한다",
        detail: "기준이 분명하고 빠르게 시작할 수 있지만, 학생이 스스로 만든 규칙이라는 느낌은 약할 수 있어요.",
        tags: ["질서", "명확", "교사"],
        effects: [
          {
            metric: "safety",
            base: 4,
            appliesTo: "all",
            reason: "지켜야 할 기준이 분명해 교실이 안정돼요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "꼭 지켜야 할 약속이 무엇인지 분명해져요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "학생의 목소리가 빠진 규칙은 다소 딱딱하게 느껴질 수 있어요.",
          },
          {
            metric: "participation",
            base: -2,
            appliesTo: "all",
            reason: "규칙을 만드는 과정에 참여할 기회가 적어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "무엇을 지켜야 하는지 분명해서 좋아요." },
          { studentId: "s6", text: "우리가 정한 느낌은 조금 덜해요." },
          { studentId: "s1", text: "약속이 적어서 외우기 쉬워요." },
        ],
      },
      {
        id: "group-proposal",
        label: "모둠별로 제안하고 하나씩 고른다",
        detail: "모둠이 직접 제안해 관심이 높아지지만, 모둠마다 생각이 달라 조율하는 시간이 더 필요해요.",
        tags: ["모둠", "자율", "제안"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "모둠이 직접 제안하니 규칙을 만드는 일이 즐거워요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "우리 모둠이 맡은 제안을 책임지게 돼요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "모둠 대표의 생각만 반영될 수 있어요.",
          },
          {
            metric: "safety",
            base: 1,
            appliesTo: "all",
            reason: "서로 의논하며 만든 규칙이라 부담이 덜해요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "모둠에서 먼저 의견을 낼 수 있어요." },
          { studentId: "s5", text: "조용한 모둠원 의견도 챙기면 좋겠어요." },
          { studentId: "s7", text: "제안을 정리해서 발표하는 게 책임져요." },
        ],
      },
    ],
  },
  {
    id: "voice-1",
    week: 1,
    category: "rules",
    title: "발표 기회를 어떻게 줄까요?",
    situation:
      "수업 시간에 발표할 기회를 어떻게 줄지 고민이에요. 손을 드는 학생만 발표하면 수업이 빠르게 흘러가지만, 발표를 기다리기만 하는 학생이 생길 수 있어요. 우리 반에 맞는 방식을 골라요.",
    question: "발표 기회를 어떤 방식으로 줄까요?",
    reflectionPrompt: "발표를 잘하는 것과 발표할 기회를 고르게 갖는 것은 어떻게 다를까요?",
    options: [
      {
        id: "hands",
        label: "손을 든 학생에게 기회를 준다",
        detail: "원하는 학생이 편하게 발표할 수 있지만, 손을 잘 들지 못하는 학생은 점점 발표와 멀어질 수 있어요.",
        tags: ["자율", "기회", "속도"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "스스로 발표할 기회를 고를 수 있어요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "긴장" },
            reason: "발표 부담이 적어 마음이 한결 편해요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "발표 기회가 몇몇 학생에게 쏠릴 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s6", text: "먼저 손을 들고 이야기할 수 있어요." },
          { studentId: "s1", text: "눈이 마주칠까 봐 조금 긴장돼요." },
          { studentId: "s2", text: "발표하고 싶은 친구가 바로 나설 수 있어요." },
        ],
      },
      {
        id: "round-robin",
        label: "돌아가며 한 번씩 발표한다",
        detail: "모두가 발표를 경험하지만, 긴장이 많은 학생에게는 매번 찾아오는 큰 부담이 될 수 있어요.",
        tags: ["공정", "순서", "기회"],
        effects: [
          {
            metric: "fairness",
            base: 5,
            appliesTo: "all",
            reason: "모든 학생이 한 번씩 발표할 기회를 가져요.",
          },
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "순서가 오면 누구나 앞에 나서게 돼요.",
          },
          {
            metric: "safety",
            base: -3,
            per: { noteIncludes: "긴장" },
            reason: "앞에 나설 차례가 다가오면 마음이 조마조마해요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "조용" },
            reason: "준비할 시간이 부족하면 조용한 학생은 더 위축돼요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "차례가 정해져 있어서 마음먹기는 해요." },
          { studentId: "s1", text: "발표 전날부터 계속 긴장될 것 같아요." },
          { studentId: "s4", text: "한 번씩 돌아가니 공평해요." },
        ],
      },
      {
        id: "group-roles",
        label: "모둠에서 역할을 나눠 발표한다",
        detail: "말하기 부담을 나눌 수 있지만, 말하기를 피하는 학생에게만 쉬운 역할이 돌아갈 수 있어요.",
        tags: ["모둠", "역할", "협력"],
        relationSensitive: true,
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "모둠 안에서 맡은 역할로 발표에 참여해요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "긴장" },
            reason: "혼자 말하지 않아도 되어 부담이 줄어요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "역할 배분에 따라 발표 경험이 달라질 수 있어요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "맡은 역할을 준비하며 책임감이 생겨요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "친구와 함께라 조금 덜 떨려요." },
          { studentId: "s2", text: "모둠 역할을 먼저 맡아 준비할게요." },
          { studentId: "s6", text: "말하기 역할을 맡아 신나요." },
        ],
      },
    ],
  },
  {
    id: "routine-1",
    week: 1,
    category: "rules",
    title: "아침 조회, 누가 진행할까요?",
    situation:
      "매일 아침 조회를 누가 진행할지 정해야 해요. 학생이 직접 진행하면 주인의식이 생기지만, 처음 맡는 학생에게는 큰 부담이 될 수 있어요. 우리 반에 맞는 방식을 골라요.",
    question: "아침 조회를 어떻게 운영할까요?",
    reflectionPrompt: "책임감은 어떤 기회를 가질 때 자랄까요?",
    options: [
      {
        id: "students-rotate",
        label: "학생이 돌아가며 진행한다",
        detail: "스스로 조회를 이끌며 책임감이 자라지만, 처음 맡는 학생은 긴장해서 실수를 걱정할 수 있어요.",
        tags: ["자율", "책임", "순서"],
        effects: [
          {
            metric: "responsibility",
            base: 5,
            appliesTo: "all",
            reason: "내 차례에 조회를 이끌며 책임감이 자라요.",
          },
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "학생이 앞에 서서 하루를 열어요.",
          },
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "순서대로 돌아가 모두가 경험해요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "긴장" },
            reason: "처음 진행하는 학생은 긴장할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "제 차례가 오면 미리 준비해 볼게요." },
          { studentId: "s1", text: "앞에 서는 게 아직은 떨려요." },
          { studentId: "s7", text: "순서를 적어 두면 실수를 줄일 수 있어요." },
        ],
      },
      {
        id: "teacher-led",
        label: "선생님이 짧게 안내한다",
        detail: "빠르고 안정적으로 하루를 시작하지만, 학생이 직접 주도할 기회는 줄어들어요.",
        tags: ["질서", "안정", "교사"],
        effects: [
          {
            metric: "safety",
            base: 4,
            appliesTo: "all",
            reason: "빠르고 안정적으로 하루를 시작해요.",
          },
          {
            metric: "responsibility",
            base: 1,
            appliesTo: "all",
            reason: "꼭 챙겨야 할 안내를 놓치지 않아요.",
          },
          {
            metric: "participation",
            base: -3,
            appliesTo: "all",
            reason: "학생이 앞에 나설 기회가 줄어요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "조용히 집중해서 들을 수 있어요." },
          { studentId: "s6", text: "직접 진행해 보고 싶은 마음도 있어요." },
          { studentId: "s7", text: "해야 할 일이 분명히 정리돼요." },
        ],
      },
      {
        id: "two-volunteers",
        label: "희망하는 학생 두 명이 함께 진행한다",
        detail: "부담을 나누고 자발성을 살릴 수 있지만, 늘 같은 학생에게 기회가 갈 수 있어요.",
        tags: ["자율", "협력", "지원"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "자원한 학생이 앞에 서서 분위기를 열어요.",
          },
          {
            metric: "responsibility",
            base: 3,
            per: { noteIncludes: "친구" },
            reason: "먼저 나서서 친구를 챙기는 책임감이 커져요.",
          },
          {
            metric: "safety",
            base: 1,
            appliesTo: "all",
            reason: "두 명이 함께라 진행 부담이 덜해요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "희망자에게 기회가 쏠릴 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "친구랑 같이 하면 훨씬 편해요." },
          { studentId: "s6", text: "재미있게 분위기를 열어 볼게요." },
          { studentId: "s4", text: "다른 친구도 해 볼 수 있으면 좋겠어요." },
        ],
      },
    ],
  },

  // ───────────────────────── 2주차: 모둠과 갈등 ─────────────────────────
  {
    id: "grouping-1",
    week: 2,
    category: "grouping",
    title: "모둠을 어떻게 만들까요?",
    situation:
      "2주차에는 모둠 활동이 많아요. 누구와 함께 앉느냐에 따라 협력의 즐거움도 커지지만, 어색함이나 서운함이 생길 수도 있어요. 모둠을 만드는 방법을 함께 골라요.",
    question: "모둠을 어떤 방식으로 구성할까요?",
    relationSensitive: true,
    reflectionPrompt: "편한 모둠과 어울리는 모둠 중 어느 쪽에서 더 많이 배웠나요?",
    options: [
      {
        id: "friends",
        label: "친한 친구끼리 모둠을 만든다",
        detail: "편한 친구와 의견을 나누기 쉬워 즐겁지만, 친구가 없거나 떨어진 학생은 서운할 수 있어요.",
        tags: ["친구", "즐거움", "자율"],
        groupingPlan: "friends",
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "편한 친구와 함께라 의견을 내기 쉬워요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "긴장" },
            reason: "긴장한 학생도 친구 곁에서 마음이 놓여요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "친구가 없는 학생은 형평성을 아쉬워할 수 있어요.",
          },
          {
            metric: "responsibility",
            base: -1,
            appliesTo: "all",
            reason: "친한 사이끼리 장난이 늘어 준비가 늦어질 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "친구들이랑 한 모둠이라 든든해요." },
          { studentId: "s3", text: "친한 친구가 없어서 조금 어색해요." },
          { studentId: "s1", text: "아는 친구와 함께라 말하기가 편해요." },
        ],
      },
      {
        id: "mixed",
        label: "친한 친구를 떨어뜨려 섞는다",
        detail: "새로운 친구와 어울릴 기회가 생기지만, 낯선 모둠에서 조용한 학생은 위축될 수 있어요.",
        tags: ["공정", "어울림", "분산"],
        groupingPlan: "mixed",
        effects: [
          {
            metric: "fairness",
            base: 5,
            appliesTo: "all",
            reason: "친구 관계와 상관없이 고르게 섞어 모둠을 만들어요.",
          },
          {
            metric: "participation",
            base: 2,
            appliesTo: "all",
            reason: "새로운 친구와 이야기할 기회가 생겨요.",
          },
          {
            metric: "safety",
            base: -3,
            per: { noteIncludes: "조용" },
            reason: "낯선 모둠에서 조용한 학생은 위축될 수 있어요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "긴장" },
            reason: "처음 보는 짝과 한 모둠이 되면 긴장돼요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "새로운 친구와 친해질 수 있어 기대돼요." },
          { studentId: "s3", text: "잘 모르는 친구들과라 조금 부담돼요." },
          { studentId: "s6", text: "누구와도 금방 친해질 수 있어요." },
        ],
      },
      {
        id: "student-pick",
        label: "학생들이 직접 짝을 정한다",
        detail: "스스로 정하는 만큼 책임감과 즐거움이 크지만, 인기 있는 친구에게 요청이 몰릴 수 있어요.",
        tags: ["자율", "선택", "학생 의견"],
        groupingPlan: "student",
        effects: [
          {
            metric: "responsibility",
            base: 4,
            appliesTo: "all",
            reason: "내가 고른 짝과 끝까지 협력하려는 마음이 생겨요.",
          },
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "원하는 친구와 함께라 활동에 적극적으로 참여해요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "인기 있는 친구에게 요청이 몰릴 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "먼저 짝을 찾아 약속할게요." },
          { studentId: "s6", text: "같이 하고 싶은 친구가 많아 고민돼요." },
          { studentId: "s5", text: "먼저 다가가지 못해 조금 망설여져요." },
        ],
      },
    ],
  },
  {
    id: "roles-1",
    week: 2,
    category: "grouping",
    title: "모둠 역할, 어떻게 나눌까요?",
    situation:
      "모둠마다 사회자, 기록, 발표, 시간을 맡을 학생이 필요해요. 역할을 어떻게 정하느냐에 따라 몰입도와 부담이 달라져요. 우리 모둠에 맞는 방법을 골라요.",
    question: "모둠 역할을 어떻게 정할까요?",
    reflectionPrompt: "내가 좋아하는 역할과 잘하는 역할은 같았나요?",
    options: [
      {
        id: "choose",
        label: "각자 하고 싶은 역할을 고른다",
        detail: "좋아하는 일을 맡으면 몰입도가 높지만, 인기 역할에 몰리고 어려운 역할은 비어 있을 수 있어요.",
        tags: ["자율", "강점", "선택"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "하고 싶은 역할을 맡아 활동에 적극적으로 참여해요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "긴장" },
            reason: "발표처럼 부담스러운 역할을 피할 수 있어요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "인기 있는 역할에 사람이 몰릴 수 있어요.",
          },
          {
            metric: "responsibility",
            base: 1,
            appliesTo: "all",
            reason: "내가 고른 역할은 스스로 챙기게 돼요.",
          },
        ],
        studentReactions: [
          { studentId: "s6", text: "발표 역할을 하고 싶어요!" },
          { studentId: "s1", text: "말하기 적은 역할을 고를 수 있어 안심돼요." },
          { studentId: "s7", text: "역할이 겹치지 않게 조율해 볼게요." },
        ],
      },
      {
        id: "rotate",
        label: "역할을 돌아가며 맡는다",
        detail: "모든 역할을 경험하지만, 잘 맞지 않는 역할은 부담이 되고 실수가 걱정될 수 있어요.",
        tags: ["공정", "순서", "경험"],
        effects: [
          {
            metric: "fairness",
            base: 5,
            appliesTo: "all",
            reason: "모든 학생이 여러 역할을 골고루 경험해요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "맡은 역할을 끝까지 해 보려는 책임감이 생겨요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "긴장" },
            reason: "익숙하지 않은 역할은 부담이 될 수 있어요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "새로운 역할에 도전하며 참여가 늘어요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "다른 역할도 해 볼 수 있어 좋아요." },
          { studentId: "s1", text: "발표 차례가 오면 많이 떨릴 것 같아요." },
          { studentId: "s2", text: "어떤 역할이든 열심히 해 볼게요." },
        ],
      },
      {
        id: "strengths",
        label: "강점을 살려 선생님이 조율한다",
        detail: "각자 잘하는 일을 맡아 효율적이지만, 스스로 역할을 고르는 기회는 줄어들어요.",
        tags: ["강점", "조율", "지원"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "잘하는 일을 맡아 자신 있게 참여해요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "조용" },
            reason: "조용한 학생에게 맞는 역할을 살펴 줄 수 있어요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "역할이 한 번 정해지면 새로운 시도가 어려워요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "맡은 역할에 맞춰 준비하게 돼요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "계획 세우는 역할이 저한테 맞아요." },
          { studentId: "s6", text: "제가 잘하는 역할을 바로 알려 주셔서 좋아요." },
          { studentId: "s4", text: "다른 역할도 도전해 보고 싶어요." },
        ],
      },
    ],
  },
  {
    id: "conflict-1",
    week: 2,
    category: "conflict",
    title: "모둠 안의 작은 갈등",
    situation:
      "모둠 활동 중 두 학생이 준비 방식 때문에 목소리를 높였어요. 한 학생은 자기 방식대로 빨리 끝내고 싶어 하고, 다른 학생은 함께 의논하고 싶어 해요. 둘 다 지금은 마음이 상한 상태예요.",
    question: "이 갈등을 어떻게 도울까요?",
    focusStudentIds: ["s3", "s4"],
    reflectionPrompt: "두 사람의 이야기를 모두 들으려면 무엇이 필요했나요?",
    options: [
      {
        id: "listen",
        label: "두 학생의 이야기를 차례로 듣는다",
        detail: "서로의 사정을 이해할 시간을 주지만, 해결까지 시간이 걸려 다른 모둠이 기다릴 수 있어요.",
        tags: ["경청", "대화", "중재"],
        effects: [
          {
            metric: "safety",
            base: 5,
            appliesTo: "selected",
            reason: "각자의 이야기를 들어 줘 마음이 한결 편해졌어요.",
          },
          {
            metric: "fairness",
            base: 4,
            appliesTo: "all",
            reason: "누구의 편도 들지 않고 차례로 이야기를 들었어요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "스스로 풀어 보려는 태도가 조금 자랐어요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "이야기를 듣느라 모둠 활동이 잠시 멈췄어요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "제 이야기를 끝까지 들어 줘서 고마웠어요." },
          { studentId: "s4", text: "친구의 사정도 조금 알 것 같아요." },
          { studentId: "s7", text: "기다리는 동안 조금 지루했어요." },
        ],
      },
      {
        id: "class-rule",
        label: "모둠이 함께 정한 규칙으로 다시 시작한다",
        detail: "기준이 분명해 빨리 정리되지만, 감정이 남은 채로 다음 활동을 이어 갈 수 있어요.",
        tags: ["규칙", "질서", "합의"],
        effects: [
          {
            metric: "safety",
            base: 2,
            appliesTo: "selected",
            reason: "정한 규칙 덕분에 상황이 잠잠해졌어요.",
          },
          {
            metric: "fairness",
            base: 3,
            appliesTo: "all",
            reason: "모두가 동의한 기준을 똑같이 적용했어요.",
          },
          {
            metric: "responsibility",
            base: 4,
            appliesTo: "all",
            reason: "약속대로 다시 활동에 집중했어요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "갈등 이야기로 교실 분위기가 잠시 가라앉았어요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "규칙대로 다시 해 보니 마음이 조금 가벼워요." },
          { studentId: "s3", text: "아직 서운한 마음은 조금 남아 있어요." },
          { studentId: "s2", text: "빨리 정리되어 다행이에요." },
        ],
      },
      {
        id: "swap-roles",
        label: "역할을 바꿔 각자 다른 방식으로 해 본다",
        detail: "서로의 입장을 간접적으로 경험하지만, 익숙하지 않아 처음에는 어색하고 준비가 늦어질 수 있어요.",
        tags: ["전환", "경험", "타협"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "selected",
            reason: "다른 역할을 해 보며 다시 활동에 참여했어요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "selected",
            reason: "상대의 방식이 왜 그런지 조금 이해하게 됐어요.",
          },
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "두 학생 모두 서로의 입장을 경험해 봤어요.",
          },
          {
            metric: "responsibility",
            base: -2,
            appliesTo: "all",
            reason: "방식을 바꾸느라 준비가 조금 늦어졌어요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "빨리 끝내는 방식도 나쁘지 않네요." },
          { studentId: "s4", text: "함께 의논하는 마음도 알 것 같아요." },
          { studentId: "s6", text: "처음엔 어색했지만 금방 재미있어졌어요." },
        ],
      },
    ],
  },
  {
    id: "belong-1",
    week: 2,
    category: "praise",
    title: "쉬는 시간, 혼자 있는 친구",
    situation:
      "쉬는 시간, 한 학생이 창가에 혼자 서 있어요. 먼저 다가가기 어려워 보이지만, 곁에 누군가 있으면 한결 편해질 것 같아요. 어떻게 곁을 내어 줄지 함께 생각해 봐요.",
    question: "혼자 있는 친구에게 어떻게 곁을 내어 줄까요?",
    reflectionPrompt: "먼저 다가가는 것과 기다려 주는 것 중 어느 쪽이 더 편안했나요?",
    options: [
      {
        id: "invite",
        label: "친구들이 자연스럽게 함께 놀자고 초대한다",
        detail: "먼저 다가가면 따뜻한 분위기가 퍼지지만, 초대가 부담스러운 학생에게는 어색할 수 있어요.",
        tags: ["배려", "초대", "친구"],
        effects: [
          {
            metric: "participation",
            base: 3,
            per: { noteIncludes: "조용" },
            reason: "조용히 기다리던 학생이 조금 마음을 열었어요.",
          },
          {
            metric: "safety",
            base: 4,
            per: { noteIncludes: "조용" },
            reason: "먼저 다가와 주는 친구 덕분에 마음이 놓였어요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "교실 전체에 서로를 챙기는 분위기가 퍼졌어요.",
          },
          {
            metric: "safety",
            base: -1,
            appliesTo: "all",
            reason: "초대가 부담스러운 학생은 잠시 어색할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "먼저 말을 걸어 줘서 고마웠어요." },
          { studentId: "s2", text: "우리끼리만 놀지 않고 함께 초대했어요." },
          { studentId: "s8", text: "조금 부담스러웠지만 기분은 좋았어요." },
        ],
      },
      {
        id: "teacher-bridge",
        label: "선생님이 짝 활동으로 자연스럽게 이어 준다",
        detail: "어색함을 줄여 줄 수 있지만, 누가 짝이 되느냐에 따라 오히려 부담이 될 수도 있어요.",
        tags: ["지원", "짝", "배려"],
        effects: [
          {
            metric: "safety",
            base: 4,
            per: { noteIncludes: "조용" },
            reason: "곁에 누군가 있어야 한다는 걸 알아 주셔서 마음이 놓였어요.",
          },
          {
            metric: "participation",
            base: 2,
            per: { noteIncludes: "조용" },
            reason: "짝 활동 덕분에 대화를 시작할 수 있었어요.",
          },
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "모두가 짝 활동에 함께 참여했어요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "억지로 이어진 짝 활동은 잠시 어색할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s8", text: "선생님이 이어 주셔서 조금 편했어요." },
          { studentId: "s5", text: "짝이 누구인지에 따라 느낌이 달라요." },
          { studentId: "s4", text: "자연스럽게 대화를 시작할 수 있었어요." },
        ],
      },
      {
        id: "open-door",
        label: "교실 문을 열어 두고 각자 편하게 어울리게 한다",
        detail: "자유롭게 어울릴 수 있지만, 먼저 다가가지 못하는 학생은 여전히 혼자일 수 있어요.",
        tags: ["자율", "공간", "여유"],
        effects: [
          {
            metric: "safety",
            base: 3,
            appliesTo: "all",
            reason: "교실이 조금 더 편안한 공간이 되었어요.",
          },
          {
            metric: "participation",
            base: 2,
            per: { noteIncludes: "조용" },
            reason: "부담 없이 곁을 살펴볼 수 있었어요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "먼저 다가가지 못하는 학생은 여전히 혼자일 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "누가 올 때까지 조금 기다려 봐도 될 것 같아요." },
          { studentId: "s6", text: "자유롭게 어울릴 수 있어 좋아요." },
          { studentId: "s8", text: "누군가 먼저 와 주면 좋겠어요." },
        ],
      },
    ],
  },

  // ───────────────────────── 3주차: 행사와 예산 ─────────────────────────
  {
    id: "event-3",
    week: 3,
    category: "budget",
    title: "체험 활동을 고르자",
    situation:
      "3주차 금요일 체험 활동을 정해야 해요. 예산은 한정되어 있고, 학생마다 가고 싶은 곳과 기대하는 것이 달라요. 하루 동안 떠나는 작은 여행을 어떻게 정할지 함께 골라요.",
    question: "체험 활동을 어떻게 고를까요?",
    reflectionPrompt: "내가 원하는 것과 우리 반 모두에게 좋은 것은 어떻게 다를까요?",
    options: [
      {
        id: "vote",
        label: "학생 투표로 가장 많은 곳을 고른다",
        detail: "모두가 참여하는 결정이지만, 원하는 곳이 적은 학생은 아쉬워하고 관심이 줄 수 있어요.",
        tags: ["투표", "민주", "선택"],
        effects: [
          {
            metric: "fairness",
            base: 4,
            appliesTo: "all",
            reason: "한 사람이 정하지 않고 투표로 결정했어요.",
          },
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "내 한 표가 결정에 반영될 수 있어요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "조용" },
            reason: "원하는 곳이 적은 학생은 아쉬워할 수 있어요.",
          },
          {
            metric: "responsibility",
            base: -1,
            appliesTo: "all",
            reason: "다수결 뒤에 남은 소수 의견을 챙기기 어려워요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "내가 고른 곳이 되어서 기대돼요." },
          { studentId: "s3", text: "다른 곳을 원했는데 조금 아쉬워요." },
          { studentId: "s6", text: "다 같이 떠날 생각에 신나요!" },
        ],
      },
      {
        id: "negotiate",
        label: "모둠별로 제안한 뒤 예산에 맞춰 조율한다",
        detail: "여러 의견을 반영할 수 있지만, 결정까지 시간이 걸려 기대가 조금 지칠 수 있어요.",
        tags: ["조율", "예산", "협의"],
        effects: [
          {
            metric: "fairness",
            base: 3,
            appliesTo: "all",
            reason: "여러 모둠의 제안을 함께 살펴요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "예산을 살피며 책임 있게 결정해요.",
          },
          {
            metric: "participation",
            base: 2,
            appliesTo: "all",
            reason: "제안하는 과정에 학생들이 참여해요.",
          },
          {
            metric: "safety",
            base: -1,
            appliesTo: "all",
            reason: "의견을 맞추느라 지치는 순간이 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "예산을 적어 두니 비교하기 쉬워요." },
          { studentId: "s2", text: "우리 모둠 제안을 잘 설명해 볼게요." },
          { studentId: "s5", text: "결정이 늦어져 조금 기다려졌어요." },
        ],
      },
      {
        id: "nearby",
        label: "가까운 곳 두 곳 중에서 고른다",
        detail: "이동 부담이 적고 안전하지만, 새로운 곳을 기대한 학생에게는 설렘이 줄어들 수 있어요.",
        tags: ["현실", "예산", "안전"],
        effects: [
          {
            metric: "safety",
            base: 4,
            appliesTo: "all",
            reason: "이동 거리가 짧아 안전하고 편안해요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "예산과 시간을 무리 없이 지킬 수 있어요.",
          },
          {
            metric: "participation",
            base: -2,
            appliesTo: "all",
            reason: "새로운 경험보다 익숙한 곳이라 설렘이 줄어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "누구나 부담 없이 참여할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s5", text: "가까워서 이동이 편해요." },
          { studentId: "s1", text: "익숙한 곳이라 마음이 놓여요." },
          { studentId: "s6", text: "새로운 곳에 가 보고 싶은 마음도 있어요." },
        ],
      },
    ],
  },
  {
    id: "budget-3",
    week: 3,
    category: "budget",
    title: "체험 예산을 어떻게 나눌까요?",
    situation:
      "체험 활동 예산이 넉넉하지 않아요. 차량, 간식, 준비물 중 어디에 더 쓸지 정해야 해요. 작은 돈이지만 우선순위에 따라 하루의 모습이 달라져요.",
    question: "예산을 어디에 먼저 쓸까요?",
    reflectionPrompt: "안전과 즐거움 중 무엇을 먼저 챙겨야 한다고 생각했나요?",
    options: [
      {
        id: "safety-first",
        label: "차량과 안전 준비에 먼저 쓴다",
        detail: "안전하고 든든한 하루가 되지만, 간식이나 기념품이 적어 아쉬울 수 있어요.",
        tags: ["안전", "책임", "기본"],
        effects: [
          {
            metric: "safety",
            base: 5,
            appliesTo: "all",
            reason: "안전용품과 차량이 넉넉해 마음이 든든해요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "꼭 필요한 곳에 예산을 먼저 썼어요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "간식과 준비물이 적어 아쉬워할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "안전이 제일 중요하니 잘한 것 같아요." },
          { studentId: "s6", text: "간식이 조금 아쉽긴 해요." },
          { studentId: "s1", text: "안전하게 다녀올 수 있어 좋아요." },
        ],
      },
      {
        id: "snacks-first",
        label: "간식과 준비물을 넉넉히 챙긴다",
        detail: "하루가 즐겁고 풍성해지지만, 안전이나 이동에 쓸 예산이 빠듯해질 수 있어요.",
        tags: ["분위기", "배려", "준비"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "간식과 준비물 덕분에 하루가 즐거워요.",
          },
          {
            metric: "safety",
            base: 1,
            appliesTo: "all",
            reason: "필요한 준비물은 넉넉하게 챙겼어요.",
          },
          {
            metric: "responsibility",
            base: -2,
            appliesTo: "all",
            reason: "이동과 안전에 쓸 예산이 빠듯해졌어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "모두가 나눠 먹을 몫을 넉넉히 챙겼어요.",
          },
        ],
        studentReactions: [
          { studentId: "s6", text: "간식까지 챙기니 신나요!" },
          { studentId: "s7", text: "차량 예산이 부족하지 않을지 걱정돼요." },
          { studentId: "s3", text: "준비물이 넉넉해서 좋아요." },
        ],
      },
      {
        id: "students-decide",
        label: "학생이 직접 우선순위를 정한다",
        detail: "스스로 정한 예산이라 책임감이 생기지만, 재미를 앞세우면 안전 준비가 허술해질 수 있어요.",
        tags: ["자율", "예산", "책임"],
        effects: [
          {
            metric: "responsibility",
            base: 4,
            appliesTo: "all",
            reason: "학생이 직접 우선순위를 정해 책임감이 생겨요.",
          },
          {
            metric: "fairness",
            base: 3,
            appliesTo: "all",
            reason: "여러 의견을 모아 우선순위를 정해요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "예산 결정에 직접 참여해요.",
          },
          {
            metric: "safety",
            base: -2,
            appliesTo: "all",
            reason: "재미를 앞세우면 안전 준비가 허술해질 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "항목별로 금액을 적어 보니 이해하기 쉬워요." },
          { studentId: "s6", text: "우리가 정한 예산이라 더 아껴 쓸게요." },
          { studentId: "s2", text: "안전에 쓸 몫도 꼭 남겨 둬야 해요." },
        ],
      },
    ],
  },
  {
    id: "prep-3",
    week: 3,
    category: "grouping",
    title: "행사 준비 역할 나누기",
    situation:
      "체험 활동 준비물을 챙기고 안내문을 만들어야 해요. 역할을 어떻게 나누느냐에 따라 책임감과 부담이 달라져요. 작은 일도 맡는 사람이 분명해야 빠짐없이 끝나요.",
    question: "준비 역할을 어떻게 나눌까요?",
    reflectionPrompt: "내가 맡고 싶은 일과 맡아야 하는 일은 어떻게 달랐나요?",
    options: [
      {
        id: "volunteer",
        label: "하고 싶은 사람이 지원한다",
        detail: "자발적으로 맡아 책임감이 생기지만, 지원자가 적은 일은 한두 학생에게 몰릴 수 있어요.",
        tags: ["자율", "지원", "강점"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "하고 싶은 일에 지원해 적극적으로 참여해요.",
          },
          {
            metric: "responsibility",
            base: 2,
            per: { noteIncludes: "계획" },
            reason: "계획을 세우는 학생이 역할을 잘 정리해요.",
          },
          {
            metric: "responsibility",
            base: 2,
            per: { noteIncludes: "친구" },
            reason: "먼저 나서서 친구를 챙기는 학생이 힘이 돼요.",
          },
          {
            metric: "fairness",
            base: -3,
            appliesTo: "all",
            reason: "지원자가 적은 일은 한두 학생에게 몰릴 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "준비물 목록을 제가 정리해 볼게요." },
          { studentId: "s2", text: "무거운 짐 나르는 일을 지원할게요." },
          { studentId: "s5", text: "안내문 만드는 일은 조용히 집중해서 할 수 있어요." },
        ],
      },
      {
        id: "by-group",
        label: "모둠별로 맡아서 나눈다",
        detail: "역할이 고르게 나뉘지만, 모둠 안에서 의견을 모으다 조용한 학생이 맡기 어려울 수 있어요.",
        tags: ["협력", "공정", "역할"],
        effects: [
          {
            metric: "responsibility",
            base: 4,
            appliesTo: "all",
            reason: "모둠이 맡은 일을 함께 끝내려는 책임감이 생겨요.",
          },
          {
            metric: "fairness",
            base: 3,
            appliesTo: "all",
            reason: "모둠별로 일이 고르게 나뉘어요.",
          },
          {
            metric: "participation",
            base: 2,
            appliesTo: "all",
            reason: "모둠 활동으로 함께 준비해요.",
          },
          {
            metric: "safety",
            base: -1,
            per: { noteIncludes: "조용" },
            reason: "모둠 안에서 역할을 정할 때 조용한 학생은 맡기 어려울 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "모둠 일을 먼저 챙겨서 끝낼게요." },
          { studentId: "s3", text: "제가 맡은 부분은 조용히 잘 해 둘게요." },
          { studentId: "s6", text: "같이 하니 금방 끝날 것 같아요." },
        ],
      },
      {
        id: "teacher-list",
        label: "선생님이 명단을 만들어 배정한다",
        detail: "빠짐없이 공평하게 나뉘지만, 스스로 지원할 기회가 적어 참여감이 줄어들 수 있어요.",
        tags: ["질서", "명확", "배정"],
        effects: [
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "누가 무엇을 맡는지 분명해 빠짐없이 준비해요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "역할이 정해져 있어 마음이 놓여요.",
          },
          {
            metric: "participation",
            base: -2,
            appliesTo: "all",
            reason: "스스로 지원할 기회가 적어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "한 사람에게 일이 몰리지 않게 나눴어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "명단이 있으니 빠뜨릴 일이 없어요." },
          { studentId: "s4", text: "제가 원하는 일이 아니어도 해 볼게요." },
          { studentId: "s6", text: "먼저 지원하고 싶었는데 조금 아쉬워요." },
        ],
      },
    ],
  },
  {
    id: "promo-3",
    week: 3,
    category: "rules",
    title: "행사 홍보, 어떻게 알릴까요?",
    situation:
      "체험 활동과 준비 과정을 다른 반에도 알리고 싶어요. 포스터, 게시판, 방송 중 어떤 방법이 우리 반에 잘 맞을지 함께 골라요. 우리 반의 이야기를 어떻게 보여 줄지가 중요해요.",
    question: "행사 홍보를 어떤 방식으로 할까요?",
    reflectionPrompt: "나를 잘 드러내는 방법과 부담이 적은 방법은 어떻게 달랐나요?",
    options: [
      {
        id: "make",
        label: "학생들이 포스터와 영상을 직접 만든다",
        detail: "재미있고 개성 있는 홍보물이 나오지만, 앞에 나서는 역할이 부담스러운 학생도 있어요.",
        tags: ["자율", "창의", "참여"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "직접 만들며 홍보에 적극적으로 참여해요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "맡은 부분을 끝까지 만들어요.",
          },
          {
            metric: "safety",
            base: -2,
            per: { noteIncludes: "긴장" },
            reason: "앞에 나서는 역할이 부담될 수 있어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "여러 학생의 아이디어를 모아요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "그림과 편집을 맡으면 자신 있어요." },
          { studentId: "s6", text: "영상에 나와서 재미있게 소개해 볼게요." },
          { studentId: "s4", text: "포스터에 어떤 문구를 넣을지 고민돼요." },
        ],
      },
      {
        id: "board",
        label: "학급 게시판과 학교 방송으로 알린다",
        detail: "빠르고 안정적으로 알릴 수 있지만, 학생이 직접 만들 기회는 적어요.",
        tags: ["안정", "명확", "질서"],
        effects: [
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "모든 학생이 게시판과 방송을 함께 볼 수 있어요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "이미 익숙한 방법이라 부담이 적어요.",
          },
          {
            metric: "responsibility",
            base: 1,
            appliesTo: "all",
            reason: "정해진 시간에 맞춰 알릴 수 있어요.",
          },
          {
            metric: "participation",
            base: -1,
            appliesTo: "all",
            reason: "학생이 직접 만들 기회는 적어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "게시판에 깔끔하게 정리하면 좋겠어요." },
          { studentId: "s3", text: "방송은 조금 떨리지만 괜찮아요." },
          { studentId: "s6", text: "직접 영상도 만들어 보고 싶어요." },
        ],
      },
      {
        id: "by-group",
        label: "모둠마다 한 가지 방법을 맡아 알린다",
        detail: "역할을 나눠 다양한 방법을 시도하지만, 모둠 대표가 나서야 해 조용한 학생은 부담을 느낄 수 있어요.",
        tags: ["협력", "역할", "참여"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "모둠마다 한 가지씩 맡아 함께 알려요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "맡은 홍보 방법을 끝까지 준비해요.",
          },
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "여러 방법을 골고루 시도해요.",
          },
          {
            metric: "safety",
            base: -1,
            per: { noteIncludes: "조용" },
            reason: "모둠 대표가 나서야 해 조용한 학생은 부담을 느낄 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s2", text: "우리 모둠은 방송을 맡아 볼게요." },
          { studentId: "s3", text: "대표로 나서라면 조금 긴장돼요." },
          { studentId: "s4", text: "포스터 모둠에서 재미있는 아이디어를 내 볼게요." },
        ],
      },
    ],
  },

  // ───────────────────────── 4주차: 마무리와 평가 ─────────────────────────
  {
    id: "assessment-4",
    week: 4,
    category: "assessment",
    title: "과제 부담, 어떻게 나눌까요?",
    situation:
      "4주차에는 마무리 과제가 겹쳐요. 학생마다 집중하는 속도가 달라서 부담을 어떻게 나누느냐가 중요해요. 과제를 내는 방식도 함께 정해요. 모두가 해낼 수 있는 방법을 찾아봐요.",
    question: "마무리 과제를 어떤 방식으로 제시할까요?",
    reflectionPrompt: "같은 과제라도 학생마다 다르게 느껴질 수 있다는 점을 어떻게 생각하나요?",
    options: [
      {
        id: "same",
        label: "모두 같은 마감일과 분량으로 낸다",
        detail: "기준이 분명하고 공평해 보이지만, 속도가 느린 학생은 마감이 다가올수록 부담이 커져요.",
        tags: ["공정", "명확", "기준"],
        effects: [
          {
            metric: "fairness",
            base: 4,
            appliesTo: "all",
            reason: "모든 학생에게 같은 기준을 적용해요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "정해진 날짜까지 해내려는 책임감이 생겨요.",
          },
          {
            metric: "safety",
            base: -3,
            per: { noteIncludes: "긴장" },
            reason: "마감이 다가올수록 긴장한 학생은 마음이 조여요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "같은 목표를 향해 함께 달려요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "계획대로 하면 문제없어요." },
          { studentId: "s1", text: "시간이 부족할까 봐 계속 신경 쓰여요." },
          { studentId: "s4", text: "같은 조건이라 공평하다고 느껴요." },
        ],
      },
      {
        id: "required-optional",
        label: "필수 과제와 선택 과제로 나눈다",
        detail: "각자 부담을 조절할 수 있지만, 학생마다 분량이 달라 공평하다고 느끼기 어려울 수 있어요.",
        tags: ["자율", "선택", "부담 조절"],
        effects: [
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "선택 과제로 관심 있는 주제를 더 해 볼 수 있어요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "필수 과제만으로도 충분해 부담이 줄어요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "무엇을 더 할지 스스로 정해요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "학생마다 분량이 달라 공평하다고 느끼기 어려울 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s6", text: "관심 있는 선택 과제를 해 볼게요." },
          { studentId: "s3", text: "필수 과제만 집중해서 해도 돼서 편해요." },
          { studentId: "s7", text: "선택 과제도 계획에 넣어 볼게요." },
        ],
      },
      {
        id: "own-pace",
        label: "학생이 계획표를 세워 자기 속도로 낸다",
        detail: "스스로 속도를 조절해 책임감이 자라지만, 계획을 세우기 어려운 학생은 뒤처질 수 있어요.",
        tags: ["계획", "자율", "책임"],
        effects: [
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "스스로 계획을 세워 과제를 챙겨요.",
          },
          {
            metric: "responsibility",
            base: 2,
            per: { noteIncludes: "계획" },
            reason: "계획 세우기를 좋아하는 학생은 자신만의 일정을 잘 짜요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "자기 속도로 할 수 있어 마음이 편해요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "계획을 세우기 어려운 학생은 뒤처질 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "계획표를 세우니 할 일이 분명해요." },
          { studentId: "s1", text: "계획대로 되지 않을까 봐 조금 걱정돼요." },
          { studentId: "s4", text: "제 속도로 할 수 있어 좋아요." },
        ],
      },
    ],
  },
  {
    id: "feedback-4",
    week: 4,
    category: "assessment",
    title: "피드백은 어떤 방식이 좋을까요?",
    situation:
      "4주 동안의 활동을 돌아보며 서로에게 피드백을 나누려 해요. 어떤 방식으로 주고받느냐에 따라 배우는 점과 부담이 달라져요. 따뜻하면서도 도움이 되는 말을 찾아봐요.",
    question: "피드백을 어떤 방식으로 나눌까요?",
    reflectionPrompt: "나에게 도움이 된 피드백은 어떤 모습이었나요?",
    options: [
      {
        id: "written",
        label: "개별 글로 자세히 피드백한다",
        detail: "각자의 상황에 맞는 도움을 줄 수 있지만, 시간이 오래 걸리고 친구와 나눌 기회는 줄어요.",
        tags: ["개별", "성장", "배려"],
        effects: [
          {
            metric: "safety",
            base: 3,
            appliesTo: "all",
            reason: "각자의 속도를 존중받아 부담이 줄어요.",
          },
          {
            metric: "responsibility",
            base: 3,
            appliesTo: "all",
            reason: "다음에 고칠 점을 구체적으로 알게 돼요.",
          },
          {
            metric: "participation",
            base: -2,
            appliesTo: "all",
            reason: "서로의 생각을 나눌 기회는 줄어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "각자에게 맞는 이야기를 따로 전해요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "글로 읽으니 부담 없이 곱씹어 볼 수 있어요." },
          { studentId: "s3", text: "제 이야기를 자세히 적어 주셔서 고마워요." },
          { studentId: "s6", text: "친구들 생각도 궁금해요." },
        ],
      },
      {
        id: "peer",
        label: "모둠끼리 서로 피드백을 나눈다",
        detail: "서로의 생각을 많이 나눌 수 있지만, 조용한 학생은 자기 의견을 꺼내기 어려울 수 있어요.",
        tags: ["협력", "대화", "참여"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "친구들과 생각을 활발하게 나눠요.",
          },
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "서로의 의견을 함께 살펴요.",
          },
          {
            metric: "responsibility",
            base: 1,
            appliesTo: "all",
            reason: "친구의 이야기를 듣고 내 태도를 돌아봐요.",
          },
          {
            metric: "safety",
            base: -3,
            per: { noteIncludes: "조용" },
            reason: "조용한 학생은 자기 생각을 꺼내기 어려울 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s6", text: "친구들 반응을 바로 들을 수 있어 좋아요." },
          { studentId: "s3", text: "말할 차례가 오면 조금 긴장돼요." },
          { studentId: "s2", text: "서로 도움이 되는 말을 해 주려고 노력했어요." },
        ],
      },
      {
        id: "two-stars",
        label: "좋았던 점과 바랄 점을 하나씩 적어 주고받는다",
        detail: "서로를 존중하는 말을 주고받지만, 틀에 맞춰 적다 보면 시간이 걸리고 겉핥기가 될 수 있어요.",
        tags: ["균형", "존중", "구조"],
        effects: [
          {
            metric: "safety",
            base: 3,
            appliesTo: "all",
            reason: "좋은 점과 바람을 함께 들어 마음이 놓여요.",
          },
          {
            metric: "participation",
            base: 2,
            appliesTo: "all",
            reason: "정해진 틀 덕분에 누구나 참여하기 쉬워요.",
          },
          {
            metric: "fairness",
            base: 2,
            appliesTo: "all",
            reason: "모두가 같은 방식으로 의견을 주고받아요.",
          },
          {
            metric: "responsibility",
            base: -2,
            appliesTo: "all",
            reason: "틀에 맞춰 적다 보면 깊이 돌아보기 어려워요.",
          },
        ],
        studentReactions: [
          { studentId: "s3", text: "무엇을 적어야 할지 분명해서 편해요." },
          { studentId: "s1", text: "좋았던 점을 읽고 자신감이 조금 생겼어요." },
          { studentId: "s7", text: "바랄 점은 구체적으로 적고 싶어요." },
        ],
      },
    ],
  },
  {
    id: "climate-4",
    week: 4,
    category: "closing",
    title: "시험 전 분위기, 어떻게 할까요?",
    situation:
      "4주차 목요일에 짧은 확인 평가가 있어요. 학생마다 긴장하는 정도가 달라 교실 분위기를 어떻게 이끌지 고민돼요. 평가 전 시간을 어떻게 보낼지 함께 정해요.",
    question: "평가 전 시간을 어떻게 보낼까요?",
    reflectionPrompt: "긴장을 줄이는 데 나에게 도움이 되는 방법은 무엇인가요?",
    options: [
      {
        id: "quiet-study",
        label: "조용히 스스로 정리하는 시간을 준다",
        detail: "집중이 잘되는 학생에게는 좋지만, 함께 물어보며 준비하고 싶은 학생은 답답할 수 있어요.",
        tags: ["집중", "조용", "자율"],
        effects: [
          {
            metric: "safety",
            base: 4,
            per: { noteIncludes: "소음" },
            reason: "소음이 줄어 집중하기 편해요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "조용" },
            reason: "조용한 분위기에서 마음을 가라앉혀요.",
          },
          {
            metric: "participation",
            base: -2,
            appliesTo: "all",
            reason: "서로 묻고 답할 기회가 줄어요.",
          },
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "스스로 정리하는 습관이 생겨요.",
          },
        ],
        studentReactions: [
          { studentId: "s5", text: "조용해서 집중이 잘돼요." },
          { studentId: "s6", text: "친구랑 같이 확인하고 싶은데 조금 답답해요." },
          { studentId: "s3", text: "혼자 정리할 수 있어 편해요." },
        ],
      },
      {
        id: "group-review",
        label: "모둠끼리 모르는 것을 묻고 답한다",
        detail: "서로 도우며 준비할 수 있지만, 친구의 답을 그대로 옮기게 될 수 있어요.",
        tags: ["협력", "대화", "참여"],
        relationSensitive: true,
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "친구들과 묻고 답하며 함께 준비해요.",
          },
          {
            metric: "safety",
            base: 2,
            appliesTo: "all",
            reason: "혼자 준비하지 않아도 되어 마음이 놓여요.",
          },
          {
            metric: "fairness",
            base: -2,
            appliesTo: "all",
            reason: "친구의 답을 그대로 옮길 수 있어요.",
          },
          {
            metric: "responsibility",
            base: -1,
            appliesTo: "all",
            reason: "스스로 확인하는 시간이 줄어들 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s4", text: "친구에게 물어보니 이해가 잘돼요." },
          { studentId: "s7", text: "먼저 혼자 풀어 보고 질문할게요." },
          { studentId: "s2", text: "모르는 친구에게 설명해 줄게요." },
        ],
      },
      {
        id: "breathe",
        label: "짧게 호흡하고 스트레칭한 뒤 차분히 시작한다",
        detail: "긴장을 풀고 몸과 마음을 가라앉힐 수 있지만, 준비 시간이 조금 줄어들 수 있어요.",
        tags: ["배려", "안정", "분위기"],
        effects: [
          {
            metric: "safety",
            base: 4,
            appliesTo: "all",
            reason: "긴장을 풀고 차분하게 시작할 수 있어요.",
          },
          {
            metric: "participation",
            base: 1,
            appliesTo: "all",
            reason: "함께 호흡하며 교실 분위기가 부드러워져요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "모두가 같은 준비 시간을 가져요.",
          },
          {
            metric: "responsibility",
            base: -2,
            appliesTo: "all",
            reason: "준비 시간이 조금 줄어들 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s1", text: "호흡을 고르니 떨림이 조금 가셨어요." },
          { studentId: "s6", text: "몸을 풀고 나니 긴장이 풀려요." },
          { studentId: "s7", text: "준비 시간이 짧아 조금 아쉬워요." },
        ],
      },
    ],
  },
  {
    id: "closing-4",
    week: 4,
    category: "closing",
    title: "마무리 행사는 무엇으로 할까요?",
    situation:
      "4주 동안 함께한 우리 반을 마무리할 작은 행사를 열려고 해요. 즐거움과 함께 서로에게 고마움을 전하는 시간이면 좋겠어요. 어떤 행사를 열지 함께 골라요.",
    question: "마무리 행사를 무엇으로 할까요?",
    reflectionPrompt: "4주를 마무리하며 가장 고맙다고 느낀 순간은 언제였나요?",
    options: [
      {
        id: "storybook",
        label: "우리 반 이야기 책을 만든다",
        detail: "조용한 학생도 글로 참여하기 편하지만, 준비할 내용이 많아 역할이 몰리면 부담이 될 수 있어요.",
        tags: ["기록", "협력", "이야기"],
        effects: [
          {
            metric: "responsibility",
            base: 2,
            appliesTo: "all",
            reason: "각자 맡은 쪽을 끝까지 채워요.",
          },
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "이야기와 그림으로 모두가 참여해요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "조용" },
            reason: "조용한 학생도 글로 편하게 참여해요.",
          },
          {
            metric: "fairness",
            base: -1,
            appliesTo: "all",
            reason: "글을 많이 쓰는 학생에게 일이 몰릴 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s7", text: "차례대로 정리해서 한 권으로 만들어요." },
          { studentId: "s1", text: "그림을 넣어 표지를 꾸미고 싶어요." },
          { studentId: "s3", text: "글로 마음을 남길 수 있어 좋아요." },
        ],
      },
      {
        id: "showcase",
        label: "작은 발표회와 간식을 나눈다",
        detail: "신나고 축제 같은 시간이 되지만, 앞에 나서는 발표가 부담스러운 학생도 있어요.",
        tags: ["발표", "분위기", "축하"],
        effects: [
          {
            metric: "participation",
            base: 4,
            appliesTo: "all",
            reason: "노래, 춤, 이야기로 함께 발표회를 만들어요.",
          },
          {
            metric: "safety",
            base: 2,
            per: { noteIncludes: "분위기" },
            reason: "분위기를 띄우는 학생은 무대가 즐거워요.",
          },
          {
            metric: "safety",
            base: -3,
            per: { noteIncludes: "긴장" },
            reason: "앞에 나서는 발표가 부담될 수 있어요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "누구나 관객으로도 함께할 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s6", text: "무대에서 신나게 춤춰 볼래요!" },
          { studentId: "s1", text: "발표는 떨리지만 친구들과 함께라 괜찮아요." },
          { studentId: "s2", text: "간식 나눔을 맡아 챙길게요." },
        ],
      },
      {
        id: "notes-games",
        label: "서로에게 고마움 쪽지를 쓰고 함께 게임을 한다",
        detail: "따뜻한 마음을 나누고 즐겁게 어울릴 수 있지만, 준비와 정리가 소홀해질 수 있어요.",
        tags: ["배려", "놀이", "관계"],
        effects: [
          {
            metric: "safety",
            base: 4,
            appliesTo: "all",
            reason: "고마운 마음을 주고받으며 마음이 따뜻해져요.",
          },
          {
            metric: "participation",
            base: 3,
            appliesTo: "all",
            reason: "함께 게임에 참여하며 즐거운 시간을 보내요.",
          },
          {
            metric: "fairness",
            base: 1,
            appliesTo: "all",
            reason: "모두가 쪽지를 한 장씩 주고받아요.",
          },
          {
            metric: "responsibility",
            base: -2,
            appliesTo: "all",
            reason: "준비와 정리 역할이 소홀해질 수 있어요.",
          },
        ],
        studentReactions: [
          { studentId: "s8", text: "쪽지를 받으니 마음이 따뜻해져요." },
          { studentId: "s6", text: "게임도 하고 쪽지도 주고받으니 최고예요!" },
          { studentId: "s5", text: "게임 소리가 너무 크지 않으면 좋겠어요." },
        ],
      },
    ],
  },
];
