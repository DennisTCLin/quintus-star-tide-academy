import { describe, expect, it } from "vitest";
import { LEARNING_BANK } from "../learning";
import { storedCourses } from "../course-catalog";
import { GENERATED_POOLS } from "../question-generator";
import { freshLearning, questionSkill, recordLearning, validateLearning } from "../learning-engine";

describe("static question progress across saves", () => {
  it("can reload every reviewed question with a distinct display-only skill", () => {
    const tagged = LEARNING_BANK.filter(q => q.skill &&
      !GENERATED_POOLS.some(p => p.grade === q.grade && p.skill === q.skill) &&
      !storedCourses(q.grade).some(course => course === q.skill));
    expect(tagged.some(q => q.grade === 1 && q.course === "medials")).toBe(true);
    expect(tagged.some(q => q.grade === 4 && q.course === "math")).toBe(true);
    for (const q of tagged) {
      const state = freshLearning();
      recordLearning(state, q, true, false, false, "2026-12-30");
      const saved = validateLearning(JSON.parse(JSON.stringify(state)), q.grade);
      expect(questionSkill(q)).toBe(q.course);
      expect(saved.skills[q.course]).toMatchObject({ answered: 1, correct: 1 });
    }
  });

  it("keeps supported skill keys and rejects foreign progress keys", () => {
    for (const q of LEARNING_BANK) {
      if (!q.skill || GENERATED_POOLS.some(p => p.grade === q.grade && p.skill === q.skill)
        || storedCourses(q.grade).some(course => course === q.skill)) {
        expect(questionSkill(q)).toBe(q.skill ?? q.course);
      }
    }
    const state = freshLearning();
    state.skills.chinese = { answered: 1, correct: 1, level: 1, recent: "1", reviewDay: "" };
    expect(() => validateLearning(state, 1)).toThrow();
  });
});
