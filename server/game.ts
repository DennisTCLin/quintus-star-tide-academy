export * from "../src/adventure";
export { questionById, selectQuestions } from "../src/learning";
export { COURSES } from "../src/course-catalog";

export { territoryTransition } from "../src/territory";

export { monsterById, MONSTER_CATALOG } from "../src/monsters";
export { depositLearningMaterials, setLearningGoal } from "../src/learning-rewards";
export { homeDecorTransition } from "../src/home-decoration";

export { startIsland, answerIsland, finishIsland, quitIsland, helpIsland } from "../src/island/server";
export { publicIslandRun } from "../src/island/schema";

export { guideFacts, currentGuide, guideOptions, guideAllowedChoices, guideCandidates, advanceGuide } from "../src/dragon-dialogue";

export { newBattle, battleMove } from "../src/game-view";
export { ACTIVITIES } from "../src/social-activity";

export { allocateQuestions } from "../src/learning-engine";
export { markMastered, hasMastered } from "../src/mastered-questions";

export { collectionWeekStart } from "../src/game-view";
export { creatureProgress } from "../src/companion-growth";

export { startStudy, answerStudy, updateLearningProgress, nextStudy, hintStudy, pauseStudy, observeStudy, studySummary } from "../src/study-review";
export { selectAbilitySnapshot } from "../src/growth";

export { answerCapture, skipCapture, captureIndex } from "../src/capture-trial";

export { deploymentBlock, currentUnit, createConquest, advanceConquest, ensureSeason, syncConquestRoster, act as conquestAct, creditAnswer as conquestCreditAnswer, seasonAt, health as conquestHealth, alive as conquestAlive, power as conquestPower } from '../src/conquest';
export { enrollConquest, validEnrollment } from '../src/conquest-alliance';
export { expeditionRoster } from '../src/conquest-characters';

export { incomingRaid, resolveNpcRaid, NPC_FACTION, isNpcOwner, expandNpcTerritory } from '../src/conquest-enemy';

export { acknowledgeRaidReports, appendRaidReport, createPlayerRaidReport } from '../src/conquest-enemy';

export { awardQuestion, completeVoyage } from '../src/core';
export { awardLearningMaterials } from '../src/learning-rewards';
export { QUESTION_XP, MAX_COMPANION_XP } from '../src/companion-growth';
export { growthProgress } from '../src/companion-growth';
export { chooseMonster } from '../src/monsters';
export { encounterStats } from '../src/creature-rules';
export { initialCompanion, needsOnboarding } from '../src/starter';

export { independentSuccess, enableAdaptive, challengeEligible, captureEligible, adaptiveSummary, reportSchoolExposure, observeAdaptive, LearningPreparationNeeded } from '../src/adaptive-learning';
export { startLearning, learningScope, learningLesson, publicLearningLesson } from '../src/study-review';
export { adaptCapture } from '../src/capture-trial';
export { reportIslandScope, protectIslandReservation } from '../src/island/adaptive';

export { protectAdventureReservation } from '../src/adventure';

export { TOPIC_BY_ID } from '../src/adaptive-catalog';
export { guidedTopicMatches, progressiveQuestionReady } from '../src/adaptive-learning';
