import { describe, expect, it } from "vitest";
import { createClass } from "../../src/domain/students.ts";
import { METRIC_KEYS } from "../../src/domain/metrics.ts";
import { NAME_POOL } from "../../src/data/students.ts";
import { DEFAULT_SETTINGS } from "../../src/domain/settings.ts";

describe("createClass", () => {
  it("같은 시드는 완전히 같은 학급을 만든다", () => {
    const a = createClass(4821, "우리 반");
    const b = createClass(4821, "우리 반");
    expect(a).toEqual(b);
  });

  it("다른 시드는 이름·지표·관계·좌석 중 하나 이상이 달라진다", () => {
    const a = createClass(4821, "우리 반");
    const b = createClass(4822, "우리 반");
    const namesA = a.profiles.map((p) => p.name);
    const namesB = b.profiles.map((p) => p.name);
    const metricsA = JSON.stringify(a.students.map((s) => s.metrics));
    const metricsB = JSON.stringify(b.students.map((s) => s.metrics));
    expect(JSON.stringify([namesA, metricsA, a.seatOrder, a.profiles.map((p) => p.relation)])).not.toBe(
      JSON.stringify([namesB, metricsB, b.seatOrder, b.profiles.map((p) => p.relation)]),
    );
  });

  it("학생 8명의 이름은 중복 없이 중립 이름 풀에서 나온다", () => {
    for (const seed of [0, 1, 17, 4821, 999999]) {
      const { profiles } = createClass(seed, "우리 반");
      expect(profiles).toHaveLength(8);
      const names = profiles.map((p) => p.name);
      expect(new Set(names).size).toBe(8);
      expect(names.every((name) => NAME_POOL.includes(name))).toBe(true);
      expect(profiles.map((p) => p.id)).toEqual(["s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8"]);
    }
  });

  it("초기 지표는 45~70, 민감도는 0.8~1.4 범위다", () => {
    const { profiles, students } = createClass(4821, "우리 반");
    for (const profile of profiles) {
      for (const key of METRIC_KEYS) {
        expect(profile.initial[key]).toBeGreaterThanOrEqual(45);
        expect(profile.initial[key]).toBeLessThanOrEqual(70);
        const sens = profile.sensitivity[key];
        if (sens !== undefined) {
          expect(sens).toBeGreaterThanOrEqual(0.8);
          expect(sens).toBeLessThanOrEqual(1.4);
        }
      }
    }
    for (const student of students) {
      expect(student.metrics).toEqual(profiles.find((p) => p.id === student.id)!.initial);
    }
  });

  it("관계는 1~2개, 대칭, 자기 참조 없음이며 가까운 관계 4쌍·어색한 관계 2쌍이다", () => {
    const { profiles } = createClass(4821, "우리 반");
    const byId = new Map(profiles.map((p) => [p.id, p]));
    let closeEntries = 0;
    let awkwardEntries = 0;
    for (const profile of profiles) {
      expect(profile.relation.length).toBeGreaterThanOrEqual(1);
      expect(profile.relation.length).toBeLessThanOrEqual(2);
      for (const relation of profile.relation) {
        expect(relation.studentId).not.toBe(profile.id);
        const other = byId.get(relation.studentId);
        expect(other).toBeTruthy();
        expect(other!.relation.some((r) => r.studentId === profile.id && r.kind === relation.kind)).toBe(true);
        if (relation.kind === "close") closeEntries += 1;
        if (relation.kind === "awkward") awkwardEntries += 1;
      }
    }
    expect(closeEntries).toBe(8); // 4쌍
    expect(awkwardEntries).toBe(4); // 2쌍
  });

  it("좌석은 8명이 모두 한 번씩, 각 열의 두 자리는 같은 모둠 번호를 갖는다", () => {
    const { seatOrder, groups, profiles } = createClass(4821, "우리 반");
    expect(seatOrder).toHaveLength(8);
    expect([...seatOrder].sort()).toEqual(profiles.map((p) => p.id).sort());
    for (let col = 0; col < 4; col += 1) {
      const front = seatOrder[col];
      const back = seatOrder[col + 4];
      expect(groups[front]).toBe(col);
      expect(groups[back]).toBe(col);
    }
  });

  it("학급 별칭을 정리하고 12자로 제한한다", () => {
    const { className } = createClass(4821, "  별이 빛나는 우리 반 일곱 번째  ");
    expect(className.length).toBeLessThanOrEqual(12);
    expect(createClass(4821, "").className).toBe("우리 반");
    expect(createClass(4821, "우리 반", DEFAULT_SETTINGS).settings).toEqual(DEFAULT_SETTINGS);
  });

  it("잘못된 시드는 오류를 낸다", () => {
    expect(() => createClass(-1, "우리 반")).toThrow();
    expect(() => createClass(1000000, "우리 반")).toThrow();
    expect(() => createClass(1.5, "우리 반")).toThrow();
  });
});
