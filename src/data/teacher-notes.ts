// 기본 팩 의사결정 카드 16장의 교사용 해설: 핵심 개념, 진행 팁, 살펴볼 관점.

export type TeacherNote = {
  cardId: string;
  concept: string;
  summary: string;
  facilitation: string[];
  watchFor: string;
};

export const TEACHER_NOTES: Record<string, TeacherNote> = {
  "seating-1": {
    cardId: "seating-1",
    concept: "절차적 공정과 결과적 공정",
    summary: "같은 규칙을 모두에게 적용하는 공정함과, 각자의 편안함을 함께 살피는 문제예요.",
    facilitation: ["추첨이 공평하다고 느끼는 사람과 그렇지 않은 사람은 각각 누구인가요?", "조용한 학생을 먼저 배치하는 것은 배려일까요, 특별 대우일까요?"],
    watchFor: "\"공평하다\"는 판단이 지표가 아니라 학생마다 다른 경험에서 나온다는 점을 짚어 주세요.",
  },
  "rules-1": {
    cardId: "rules-1",
    concept: "민주적 절차와 규칙의 정당성",
    summary: "규칙을 누가 어떻게 정하느냐에 따라 학생이 느끼는 책임감이 달라져요.",
    facilitation: ["함께 정한 규칙과 주어진 규칙 중 어느 쪽을 더 지키고 싶나요?", "토론에서 말하지 못한 친구의 의견은 어떻게 담을 수 있을까요?"],
    watchFor: "다수결로 정한 규칙이 소수 의견을 어떻게 다루는지도 함께 이야기해 주세요.",
  },
  "voice-1": {
    cardId: "voice-1",
    concept: "기회의 평등과 참여 부담",
    summary: "모두에게 발표 기회를 주는 일과 긴장한 학생의 부담을 줄이는 일 사이의 균형이에요.",
    facilitation: ["발표를 잘하는 것과 발표할 기회를 고르게 갖는 것은 어떻게 다른가요?", "부담을 줄이면서도 참여를 넓히는 방법에는 무엇이 있을까요?"],
    watchFor: "손을 잘 들지 않는 학생을 '의욕이 없다'고 단정하지 않도록 안내해 주세요.",
  },
  "routine-1": {
    cardId: "routine-1",
    concept: "책임감과 자율성",
    summary: "학생이 직접 맡아 진행할 때 책임감이 자라지만, 처음 맡는 학생에게는 부담이 될 수 있어요.",
    facilitation: ["책임감은 어떤 기회를 가질 때 자라나요?", "실수해도 다시 해 볼 수 있는 분위기를 만들려면 무엇이 필요할까요?"],
    watchFor: "잘하는 학생에게만 역할이 몰리지 않는지 살펴보게 해 주세요.",
  },
  "grouping-1": {
    cardId: "grouping-1",
    concept: "친밀감과 다양성",
    summary: "편한 친구와 함께하는 즐거움과 새로운 친구와 어울리는 배움 사이의 선택이에요.",
    facilitation: ["편한 모둠과 어울리는 모둠 중 어느 쪽에서 더 많이 배웠나요?", "친구가 없는 학생이 생기지 않으려면 어떻게 해야 할까요?"],
    watchFor: "특정 학생이 늘 같은 역할이나 위치에 머물지 않았는지 돌아보게 해 주세요.",
  },
  "roles-1": {
    cardId: "roles-1",
    concept: "강점 활용과 역할 경험",
    summary: "잘하는 역할을 맡는 것과 여러 역할을 경험해 보는 것 사이의 균형이에요.",
    facilitation: ["내가 좋아하는 역할과 잘하는 역할은 같았나요?", "역할을 돌아가며 맡을 때 생기는 장점과 부담은 무엇인가요?"],
    watchFor: "발표를 피하는 학생에게만 쉬운 역할이 돌아가지 않았는지 살펴보세요.",
  },
  "conflict-1": {
    cardId: "conflict-1",
    concept: "갈등 해결과 경청",
    summary: "두 학생의 이야기를 모두 듣는 일과 모둠 활동을 이어 가는 일 사이에서 균형을 찾아요.",
    facilitation: ["두 사람의 이야기를 모두 들으려면 무엇이 필요했나요?", "빨리 정리하는 것과 충분히 들어 주는 것은 어떻게 다를까요?"],
    watchFor: "누가 '문제를 일으킨 학생'인지 가리기보다, 어떤 상황이 갈등을 만들었는지에 초점을 맞춰 주세요.",
  },
  "belong-1": {
    cardId: "belong-1",
    concept: "소속감과 먼저 다가가기",
    summary: "혼자 있는 친구에게 다가가는 방법은 여러 가지이며, 각 방법에 장점과 부담이 있어요.",
    facilitation: ["먼저 다가가는 것과 기다려 주는 것 중 어느 쪽이 더 편안했나요?", "도움이 필요한 친구가 편하게 말할 수 있으려면 무엇이 필요할까요?"],
    watchFor: "혼자 있는 학생을 '불쌍한 친구'로 그리지 않고, 그 학생의 속도와 선택을 존중하도록 안내해 주세요.",
  },
  "event-3": {
    cardId: "event-3",
    concept: "다수결과 소수 의견",
    summary: "체험 활동을 고르는 과정에서 모두의 참여와 소수 의견 존중이 어떻게 함께 갈 수 있는지 살펴요.",
    facilitation: ["내가 원하는 것과 우리 반 모두에게 좋은 것은 어떻게 다를까요?", "투표에서 진 학생도 만족할 수 있는 방법이 있을까요?"],
    watchFor: "결과의 좋고 나쁨보다, 결정 과정에서 누구의 목소리가 작아졌는지에 주목하게 해 주세요.",
  },
  "budget-3": {
    cardId: "budget-3",
    concept: "한정된 자원과 우선순위",
    summary: "안전, 즐거움, 책임 사이에서 예산을 어떻게 나눌지 정하는 문제예요.",
    facilitation: ["안전과 즐거움 중 무엇을 먼저 챙겨야 한다고 생각했나요?", "예산을 나눌 때 빠지기 쉬운 사람은 누구일까요?"],
    watchFor: "예산은 숫자이지만, 그 뒤에 누구의 편의와 안전이 걸려 있는지 이야기해 주세요.",
  },
  "prep-3": {
    cardId: "prep-3",
    concept: "역할 분담과 책임",
    summary: "자원하기, 모둠으로 나누기, 명단으로 배정하기 각각의 장점과 그림자가 있어요.",
    facilitation: ["내가 맡고 싶은 일과 맡아야 하는 일은 어떻게 달랐나요?", "일이 한 사람에게 몰리지 않으려면 어떻게 해야 할까요?"],
    watchFor: "조용한 학생이 원하지 않아서가 아니라 기회를 얻지 못해 역할을 맡지 못했을 수 있음을 짚어 주세요.",
  },
  "promo-3": {
    cardId: "promo-3",
    concept: "표현의 자유와 부담",
    summary: "직접 만들기의 즐거움과 앞에 나서는 부담을 함께 살펴보는 문제예요.",
    facilitation: ["나를 잘 드러내는 방법과 부담이 적은 방법은 어떻게 달랐나요?", "뒤에서 돕는 역할도 충분히 존중받으려면 무엇이 필요할까요?"],
    watchFor: "발표나 영상에 나서지 않는 학생을 소극적이라고 평가하지 않도록 해 주세요.",
  },
  "assessment-4": {
    cardId: "assessment-4",
    concept: "공평한 평가와 개별 부담",
    summary: "같은 기준으로 평가하는 공평함과 학생마다 다른 속도와 상황을 어떻게 함께 볼지의 문제예요.",
    facilitation: ["같은 과제라도 학생마다 다르게 느껴질 수 있다는 점을 어떻게 생각하나요?", "공평함을 지키면서 부담을 줄이는 방법에는 무엇이 있을까요?"],
    watchFor: "과제를 늦게 내는 학생을 '게으르다'고 단정하지 않도록 안내해 주세요.",
  },
  "feedback-4": {
    cardId: "feedback-4",
    concept: "피드백의 방식과 안전한 관계",
    summary: "개별 피드백, 또래 피드백, 틀에 맞춘 피드백이 각각 주는 배움과 부담이 달라요.",
    facilitation: ["나에게 도움이 된 피드백은 어떤 모습이었나요?", "좋은 점과 바랄 점을 말할 때 어떤 말투가 필요할까요?"],
    watchFor: "피드백이 평가나 낙인이 되지 않도록, 구체적인 행동과 다음 시도에 초점을 맞추게 해 주세요.",
  },
  "climate-4": {
    cardId: "climate-4",
    concept: "긴장 조절과 배움의 준비",
    summary: "조용한 정리, 함께 묻고 답하기, 호흡과 스트레칭 중 어떤 방식이 각 학생에게 맞는지 살펴요.",
    facilitation: ["긴장을 줄이는 데 나에게 도움이 되는 방법은 무엇인가요?", "친구에게 도움이 되는 방법이 나에게는 다를 수 있다는 점을 어떻게 존중할까요?"],
    watchFor: "긴장을 '나약함'으로 표현하지 않도록 하고, 각자의 준비 방식을 존중해 주세요.",
  },
  "closing-4": {
    cardId: "closing-4",
    concept: "기억과 마무리",
    summary: "이야기 책, 발표회, 고마움 쪽지와 게임은 각각 다른 방식으로 4주를 매듭지어요.",
    facilitation: ["4주를 마무리하며 가장 고맙다고 느낀 순간은 언제였나요?", "우리 반다운 마무리 행사는 무엇이라고 생각하나요?"],
    watchFor: "발표를 부담스러워하는 학생도 함께 마무리에 참여할 수 있는 방법을 찾아보게 해 주세요.",
  },
};

export function getTeacherNote(cardId: string | null | undefined): TeacherNote | undefined {
  if (!cardId) return undefined;
  return TEACHER_NOTES[cardId];
}

export function getTeacherNotesForCards(cardIds: readonly string[]): TeacherNote[] {
  return cardIds.map((cardId) => TEACHER_NOTES[cardId]).filter((note): note is TeacherNote => Boolean(note));
}
